import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';

import { Server, Socket } from 'socket.io';

import {
  MultiplayerService,
  QuizQuestion,
} from './multiplayer.service';

interface Player {
  id: string;
  name: string;
  isReady: boolean;
  score: number;
}

interface GameRoom {
  code: string;
  ownerId: string;
  players: Player[];
  maxPlayers: number;
  isPlaying: boolean;
  questions: QuizQuestion[];
  currentQuestion: number;
  answeredPlayers: string[];
  questionTimer: ReturnType<typeof setTimeout> | null;
  questionEndsAt: number;
  categoryIds: number[];
  wordIds: number[];
  wordCount: number;
  selectionMode: 'random' | 'word-list' | 'randomized-word-list';
  wordListId: number | null;
  questionTime: number;
}

interface MatchmakingPlayer {
  id: string;
  name: string;
  socket: Socket;
}

@WebSocketGateway({
  cors: {
    origin: true,
    credentials: true,
  },
})
export class MultiplayerGateway {
  @WebSocketServer()
  server!: Server;

  private rooms = new Map<string, GameRoom>();

  private matchmakingQueue: MatchmakingPlayer[] = [];

  private matchmakingTimer: ReturnType<typeof setTimeout> | null = null;

  private matchmakingStarting = false;

  private readonly MATCHMAKING_TIME = 10;

  private readonly MAX_MATCH_PLAYERS = 10;

  constructor(
    private readonly multiplayerService: MultiplayerService,
  ) { }

  // Xona kodi yaratish
  private generateRoomCode(): string {
    return Math.random()
      .toString(36)
      .substring(2, 8)
      .toUpperCase();
  }

  // Takrorlanmaydigan xona kodi
  private createUniqueRoomCode(): string {
    let code = this.generateRoomCode();

    while (this.rooms.has(code)) {
      code = this.generateRoomCode();
    }

    return code;
  }

  // Clientga yuboriladigan xona ma'lumoti
  private publicRoom(room: GameRoom) {
    return {
      code: room.code,
      ownerId: room.ownerId,
      players: room.players,
      maxPlayers: room.maxPlayers,
      isPlaying: room.isPlaying,
      currentQuestion: room.currentQuestion,
      totalQuestions: room.questions.length,
      categoryIds: room.categoryIds,
      wordIds: room.wordIds,
      wordCount: room.wordCount,
      selectionMode: room.selectionMode,
      wordListId: room.wordListId,
      questionTime: room.questionTime,
    };
  }

  // O'yinchi mavjud xonada ekanligini tekshirish
  private isPlayerInRoom(playerId: string): boolean {
    for (const room of this.rooms.values()) {
      if (room.players.some((player) => player.id === playerId)) {
        return true;
      }
    }

    return false;
  }

  // Matchmaking navbatini yangilash
  private updateMatchmakingQueue() {
    this.matchmakingQueue.forEach((player) => {
      player.socket.emit('matchmakingUpdate', {
        playersWaiting: this.matchmakingQueue.length,
        maxPlayers: this.MAX_MATCH_PLAYERS,
      });
    });
  }

  // Matchmaking navbatidan chiqarish
  private removeFromMatchmaking(playerId: string) {
    this.matchmakingQueue = this.matchmakingQueue.filter(
      (player) => player.id !== playerId,
    );

    if (
      this.matchmakingQueue.length === 0 &&
      this.matchmakingTimer
    ) {
      clearTimeout(this.matchmakingTimer);
      this.matchmakingTimer = null;
    }

    this.updateMatchmakingQueue();
  }

  // Random matchmaking
  @SubscribeMessage('findMatch')
  findMatch(
    @MessageBody() data: { playerName: string },
    @ConnectedSocket() client: Socket,
  ) {
    const name = data?.playerName?.trim();

    if (!name) {
      return {
        success: false,
        message: 'Player name is required',
      };
    }

    if (this.isPlayerInRoom(client.id)) {
      return {
        success: false,
        message: 'You are already in a room',
      };
    }

    if (
      this.matchmakingQueue.some(
        (player) => player.id === client.id,
      )
    ) {
      return {
        success: false,
        message: 'You are already searching',
      };
    }

    if (this.matchmakingStarting) {
      return {
        success: false,
        message: 'A match is being prepared. Try again shortly.',
      };
    }

    this.matchmakingQueue.push({
      id: client.id,
      name,
      socket: client,
    });

    client.emit('matchmakingStarted', {
      message: 'Searching for players...',
    });

    this.updateMatchmakingQueue();

    if (
      this.matchmakingQueue.length >= this.MAX_MATCH_PLAYERS
    ) {
      void this.startRandomMatch();
    } else if (!this.matchmakingTimer) {
      this.matchmakingTimer = setTimeout(() => {
        this.matchmakingTimer = null;
        void this.startRandomMatch();
      }, this.MATCHMAKING_TIME * 1000);
    }

    return {
      success: true,
      message: 'Searching for players',
    };
  }

  // Matchmakingni bekor qilish
  @SubscribeMessage('cancelMatch')
  cancelMatch(
    @ConnectedSocket() client: Socket,
  ) {
    const isSearching = this.matchmakingQueue.some(
      (player) => player.id === client.id,
    );

    if (!isSearching) {
      return {
        success: false,
        message: 'You are not searching',
      };
    }

    this.removeFromMatchmaking(client.id);

    client.emit('matchmakingCancelled');

    return {
      success: true,
      message: 'Search cancelled',
    };
  }

  // Random xona yaratish va o'yinni boshlash
  private async startRandomMatch() {
    if (this.matchmakingStarting) return;

    this.matchmakingStarting = true;

    if (this.matchmakingTimer) {
      clearTimeout(this.matchmakingTimer);
      this.matchmakingTimer = null;
    }

    const matchedPlayers = this.matchmakingQueue.splice(
      0,
      this.MAX_MATCH_PLAYERS,
    );

    this.updateMatchmakingQueue();

    if (matchedPlayers.length < 2) {
      matchedPlayers.forEach((player) => {
        player.socket.emit('matchFailed', {
          message: 'Not enough players found. Please try again.',
        });
      });

      this.matchmakingStarting = false;
      return;
    }

    const code = this.createUniqueRoomCode();

    const room: GameRoom = {
      code,
      ownerId: matchedPlayers[0].id,
      players: matchedPlayers.map((player) => ({
        id: player.id,
        name: player.name,
        isReady: true,
        score: 0,
      })),
      maxPlayers: this.MAX_MATCH_PLAYERS,
      isPlaying: false,
      questions: [],
      currentQuestion: 0,
      answeredPlayers: [],
      questionTimer: null,
      questionEndsAt: 0,
      categoryIds: [],
      wordIds: [],
      wordCount: 10,
      selectionMode: 'random',
      wordListId: null,
      questionTime: 15,
    };

    this.rooms.set(code, room);

    try {
      await Promise.all(
        matchedPlayers.map((player) => player.socket.join(code)),
      );

      const questions =
        await this.multiplayerService.generateQuestions();

      if (!questions.length) {
        throw new Error('No questions available');
      }

      room.questions = questions;
      room.currentQuestion = 0;
      room.isPlaying = true;

      matchedPlayers.forEach((player) => {
        player.socket.emit('matchFound', {
          room: this.publicRoom(room),
        });
      });

      this.server.to(code).emit('gameStarted', {
        totalQuestions: questions.length,
      });

      this.sendQuestion(room);
    } catch {
      this.rooms.delete(code);

      matchedPlayers.forEach((player) => {
        player.socket.leave(code);

        player.socket.emit('matchFailed', {
          message: 'Could not start the game. Please try again.',
        });
      });
    } finally {
      this.matchmakingStarting = false;
    }
  }

  // Savolni barcha o'yinchilarga yuborish
  private sendQuestion(room: GameRoom) {
    const question = room.questions[room.currentQuestion];

    if (!question) {
      this.finishGame(room);
      return;
    }

    if (room.questionTimer) {
      clearTimeout(room.questionTimer);
    }

    room.answeredPlayers = [];

    const QUESTION_TIME = room.questionTime;

    room.questionEndsAt = QUESTION_TIME > 0 ? Date.now() + QUESTION_TIME * 1000 : 0;

    this.server.to(room.code).emit('newQuestion', {
      index: room.currentQuestion,
      totalQuestions: room.questions.length,
      question: {
        id: question.id,
        prompt: question.prompt,
        options: question.options,
      },
      duration: QUESTION_TIME,
      endsAt: room.questionEndsAt,
      players: room.players.map((player) => ({
        id: player.id,
        name: player.name,
        score: player.score,
      })),
    });

    const currentIndex = room.currentQuestion;

    if (QUESTION_TIME > 0) {
      room.questionTimer = setTimeout(() => {
        if (!room.isPlaying || room.currentQuestion !== currentIndex) return;

        this.server.to(room.code).emit('questionTimeUp', {
          questionId: question.id,
        });

        this.server.to(room.code).emit('scoreUpdated', {
          players: room.players.map((player) => ({
            id: player.id,
            name: player.name,
            score: player.score,
          })),
        });

        this.moveToNextQuestion(room);
      }, QUESTION_TIME * 1000);
    } else {
      room.questionTimer = null;
    }
  }

  // O'yinni tugatish
  private finishGame(room: GameRoom) {
    if (room.questionTimer) {
      clearTimeout(room.questionTimer);
      room.questionTimer = null;
    }

    room.questionEndsAt = 0;
    room.isPlaying = false;

    room.players.forEach((player) => {
      player.isReady = false;
    });

    const sortedPlayers = [...room.players].sort(
      (a, b) => b.score - a.score,
    );

    let position = 0;
    let previousScore: number | null = null;

    const leaderboard = sortedPlayers.map((player, index) => {
      if (player.score !== previousScore) {
        position = index + 1;
        previousScore = player.score;
      }

      return {
        position,
        id: player.id,
        name: player.name,
        score: player.score,
      };
    });

    this.server.to(room.code).emit('gameFinished', {
      leaderboard,
    });

    this.server.to(room.code).emit(
      'roomUpdated',
      this.publicRoom(room),
    );
  }

  // Keyingi savol
  private moveToNextQuestion(room: GameRoom) {
    if (room.questionTimer) {
      clearTimeout(room.questionTimer);
      room.questionTimer = null;
    }

    room.questionEndsAt = 0;

    room.currentQuestion += 1;

    if (room.currentQuestion >= room.questions.length) {
      this.finishGame(room);
      return;
    }

    this.sendQuestion(room);
  }

  // Xona yaratish
  @SubscribeMessage('createRoom')
  async createRoom(
    @MessageBody() data: {
      playerName: string;
      categoryIds?: number[];
      wordIds?: number[];
      wordCount?: number;
      selectionMode?: 'random' | 'word-list' | 'randomized-word-list';
      wordListId?: number | null;
      questionTime?: number;
    },
    @ConnectedSocket() client: Socket,
  ) {
    if (!data?.playerName?.trim()) {
      return {
        success: false,
        message: 'Player name is required',
      };
    }

    if (this.isPlayerInRoom(client.id)) {
      return { success: false, message: 'You are already in a room' };
    }

    if (this.matchmakingQueue.some((p) => p.id === client.id)) {
      return {
        success: false,
        message: 'Cancel matchmaking first',
      };
    }

    const wordCount = data.wordCount ?? 10;
    const questionTime = data.questionTime ?? 15;
    const categoryIds = data.categoryIds ?? [];
    const wordIds = data.wordIds ?? [];
    const selectionMode = data.selectionMode ?? 'random';
    const wordListId = data.wordListId ?? null;

    if (!['random', 'word-list', 'randomized-word-list'].includes(selectionMode)) {
      return { success: false, message: 'Invalid word selection mode' };
    }
    if (selectionMode !== 'random' && (!Number.isInteger(wordListId) || !wordListId)) {
      return { success: false, message: 'Choose a word list' };
    }
    if (!Number.isInteger(wordCount) || wordCount < 1 || wordCount > 50) {
      return { success: false, message: 'wordCount must be between 1 and 50' };
    }
    if (!Number.isInteger(questionTime) || questionTime < 0 || questionTime > 3600) {
      return { success: false, message: 'questionTime must be between 0 and 3600 seconds' };
    }
    if (
      !Array.isArray(categoryIds) ||
      categoryIds.some((id) => !Number.isInteger(id) || id < 1) ||
      !Array.isArray(wordIds) ||
      wordIds.some((id) => !Number.isInteger(id) || id < 1)
    ) {
      return { success: false, message: 'categoryIds and wordIds must contain positive integers' };
    }

    const code = this.createUniqueRoomCode();

    const room: GameRoom = {
      code,
      ownerId: client.id,
      players: [
        {
          id: client.id,
          name: data.playerName.trim(),
          isReady: false,
          score: 0,
        },
      ],
      maxPlayers: 10,
      isPlaying: false,
      questions: [],
      currentQuestion: 0,
      answeredPlayers: [],
      questionTimer: null,
      questionEndsAt: 0,
      categoryIds: [...new Set(categoryIds)],
      wordIds: [...new Set(wordIds)],
      wordCount,
      selectionMode,
      wordListId,
      questionTime,
    };

    this.rooms.set(code, room);

    await client.join(code);

    return {
      success: true,
      message: 'Room created successfully',
      room: this.publicRoom(room),
    };
  }

  // Xonaga qo'shilish
  @SubscribeMessage('joinRoom')
  joinRoom(
    @MessageBody()
    data: { roomCode: string; playerName: string },
    @ConnectedSocket() client: Socket,
  ) {
    if (!data?.roomCode || !data?.playerName?.trim()) {
      return {
        success: false,
        message: 'Room code and player name are required',
      };
    }

    if (this.matchmakingQueue.some((p) => p.id === client.id)) {
      return {
        success: false,
        message: 'Cancel matchmaking first',
      };
    }

    if (this.isPlayerInRoom(client.id)) {
      return {
        success: false,
        message: 'You are already in a room',
      };
    }

    const code = data.roomCode.trim().toUpperCase();
    const room = this.rooms.get(code);

    if (!room) {
      return {
        success: false,
        message: 'Room not found',
      };
    }

    if (room.isPlaying) {
      return {
        success: false,
        message: 'Game already started',
      };
    }

    if (room.players.length >= room.maxPlayers) {
      return {
        success: false,
        message: 'Room is full',
      };
    }

    const player: Player = {
      id: client.id,
      name: data.playerName.trim(),
      isReady: false,
      score: 0,
    };

    room.players.push(player);

    client.join(code);

    this.server.to(code).emit(
      'roomUpdated',
      this.publicRoom(room),
    );

    return {
      success: true,
      message: 'Joined room successfully',
      room: this.publicRoom(room),
    };
  }

  // Xona uchun kategoriya va so'z tanlovini yangilash (faqat host)
  @SubscribeMessage('setRoomWords')
  setRoomWords(
    @MessageBody() data: {
      roomCode: string;
      categoryIds?: number[];
      wordIds?: number[];
      wordCount?: number;
      questionTime?: number;
      selectionMode?: 'random' | 'word-list' | 'randomized-word-list';
      wordListId?: number | null;
    },
    @ConnectedSocket() client: Socket,
  ) {
    const room = this.rooms.get(data.roomCode?.trim().toUpperCase());
    if (!room || room.isPlaying) {
      return { success: false, message: 'Room unavailable' };
    }
    if (room.ownerId !== client.id) {
      return { success: false, message: 'Only room owner can change word settings' };
    }

    const categoryIds = data.categoryIds ?? room.categoryIds;
    const wordIds = data.wordIds ?? room.wordIds;
    const wordCount = data.wordCount ?? room.wordCount;
    const questionTime = data.questionTime ?? room.questionTime;
    const selectionMode = data.selectionMode ?? room.selectionMode;
    const wordListId = data.wordListId === undefined ? room.wordListId : data.wordListId;

    if (
      !['random', 'word-list', 'randomized-word-list'].includes(selectionMode) ||
      (selectionMode !== 'random' && (!Number.isInteger(wordListId) || !wordListId)) ||
      !Array.isArray(categoryIds) ||
      categoryIds.some((id) => !Number.isInteger(id) || id < 1) ||
      !Array.isArray(wordIds) ||
      wordIds.some((id) => !Number.isInteger(id) || id < 1) ||
      !Number.isInteger(wordCount) || wordCount < 1 || wordCount > 50 ||
      !Number.isInteger(questionTime) || questionTime < 0 || questionTime > 3600
    ) {
      return { success: false, message: 'Invalid word selection settings' };
    }

    room.categoryIds = [...new Set(categoryIds)];
    room.wordIds = [...new Set(wordIds)];
    room.wordCount = wordCount;
    room.questionTime = questionTime;
    room.selectionMode = selectionMode;
    room.wordListId = selectionMode === 'random' ? null : wordListId;
    this.server.to(room.code).emit('roomUpdated', this.publicRoom(room));
    return { success: true, message: 'Word settings updated', room: this.publicRoom(room) };
  }

  // O'yinchi tayyorligini belgilash
  @SubscribeMessage('playerReady')
  playerReady(
    @MessageBody()
    data: { roomCode: string; isReady: boolean },
    @ConnectedSocket() client: Socket,
  ) {
    const room = this.rooms.get(
      data.roomCode?.trim().toUpperCase(),
    );

    if (!room || room.isPlaying) {
      return {
        success: false,
        message: 'Room unavailable',
      };
    }

    const player = room.players.find(
      (p) => p.id === client.id,
    );

    if (!player) {
      return {
        success: false,
        message: 'Player not found',
      };
    }

    player.isReady = Boolean(data.isReady);

    this.server.to(room.code).emit(
      'roomUpdated',
      this.publicRoom(room),
    );

    return {
      success: true,
      room: this.publicRoom(room),
    };
  }

  // O'yinni boshlash
  @SubscribeMessage('startGame')
  async startGame(
    @MessageBody() data: { roomCode: string },
    @ConnectedSocket() client: Socket,
  ) {
    const room = this.rooms.get(
      data.roomCode?.trim().toUpperCase(),
    );

    if (!room) {
      return {
        success: false,
        message: 'Room not found',
      };
    }

    if (room.ownerId !== client.id) {
      return {
        success: false,
        message: 'Only room owner can start game',
      };
    }

    if (room.isPlaying) {
      return {
        success: false,
        message: 'Game already started',
      };
    }

    if (room.players.length < 2) {
      return {
        success: false,
        message: 'At least 2 players required',
      };
    }

    if (!room.players.every((p) => p.isReady)) {
      return {
        success: false,
        message: 'All players must be ready',
      };
    }


    try {
      const questions = await this.multiplayerService.generateQuestions({
        categoryIds: room.categoryIds,
        wordIds: room.wordIds,
        wordCount: room.wordCount,
        selectionMode: room.selectionMode,
        wordListId: room.wordListId ?? undefined,
      });

      if (!questions.length) {
        return {
          success: false,
          message: 'No questions available',
        };
      }

      room.questions = questions;
      room.currentQuestion = 0;
      room.answeredPlayers = [];

      room.players.forEach((player) => {
        player.score = 0;
      });

      room.isPlaying = true;

      this.server.to(room.code).emit('gameStarted', {
        totalQuestions: questions.length,
      });

      this.sendQuestion(room);

      return {
        success: true,
        message: 'Game started',
      };
    } catch {
      return {
        success: false,
        message: 'Could not generate questions',
      };
    }
  }

  // Javobni qabul qilish
  @SubscribeMessage('submitAnswer')
  submitAnswer(
    @MessageBody()
    data: {
      roomCode: string;
      questionId: number;
      answer: string;
    },
    @ConnectedSocket() client: Socket,
  ) {
    const room = this.rooms.get(
      data.roomCode?.trim().toUpperCase(),
    );

    if (!room || !room.isPlaying) {
      return {
        success: false,
        message: 'Game is not active',
      };
    }

    const player = room.players.find(
      (p) => p.id === client.id,
    );

    if (!player) {
      return {
        success: false,
        message: 'Player not found',
      };
    }

    if (room.answeredPlayers.includes(client.id)) {
      return {
        success: false,
        message: 'You already answered this question',
      };
    }

    const question = room.questions[room.currentQuestion];

    if (!question || question.id !== data.questionId) {
      return {
        success: false,
        message: 'Invalid question',
      };
    }

    if (
      typeof data.answer !== 'string' ||
      Date.now() > room.questionEndsAt
    ) {
      return {
        success: false,
        message: 'Invalid or expired answer',
      };
    }

    if (!question.options.some((option) =>
      option.trim().toLowerCase() === data.answer.trim().toLowerCase()
    )) {
      return { success: false, message: 'Answer is not one of the available options' };
    }

    const correct =
      data.answer.trim().toLowerCase() ===
      question.answer.trim().toLowerCase();

    if (correct) {
      player.score += 1;
    }

    room.answeredPlayers.push(client.id);

    client.emit('answerResult', {
      correct,
      score: player.score,
      questionId: question.id,
    });

    if (
      room.answeredPlayers.length === room.players.length
    ) {
      this.server.to(room.code).emit('scoreUpdated', {
        players: room.players.map((p) => ({
          id: p.id,
          name: p.name,
          score: p.score,
        })),
      });

      this.moveToNextQuestion(room);
    }

    return {
      success: true,
      message: 'Answer received',
    };
  }

  // O'yinchi chiqib ketganda
  handleDisconnect(client: Socket) {
    this.removeFromMatchmaking(client.id);

    for (const [code, room] of this.rooms.entries()) {
      const playerIndex = room.players.findIndex(
        (player) => player.id === client.id,
      );

      if (playerIndex === -1) continue;

      room.players.splice(playerIndex, 1);

      room.answeredPlayers =
        room.answeredPlayers.filter(
          (id) => id !== client.id,
        );

      if (room.players.length === 0) {
        if (room.questionTimer) {
          clearTimeout(room.questionTimer);
        }

        this.rooms.delete(code);
        continue;
      }

      if (room.ownerId === client.id) {
        room.ownerId = room.players[0].id;
      }

      if (
        room.isPlaying &&
        room.answeredPlayers.length === room.players.length
      ) {
        this.moveToNextQuestion(room);
      }

      this.server.to(code).emit(
        'roomUpdated',
        this.publicRoom(room),
      );
    }
  }
}
