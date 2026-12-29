import { useEffect, useState } from "react";
import axiosClient from "../api/axios";
import socket from "../api/socket";

interface Player {
    id: string;
    name: string;
    isReady: boolean;
    score: number;
}

interface Room {
    code: string;
    ownerId: string;
    players: Player[];
    maxPlayers: number;
    isPlaying: boolean;
    currentQuestion: number;
    totalQuestions: number;
    categoryIds?: number[];
    wordIds?: number[];
    wordCount?: number;
    selectionMode?: 'random' | 'word-list' | 'randomized-word-list';
    wordListId?: number | null;
    questionTime?: number;
}

interface RoomResponse {
    success: boolean;
    message: string;
    room?: Room;
}

interface IWordListCategory {
    id: number;
    title: string;
}

interface IWordList {
    id: number;
    title: string;
    category_id: number;
}

interface IAvailableWord {
    id: number;
    value: string;
}

interface Question {
    id: number;
    prompt: string;
    options: string[];
}

interface QuestionData {
    index: number;
    totalQuestions: number;
    duration: number;
    endsAt: number;
    question: Question;
    players: {
        id: string;
        name: string;
        score: number;
    }[];
}

interface AnswerResult {
    correct: boolean;
    score: number;
    questionId: number;
}

interface LeaderboardItem {
    position: number;
    id: string;
    name: string;
    score: number;
}

interface MatchmakingUpdate {
    playersWaiting: number;
    maxPlayers: number;
}

interface MatchFoundResponse {
    room?: Room;
}

export default function Multiplayer() {
    const [playerName, setPlayerName] = useState("");
    const [roomCode, setRoomCode] = useState("");
    const [room, setRoom] = useState<Room | null>(null);

    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [connected, setConnected] = useState(false);

    const [question, setQuestion] = useState<QuestionData | null>(null);
    const [selectedAnswer, setSelectedAnswer] = useState("");
    const [answered, setAnswered] = useState(false);
    const [answerResult, setAnswerResult] =
        useState<AnswerResult | null>(null);

    const [timeLeft, setTimeLeft] = useState(15);
    const [timeUp, setTimeUp] = useState(false);

    const [leaderboard, setLeaderboard] =
        useState<LeaderboardItem[] | null>(null);

    const [gameStarted, setGameStarted] = useState(false);
    const [copied, setCopied] = useState(false);

    // RANDOM MATCHMAKING STATES
    const [isSearching, setIsSearching] = useState(false);
    const [playersWaiting, setPlayersWaiting] = useState(0);
    const [matchMessage, setMatchMessage] = useState("");

    // HOST WORD SELECTION
    const [categories, setCategories] = useState<IWordListCategory[]>([]);
    const [wordLists, setWordLists] = useState<IWordList[]>([]);
    const [availableWords, setAvailableWords] = useState<IAvailableWord[]>([]);
    const [selectedCategoryId, setSelectedCategoryId] = useState("");
    const [selectedListId, setSelectedListId] = useState("");
    const [selectionMode, setSelectionMode] = useState<"random" | "word-list" | "randomized-word-list">("random");
    const [wordCount, setWordCount] = useState(10);
    const [questionTime, setQuestionTime] = useState(15);
    const [loadingWords, setLoadingWords] = useState(false);
    const [settingsSaving, setSettingsSaving] = useState(false);

    // SOCKET EVENTS
    useEffect(() => {
        const onConnect = () => {
            setConnected(true);
            setError("");
        };

        const onDisconnect = () => {
            setConnected(false);
        };

        const onRoomUpdated = (updatedRoom: Room) => {
            setRoom(updatedRoom);
            setQuestionTime(updatedRoom.questionTime ?? 15);
        };

        const onGameStarted = () => {
            setGameStarted(true);
            setLeaderboard(null);
            setQuestion(null);
            setAnswerResult(null);
            setTimeUp(false);
            setAnswered(false);
            setSelectedAnswer("");
        };

        const onNewQuestion = (data: QuestionData) => {
            setQuestion(data);
            setSelectedAnswer("");
            setAnswered(false);
            setAnswerResult(null);
            setTimeUp(false);
            setTimeLeft(data.duration);
            setError("");
            setGameStarted(true);
        };

        const onAnswerResult = (result: AnswerResult) => {
            setAnswerResult(result);
            // Multiplayer javoblari ham umumiy learning progressga yoziladi.
            // Server socket eventini faqat joriy o'yinchiga yuboradi.
            axiosClient.post("/progress/answer", {
                word_id: result.questionId,
                correct: result.correct,
            }).catch((err) => console.error("Multiplayer progress saqlanmadi", err));
        };

        const onQuestionTimeUp = () => {
            setTimeUp(true);
            setAnswered(true);
        };

        const onScoreUpdated = (data: {
            players: {
                id: string;
                name: string;
                score: number;
            }[];
        }) => {
            setRoom((previous) => {
                if (!previous) return previous;

                return {
                    ...previous,
                    players: previous.players.map((player) => {
                        const updated = data.players.find(
                            (p) => p.id === player.id
                        );

                        return updated
                            ? { ...player, score: updated.score }
                            : player;
                    }),
                };
            });
        };

        const onGameFinished = (data: {
            leaderboard: LeaderboardItem[];
        }) => {
            setLeaderboard(data.leaderboard);
            setQuestion(null);
            setGameStarted(false);
            setAnswered(false);
            setSelectedAnswer("");
            setTimeUp(false);
        };

        // MATCHMAKING EVENTS

        const onMatchmakingStarted = () => {
            setIsSearching(true);
            setMatchMessage("Searching for players...");
            setPlayersWaiting(1);
            setError("");
        };

        const onMatchmakingUpdate = (data: MatchmakingUpdate) => {
            setPlayersWaiting(data.playersWaiting);
        };

        const onMatchFound = (data: MatchFoundResponse | Room) => {
            const matchedRoom = "code" in data ? data : data.room;

            if (!matchedRoom) {
                setIsSearching(false);
                setPlayersWaiting(0);
                setError("Match room not found!");
                return;
            }

            setRoom(matchedRoom);

            setIsSearching(false);
            setPlayersWaiting(0);
            setMatchMessage("Match found!");

            setLeaderboard(null);
            setQuestion(null);
            setAnswerResult(null);
            setSelectedAnswer("");
            setAnswered(false);
            setTimeUp(false);
            setGameStarted(true);
            setError("");
        };

        const onMatchFailed = (data: { message?: string }) => {
            setIsSearching(false);
            setPlayersWaiting(0);
            setMatchMessage("");
            setError(
                data?.message || "Could not find enough players."
            );
        };

        const onMatchmakingCancelled = () => {
            setIsSearching(false);
            setPlayersWaiting(0);
            setMatchMessage("");
        };

        socket.on("connect", onConnect);
        socket.on("disconnect", onDisconnect);
        socket.on("roomUpdated", onRoomUpdated);
        socket.on("gameStarted", onGameStarted);
        socket.on("newQuestion", onNewQuestion);
        socket.on("answerResult", onAnswerResult);
        socket.on("questionTimeUp", onQuestionTimeUp);
        socket.on("scoreUpdated", onScoreUpdated);
        socket.on("gameFinished", onGameFinished);

        socket.on("matchmakingStarted", onMatchmakingStarted);
        socket.on("matchmakingUpdate", onMatchmakingUpdate);
        socket.on("matchFound", onMatchFound);
        socket.on("matchFailed", onMatchFailed);
        socket.on("matchmakingCancelled", onMatchmakingCancelled);

        socket.connect();

        if (socket.connected) {
            setConnected(true);
        }

        return () => {
            socket.off("connect", onConnect);
            socket.off("disconnect", onDisconnect);
            socket.off("roomUpdated", onRoomUpdated);
            socket.off("gameStarted", onGameStarted);
            socket.off("newQuestion", onNewQuestion);
            socket.off("answerResult", onAnswerResult);
            socket.off("questionTimeUp", onQuestionTimeUp);
            socket.off("scoreUpdated", onScoreUpdated);
            socket.off("gameFinished", onGameFinished);

            socket.off("matchmakingStarted", onMatchmakingStarted);
            socket.off("matchmakingUpdate", onMatchmakingUpdate);
            socket.off("matchFound", onMatchFound);
            socket.off("matchFailed", onMatchFailed);
            socket.off("matchmakingCancelled", onMatchmakingCancelled);

            socket.disconnect();
        };
    }, []);

    // LOAD CATEGORIES
    useEffect(() => {
        axiosClient.get("/word-list-categories")
            .then((res) => {
                const items = Array.isArray(res.data)
                    ? res.data
                    : res.data?.data ?? [];
                setCategories(items);
            })
            .catch((err) => {
                setError(
                    err.response?.data?.message ||
                    "Could not load word categories."
                );
            });
    }, []);

    // LOAD WORD LISTS WHEN CATEGORY CHANGES
    useEffect(() => {
        setSelectedListId("");
        setWordLists([]);
        setAvailableWords([]);

        if (!selectedCategoryId) return;

        let active = true;

        axiosClient.get("/word-lists")
            .then((res) => {
                if (!active) return;

                const items = Array.isArray(res.data)
                    ? res.data
                    : res.data?.data ?? [];

                setWordLists(
                    items.filter(
                        (list: IWordList) =>
                            list.category_id === Number(selectedCategoryId)
                    )
                );
            })
            .catch((err) => {
                if (!active) return;
                setError(
                    err.response?.data?.message ||
                    "Could not load word lists."
                );
            });

        return () => {
            active = false;
        };
    }, [selectedCategoryId]);

    // TIMER
    useEffect(() => {
        if (!question || question.duration === 0) return;

        const updateTimer = () => {
            const remaining = Math.max(
                0,
                Math.ceil((question.endsAt - Date.now()) / 1000)
            );

            setTimeLeft(remaining);
        };

        updateTimer();

        const timer = setInterval(updateTimer, 200);

        return () => clearInterval(timer);
    }, [question]);

    // RANDOM MATCH
    const findRandomMatch = () => {
        if (!playerName.trim()) {
            setError("Enter your name first.");
            return;
        }

        if (!connected) {
            setError("Server is disconnected.");
            return;
        }

        setError("");
        setMatchMessage("Searching for players...");
        setIsSearching(true);
        setPlayersWaiting(1);

        socket.emit("findMatch", {
            playerName: playerName.trim(),
        });
    };

    // CANCEL RANDOM MATCH
    const cancelRandomMatch = () => {
        socket.emit("cancelMatch");
    };

    // CREATE ROOM
    const createRoom = () => {
        if (!playerName.trim()) {
            setError("Enter your name first.");
            return;
        }

        setLoading(true);
        setError("");
        setSelectionMode("random");
        setSelectedListId("");
        setSelectedCategoryId("");
        setWordCount(10);

        socket.emit(
            "createRoom",
            {
                playerName: playerName.trim(),
                categoryIds: [],
                wordIds: [],
                wordCount: 10,
                questionTime,
                selectionMode: "random",
                wordListId: null,
            },
            (response: RoomResponse) => {
                setLoading(false);

                if (!response?.success || !response.room) {
                    setError(
                        response?.message || "Could not create room."
                    );
                    return;
                }

                setRoom(response.room);
                setQuestionTime(response.room.questionTime ?? 15);
            }
        );
    };

    // JOIN ROOM
    const joinRoom = () => {
        if (!playerName.trim() || !roomCode.trim()) {
            setError("Enter your name and room code.");
            return;
        }

        setLoading(true);
        setError("");

        socket.emit(
            "joinRoom",
            {
                playerName: playerName.trim(),
                roomCode: roomCode.trim().toUpperCase(),
            },
            (response: RoomResponse) => {
                setLoading(false);

                if (!response?.success || !response.room) {
                    setError(
                        response?.message || "Could not join room."
                    );
                    return;
                }

                setRoom(response.room);
                setQuestionTime(response.room.questionTime ?? 15);
            }
        );
    };

    // LOAD WORDS FROM SELECTED WORD LIST
    const handleWordListChange = async (listId: string) => {
        setSelectedListId(listId);
        setAvailableWords([]);
        setError("");

        if (!listId) return;

        setLoadingWords(true);

        try {
            const res = await axiosClient.get(`/word-lists/${listId}`);
            const items = res.data?.wordListItems ?? res.data?.data?.wordListItems ?? [];

            const mappedWords: IAvailableWord[] = items
                .filter((item: any) => (item?.word_id ?? item?.word?.id) && item?.word?.value)
                .map((item: any) => ({
                    id: Number(item.word_id ?? item.word.id),
                    value: String(item.word.value),
                }));

            setAvailableWords(mappedWords);
        } catch (err: any) {
            setError(
                err.response?.data?.message ||
                "Could not load words from this list."
            );
        } finally {
            setLoadingWords(false);
        }
    };

    // SAVE HOST WORD SETTINGS
    const saveWordSettings = () => {
        if (!room || !isOwner) return;

        if (!Number.isInteger(wordCount) || wordCount < 1 || wordCount > 50) {
            setError("Question count must be between 1 and 50.");
            return;
        }
        if (!Number.isInteger(questionTime) || questionTime < 0 || questionTime > 3600) {
            setError("Time must be a whole number between 0 and 3600 seconds.");
            return;
        }

        if (selectionMode !== "random") {
            if (!selectedListId) {
                setError("Choose a word list first.");
                return;
            }
            if (availableWords.length < 4) {
                setError("The selected word list must contain at least 4 usable words.");
                return;
            }
            if (wordCount > availableWords.length) {
                setError(`This list contains ${availableWords.length} usable words. Reduce the question count.`);
                return;
            }
        }

        setSettingsSaving(true);
        setError("");

        socket.emit(
            "setRoomWords",
            {
                roomCode: room.code,
                categoryIds: [],
                wordIds: [],
                wordCount,
                questionTime,
                selectionMode,
                wordListId: selectionMode === "random" ? null : Number(selectedListId),
            },
            (response: RoomResponse) => {
                setSettingsSaving(false);
                if (!response?.success) {
                    setError(response?.message || "Could not save word settings.");
                    return;
                }
                if (response.room) setRoom(response.room);
            }
        );
    };

    // READY
    const toggleReady = () => {
        if (!room || room.isPlaying) return;

        const myPlayer = room.players.find(
            (player) => player.id === socket.id
        );

        socket.emit("playerReady", {
            roomCode: room.code,
            isReady: !myPlayer?.isReady,
        });
    };

    // START GAME
    const startGame = () => {
        if (!room) return;

        setError("");

        socket.emit(
            "startGame",
            { roomCode: room.code },
            (response: {
                success: boolean;
                message: string;
            }) => {
                if (!response?.success) {
                    setError(
                        response?.message || "Could not start game."
                    );
                }
            }
        );
    };

    // SUBMIT ANSWER
    const submitAnswer = (answer: string) => {
        if (!room || !question || answered || (question.duration > 0 && timeLeft <= 0)) {
            return;
        }

        setSelectedAnswer(answer);
        setAnswered(true);
        setError("");

        socket.emit(
            "submitAnswer",
            {
                roomCode: room.code,
                questionId: question.question.id,
                answer,
            },
            (response: {
                success: boolean;
                message: string;
            }) => {
                if (!response?.success) {
                    setError(
                        response?.message || "Answer failed."
                    );

                    setAnswered(false);
                    setSelectedAnswer("");
                }
            }
        );
    };

    // BACK TO ROOM
    const backToRoom = () => {
        setLeaderboard(null);
        setQuestion(null);
        setGameStarted(false);
        setAnswerResult(null);
        setSelectedAnswer("");
        setAnswered(false);
        setTimeUp(false);
        setTimeLeft(question?.duration ?? 15);
        setError("");
    };

    // COPY ROOM CODE
    const copyRoomCode = async () => {
        try {
            await navigator.clipboard.writeText(room?.code ?? "");
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        } catch {
            setError("Could not copy room code.");
        }
    };

    const myPlayer = room?.players.find(
        (player) => player.id === socket.id
    );

    const isOwner = room?.ownerId === socket.id;

    const allReady =
        Boolean(room) &&
        room!.players.length >= 2 &&
        room!.players.every((player) => player.isReady);

    const wordSettingsSaved = Boolean(
        room &&
        room.selectionMode === selectionMode &&
        room.wordListId === (selectionMode === "random" ? null : Number(selectedListId)) &&
        room.wordCount === wordCount &&
        (room.questionTime ?? 15) === questionTime
    );

    const sortedPlayers = [...(room?.players ?? [])].sort(
        (a, b) => b.score - a.score
    );

    const timerPercentage = question
        ? (timeLeft / question.duration) * 100
        : 100;

    const progressPercentage = question
        ? ((question.index + 1) / question.totalQuestions) * 100
        : 0;

    const getInitials = (name: string) =>
        name.trim().slice(0, 2).toUpperCase();

    const getOptionStyle = (option: string) => {
        if (selectedAnswer !== option) {
            return "border-[#E3DFD3] bg-white text-[#1B1F23] hover:border-[#1F6F5C] hover:bg-[#F5F8F5]";
        }

        if (answerResult?.correct) {
            return "border-[#1F6F5C] bg-[#E3EFEA] text-[#1F6F5C]";
        }

        if (answerResult && !answerResult.correct) {
            return "border-red-300 bg-red-50 text-red-700";
        }

        return "border-[#1F6F5C] bg-[#E3EFEA] text-[#1F6F5C]";
    };

    return (
        <main className="min-h-screen bg-[#F6F4EE] px-4 py-8 md:px-8 md:py-12">
            <div className="mx-auto max-w-4xl">

                {/* HEADER */}
                <header className="mb-8">
                    <button
                        onClick={() => window.history.back()}
                        className="mb-7 inline-flex items-center gap-2 text-sm font-semibold text-[#1F6F5C] transition hover:gap-3"
                    >
                        <span>←</span>
                        Back to games
                    </button>

                    <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
                        <div>
                            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-[#E3EFEA] px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-[#1F6F5C]">
                                <span className="h-2 w-2 rounded-full bg-[#1F6F5C]" />
                                Vocab multiplayer
                            </div>

                            <h1 className="font-serif text-4xl font-bold tracking-tight text-[#1B1F23] md:text-5xl">
                                Play together.
                            </h1>

                            <p className="mt-3 max-w-lg text-sm leading-6 text-[#4A4F55] md:text-base">
                                Challenge your friends, test your vocabulary
                                and see who gets the highest score.
                            </p>
                        </div>

                        <div className="inline-flex w-fit items-center gap-2 rounded-full border border-[#E3DFD3] bg-white px-4 py-2.5 shadow-sm">
                            <span
                                className={`h-2.5 w-2.5 rounded-full ${connected
                                    ? "bg-emerald-500"
                                    : "bg-red-500"
                                    }`}
                            />
                            <span className="text-xs font-semibold text-[#4A4F55]">
                                {connected
                                    ? "Server connected"
                                    : "Disconnected"}
                            </span>
                        </div>
                    </div>
                </header>

                {/* CREATE / JOIN / RANDOM MATCH */}
                {!room && (
                    <section className="grid gap-5 md:grid-cols-2">

                        {/* RANDOM MATCH */}
                        <div className="rounded-3xl border border-[#B9D9CB] bg-[#E3EFEA] p-6 shadow-sm transition hover:shadow-md md:col-span-2 md:p-8">
                            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
                                <div>
                                    <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-2xl">
                                        🎯
                                    </div>

                                    <h2 className="text-2xl font-bold text-[#1B1F23]">
                                        Random Match
                                    </h2>

                                    <p className="mt-2 max-w-lg text-sm leading-6 text-[#4A4F55]">
                                        Find other players automatically
                                        and start a multiplayer quiz together.
                                        Play with 2–10 players.
                                    </p>

                                    {isSearching && (
                                        <div className="mt-5">
                                            <p className="text-sm font-bold text-[#1F6F5C]">
                                                {matchMessage}
                                            </p>

                                            <p className="mt-2 text-xs text-[#4A4F55]">
                                                Players waiting: {playersWaiting}/10
                                            </p>

                                            <div className="mt-3 h-2 max-w-xs overflow-hidden rounded-full bg-white">
                                                <div
                                                    className="h-full rounded-full bg-[#1F6F5C] transition-all duration-300"
                                                    style={{
                                                        width: `${Math.min(
                                                            (playersWaiting / 10) * 100,
                                                            100
                                                        )}%`,
                                                    }}
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <div className="flex w-full flex-col gap-3 sm:w-48">
                                    {!isSearching ? (
                                        <button
                                            onClick={findRandomMatch}
                                            disabled={!connected}
                                            className="w-full rounded-xl bg-[#1F6F5C] px-5 py-4 text-sm font-bold text-white shadow-sm transition hover:bg-[#195B4B] disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                            Find a match →
                                        </button>
                                    ) : (
                                        <button
                                            onClick={cancelRandomMatch}
                                            className="w-full rounded-xl border border-red-200 bg-white px-5 py-4 text-sm font-bold text-red-600 transition hover:bg-red-50"
                                        >
                                            Cancel search
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* CREATE ROOM */}
                        <div className="group rounded-3xl border border-[#E3DFD3] bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg md:p-8">
                            <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E3EFEA] text-2xl">
                                ✨
                            </div>

                            <h2 className="text-2xl font-bold text-[#1B1F23]">
                                Create a room
                            </h2>

                            <p className="mt-2 text-sm leading-6 text-[#4A4F55]">
                                Start a new game and invite your friends
                                with a room code.
                            </p>

                            <label className="mt-7 block text-sm font-semibold text-[#1B1F23]">
                                Your name
                            </label>

                            <input
                                value={playerName}
                                onChange={(e) => setPlayerName(e.target.value)}
                                placeholder="Enter your name"
                                maxLength={30}
                                className="mt-2 w-full rounded-xl border border-[#E3DFD3] bg-[#FAF9F6] px-4 py-3.5 text-sm outline-none transition placeholder:text-[#A3A09A] focus:border-[#1F6F5C] focus:bg-white focus:ring-4 focus:ring-[#1F6F5C]/10"
                            />

                            <button
                                onClick={createRoom}
                                disabled={loading || !connected}
                                className="mt-5 w-full rounded-xl bg-[#1F6F5C] px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#195B4B] hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {loading ? "Please wait..." : "Create room →"}
                            </button>
                        </div>

                        {/* JOIN ROOM */}
                        <div className="rounded-3xl border border-[#E3DFD3] bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg md:p-8">
                            <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F6F0DF] text-2xl">
                                🚪
                            </div>

                            <h2 className="text-2xl font-bold text-[#1B1F23]">
                                Join a room
                            </h2>

                            <p className="mt-2 text-sm leading-6 text-[#4A4F55]">
                                Already have a room code? Enter it
                                and join your friends.
                            </p>

                            <label className="mt-7 block text-sm font-semibold text-[#1B1F23]">
                                Your name
                            </label>

                            <input
                                value={playerName}
                                onChange={(e) => setPlayerName(e.target.value)}
                                placeholder="Enter your name"
                                maxLength={30}
                                className="mt-2 w-full rounded-xl border border-[#E3DFD3] bg-[#FAF9F6] px-4 py-3.5 text-sm outline-none transition placeholder:text-[#A3A09A] focus:border-[#1F6F5C] focus:bg-white focus:ring-4 focus:ring-[#1F6F5C]/10"
                            />

                            <label className="mt-4 block text-sm font-semibold text-[#1B1F23]">
                                Room code
                            </label>

                            <input
                                value={roomCode}
                                onChange={(e) =>
                                    setRoomCode(e.target.value.toUpperCase())
                                }
                                placeholder="e.g. ABC123"
                                maxLength={6}
                                className="mt-2 w-full rounded-xl border border-[#E3DFD3] bg-[#FAF9F6] px-4 py-3.5 text-center text-lg font-bold uppercase tracking-[0.3em] outline-none transition placeholder:text-sm placeholder:font-normal placeholder:tracking-normal focus:border-[#1F6F5C] focus:bg-white focus:ring-4 focus:ring-[#1F6F5C]/10"
                            />

                            <button
                                onClick={joinRoom}
                                disabled={loading || !connected}
                                className="mt-5 w-full rounded-xl border border-[#1F6F5C] bg-white px-5 py-3.5 text-sm font-bold text-[#1F6F5C] transition hover:bg-[#E3EFEA] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {loading ? "Please wait..." : "Join room →"}
                            </button>
                        </div>
                    </section>
                )}

                {/* ROOM LOBBY */}
                {room && !gameStarted && !leaderboard && (
                    <section className="overflow-hidden rounded-3xl border border-[#E3DFD3] bg-white shadow-sm">
                        <div className="bg-[#1F6F5C] px-6 py-7 text-white md:px-8">
                            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
                                <div>
                                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/65">
                                        Your game room
                                    </p>

                                    <h2 className="mt-2 text-3xl font-bold tracking-widest">
                                        {room.code}
                                    </h2>

                                    <p className="mt-2 text-sm text-white/70">
                                        Share this code with your friends.
                                    </p>
                                </div>

                                <button
                                    onClick={copyRoomCode}
                                    className="rounded-xl bg-white px-5 py-3 text-sm font-bold text-[#1F6F5C] transition hover:bg-[#E3EFEA]"
                                >
                                    {copied ? "✓ Copied!" : "▢ Copy code"}
                                </button>
                            </div>
                        </div>

                        <div className="p-6 md:p-8">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="text-xl font-bold text-[#1B1F23]">
                                        Players
                                    </h3>
                                    <p className="mt-1 text-sm text-[#8A8A8A]">
                                        Waiting for everyone to get ready
                                    </p>
                                </div>

                                <div className="rounded-full bg-[#E3EFEA] px-4 py-2 text-sm font-bold text-[#1F6F5C]">
                                    {room.players.length}/{room.maxPlayers}
                                </div>
                            </div>

                            <div className="mt-6 grid gap-3 sm:grid-cols-2">
                                {room.players.map((player, index) => (
                                    <div
                                        key={player.id}
                                        className={`flex items-center gap-3 rounded-2xl border p-4 transition ${player.isReady
                                            ? "border-[#B9D9CB] bg-[#F1F8F4]"
                                            : "border-[#E3DFD3] bg-[#FAF9F6]"
                                            }`}
                                    >
                                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#1F6F5C] text-sm font-bold text-white">
                                            {getInitials(player.name)}
                                        </div>

                                        <div className="min-w-0 flex-1">
                                            <p className="truncate font-bold text-[#1B1F23]">
                                                {player.name}
                                                {player.id === socket.id && (
                                                    <span className="ml-1 text-xs font-normal text-[#8A8A8A]">
                                                        (You)
                                                    </span>
                                                )}
                                            </p>

                                            <p className="mt-1 text-xs text-[#8A8A8A]">
                                                {player.id === room.ownerId
                                                    ? "Room host"
                                                    : `Player ${index + 1}`}
                                            </p>
                                        </div>

                                        <span
                                            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${player.isReady
                                                ? "bg-[#D8EDE1] text-[#1F6F5C]"
                                                : "bg-[#EEECE7] text-[#77736C]"
                                                }`}
                                        >
                                            {player.isReady ? "✓ Ready" : "Waiting"}
                                        </span>
                                    </div>
                                ))}

                                {Array.from({
                                    length: Math.max(
                                        0,
                                        room.maxPlayers - room.players.length
                                    ),
                                }).map((_, index) => (
                                    <div
                                        key={`empty-${index}`}
                                        className="flex items-center gap-3 rounded-2xl border border-dashed border-[#D8D3C7] bg-[#FAF9F6] p-4"
                                    >
                                        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#EEECE7] text-xl text-[#A3A09A]">
                                            +
                                        </div>

                                        <div>
                                            <p className="text-sm font-semibold text-[#8A8A8A]">
                                                Waiting for player
                                            </p>
                                            <p className="mt-1 text-xs text-[#B0ACA3]">
                                                Invite a friend
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {isOwner ? (
                                <div className="mt-8 rounded-2xl border border-[#E3DFD3] bg-[#FAF9F6] p-5">
                                    <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                                        <div>
                                            <h3 className="text-lg font-bold text-[#1B1F23]">
                                                Choose quiz words
                                            </h3>
                                            <p className="mt-1 text-sm text-[#6F716D]">
                                                Choose random words from the dictionary or use a selected Word List.
                                            </p>
                                        </div>
                                        <span className="rounded-full bg-[#E3EFEA] px-3 py-1.5 text-xs font-bold text-[#1F6F5C]">
                                            {selectionMode === "random" ? "Entire dictionary" : `${availableWords.length} words in list`}
                                        </span>
                                    </div>

                                    <label className="mt-5 block">
                                        <span className="mb-2 block text-sm font-semibold text-[#1B1F23]">Word selection mode</span>
                                        <select
                                            value={selectionMode}
                                            onChange={(e) => {
                                                const mode = e.target.value as typeof selectionMode;
                                                setSelectionMode(mode);
                                                setError("");
                                                if (mode === "random") {
                                                    setAvailableWords([]);
                                                    setSelectedListId("");
                                                    setSelectedCategoryId("");
                                                }
                                            }}
                                            className="w-full rounded-xl border border-[#CFCABA] bg-white px-4 py-3 text-sm text-[#1B1F23] outline-none focus:border-[#1F6F5C]"
                                        >
                                            <option value="random">Random — entire dictionary</option>
                                            <option value="word-list">Word List — keep list order</option>
                                            <option value="randomized-word-list">Randomized Word List — shuffle list</option>
                                        </select>
                                    </label>

                                    {selectionMode !== "random" && (
                                        <div className="mt-5 rounded-xl border border-[#E3DFD3] bg-white p-4">
                                            <h4 className="font-bold text-[#1B1F23]">Choose a Word List</h4>
                                            <p className="mt-1 text-xs text-[#77736C]">
                                                All usable words from the selected list will be included automatically.
                                            </p>

                                            <div className="mt-4 grid gap-3 sm:grid-cols-2">
                                                <label className="block">
                                                    <span className="mb-2 block text-sm font-semibold text-[#1B1F23]">Category</span>
                                                    <select
                                                        value={selectedCategoryId}
                                                        onChange={(e) => setSelectedCategoryId(e.target.value)}
                                                        className="w-full rounded-xl border border-[#CFCABA] bg-white px-4 py-3 text-sm text-[#1B1F23] outline-none focus:border-[#1F6F5C]"
                                                    >
                                                        <option value="">Choose category</option>
                                                        {categories.map((category) => (
                                                            <option key={category.id} value={category.id}>{category.title}</option>
                                                        ))}
                                                    </select>
                                                </label>

                                                <label className="block">
                                                    <span className="mb-2 block text-sm font-semibold text-[#1B1F23]">Word list</span>
                                                    <select
                                                        value={selectedListId}
                                                        onChange={(e) => handleWordListChange(e.target.value)}
                                                        disabled={!selectedCategoryId || wordLists.length === 0}
                                                        className="w-full rounded-xl border border-[#CFCABA] bg-white px-4 py-3 text-sm text-[#1B1F23] outline-none focus:border-[#1F6F5C] disabled:cursor-not-allowed disabled:bg-[#EEECE7]"
                                                    >
                                                        <option value="">
                                                            {!selectedCategoryId ? "Select a category first" : wordLists.length === 0 ? "No word lists in this category" : "Choose a word list"}
                                                        </option>
                                                        {wordLists.map((list) => (
                                                            <option key={list.id} value={list.id}>{list.title}</option>
                                                        ))}
                                                    </select>
                                                </label>
                                            </div>

                                            {selectedListId && (
                                                <div className="mt-4">
                                                    <p className="mb-2 text-sm font-semibold text-[#1B1F23]">Words in saved list order</p>
                                                    <div className="max-h-56 overflow-y-auto rounded-xl border border-[#E3DFD3] bg-[#FAF9F6] p-3">
                                                        {loadingWords ? (
                                                            <p className="py-4 text-center text-sm text-[#77736C]">Loading words...</p>
                                                        ) : availableWords.length === 0 ? (
                                                            <p className="py-4 text-center text-sm text-[#77736C]">This word list has no usable words.</p>
                                                        ) : (
                                                            <ol className="grid gap-2 sm:grid-cols-2">
                                                                {availableWords.map((word, index) => (
                                                                    <li key={word.id} className="flex items-center gap-2 rounded-lg border border-[#EEECE7] bg-white px-3 py-2 text-sm text-[#1B1F23]">
                                                                        <span className="text-xs font-bold text-[#1F6F5C]">{index + 1}.</span>
                                                                        <span className="min-w-0 truncate">{word.value}</span>
                                                                    </li>
                                                                ))}
                                                            </ol>
                                                        )}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {selectionMode !== "random" && selectedListId && (
                                        <p className="mt-4 rounded-lg bg-[#F1F8F4] p-3 text-sm text-[#1F6F5C]">
                                            {availableWords.length} words loaded. The server will use the list's saved position order or shuffle it, depending on the selected mode.
                                        </p>
                                    )}

                                    <label className="mt-5 block max-w-xs">
                                        <span className="mb-2 block text-sm font-semibold text-[#1B1F23]">Number of questions (1–50)</span>
                                        <input
                                            type="number"
                                            min={1}
                                            max={Math.min(50, selectionMode === "random" ? 50 : (availableWords.length || 50))}
                                            value={wordCount}
                                            onChange={(e) => setWordCount(Number(e.target.value))}
                                            className="w-full rounded-xl border border-[#CFCABA] bg-white px-4 py-3 text-sm text-[#1B1F23] outline-none focus:border-[#1F6F5C]"
                                        />
                                    </label>

                                    <label className="mt-5 block max-w-xs">
                                        <span className="mb-2 block text-sm font-semibold text-[#1B1F23]">Time per question (seconds)</span>
                                        <input
                                            type="number"
                                            min={0}
                                            max={3600}
                                            step={1}
                                            value={questionTime}
                                            onChange={(e) => setQuestionTime(e.target.value === "" ? 0 : Number(e.target.value))}
                                            className="w-full rounded-xl border border-[#CFCABA] bg-white px-4 py-3 text-sm text-[#1B1F23] outline-none focus:border-[#1F6F5C]"
                                        />
                                        <span className="mt-1 block text-xs text-[#77736C]">Enter 0 for no time limit. Maximum: 3600 seconds.</span>
                                    </label>

                                    <button
                                        type="button"
                                        onClick={saveWordSettings}
                                        disabled={settingsSaving || (selectionMode !== "random" && (availableWords.length < 4 || wordCount > availableWords.length || !selectedListId))}
                                        className="mt-5 w-full rounded-xl border border-[#1F6F5C] bg-white px-5 py-3 text-sm font-bold text-[#1F6F5C] transition hover:bg-[#E3EFEA] disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        {settingsSaving ? "Saving settings..." : "Save quiz settings"}
                                    </button>
                                    <p className="mt-2 text-xs text-[#77736C]">
                                        Random mode uses the full dictionary. Word List modes use the selected list in order or shuffled order.
                                    </p>
                                </div>
                            ) : (
                                <div className="mt-8 rounded-2xl border border-[#E3DFD3] bg-[#FAF9F6] p-5">
                                    <h3 className="font-bold text-[#1B1F23]">Quiz settings</h3>
                                    <p className="mt-2 text-sm text-[#4A4F55]">
                                        Number of questions: {room.wordCount ?? 10}
                                    </p>
                                    <p className="mt-1 text-sm text-[#4A4F55]">
                                        Time per question: {(room.questionTime ?? 15) === 0 ? "No time limit" : `${room.questionTime ?? 15} seconds`}
                                    </p>
                                    <p className="mt-1 text-sm text-[#4A4F55]">
                                        Word source: {room.selectionMode === "random" ? "Entire dictionary (random)" : room.selectionMode === "word-list" ? "Selected list (ordered)" : "Selected list (shuffled)"}
                                    </p>
                                    <p className="mt-2 text-xs text-[#77736C]">
                                        The host controls the quiz word selection.
                                    </p>
                                </div>
                            )}

                            <div className="mt-8 border-t border-[#E3DFD3] pt-6">
                                <button
                                    onClick={toggleReady}
                                    className={`w-full rounded-xl px-5 py-4 text-sm font-bold transition ${myPlayer?.isReady
                                        ? "border border-[#E3DFD3] bg-white text-[#4A4F55] hover:bg-[#F6F4EE]"
                                        : "bg-[#1F6F5C] text-white shadow-sm hover:bg-[#195B4B]"
                                        }`}
                                >
                                    {myPlayer?.isReady
                                        ? "Cancel ready"
                                        : "✓ I'm ready"}
                                </button>

                                {isOwner && (
                                    <button
                                        onClick={startGame}
                                        disabled={!allReady || !wordSettingsSaved}
                                        className="mt-3 w-full rounded-xl bg-[#1B1F23] px-5 py-4 text-sm font-bold text-white transition hover:bg-[#30363B] disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                        Start game →
                                    </button>
                                )}

                                {(!allReady || !wordSettingsSaved) && (
                                    <p className="mt-4 text-center text-xs leading-5 text-[#8A8A8A]">
                                        {!allReady
                                            ? "At least 2 players must join and everyone must be ready before the host can start the game."
                                            : "Save quiz settings before starting the game."}
                                    </p>
                                )}
                            </div>
                        </div>
                    </section>
                )}

                {/* QUIZ */}
                {room && gameStarted && question && (
                    <section className="rounded-3xl border border-[#E3DFD3] bg-white p-5 shadow-sm md:p-8">
                        <div className="flex items-center justify-between gap-3">
                            <div>
                                <p className="text-xs font-bold uppercase tracking-wider text-[#8A8A8A]">
                                    Multiplayer quiz
                                </p>

                                <h2 className="mt-1 text-lg font-bold text-[#1B1F23]">
                                    Question {question.index + 1}
                                    <span className="font-normal text-[#A3A09A]">
                                        {" "}/ {question.totalQuestions}
                                    </span>
                                </h2>
                            </div>

                            <div className="rounded-xl bg-[#E3EFEA] px-4 py-2 text-right">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-[#6D9283]">
                                    Your score
                                </p>
                                <p className="text-xl font-bold text-[#1F6F5C]">
                                    {myPlayer?.score ?? 0}
                                </p>
                            </div>
                        </div>

                        <div className="mt-6">
                            <div className="mb-2 flex justify-between text-xs font-semibold text-[#8A8A8A]">
                                <span>Game progress</span>
                                <span>{Math.round(progressPercentage)}%</span>
                            </div>

                            <div className="h-2 overflow-hidden rounded-full bg-[#EEECE7]">
                                <div
                                    className="h-full rounded-full bg-[#1F6F5C] transition-all duration-300"
                                    style={{
                                        width: `${progressPercentage}%`,
                                    }}
                                />
                            </div>
                        </div>

                        {question.duration > 0 && <div className="mt-8 flex flex-col items-center">
                            <div
                                className={`flex h-24 w-24 items-center justify-center rounded-full border-[5px] transition-colors ${timeLeft <= 5
                                    ? "border-red-400 bg-red-50 text-red-600"
                                    : "border-[#1F6F5C] bg-[#F1F8F4] text-[#1F6F5C]"
                                    }`}
                            >
                                <span className="text-4xl font-bold tabular-nums">
                                    {timeLeft}
                                </span>
                            </div>

                            <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-[#8A8A8A]">
                                Seconds remaining
                            </p>

                            <div className="mt-4 h-2 w-full max-w-xs overflow-hidden rounded-full bg-[#EEECE7]">
                                <div
                                    className={`h-full rounded-full transition-all duration-200 ${timeLeft <= 5
                                        ? "bg-red-500"
                                        : "bg-[#1F6F5C]"
                                        }`}
                                    style={{
                                        width: `${timerPercentage}%`,
                                    }}
                                />
                            </div>
                        </div>}

                        <div className="mt-8 rounded-2xl bg-[#F6F4EE] px-5 py-8 text-center md:px-8">
                            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#8A8A8A]">
                                Choose the correct word
                            </p>

                            <h3 className="mt-4 text-2xl font-bold leading-relaxed text-[#1B1F23] md:text-3xl">
                                {question.question.prompt}
                            </h3>
                        </div>

                        <div className="mt-6 grid gap-3 sm:grid-cols-2">
                            {question.question.options.map((option, index) => {
                                const isSelected = selectedAnswer === option;

                                return (
                                    <button
                                        key={`${option}-${index}`}
                                        onClick={() => submitAnswer(option)}
                                        disabled={answered || (question.duration > 0 && timeLeft <= 0)}
                                        className={`flex min-h-16 items-center gap-4 rounded-2xl border-2 p-4 text-left text-sm font-semibold transition ${isSelected
                                            ? getOptionStyle(option)
                                            : getOptionStyle("")
                                            } ${answered || (question.duration > 0 && timeLeft <= 0)
                                                ? "cursor-not-allowed opacity-80"
                                                : "hover:-translate-y-0.5 hover:shadow-sm"
                                            }`}
                                    >
                                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F6F4EE] text-xs font-bold text-[#1F6F5C]">
                                            {String.fromCharCode(65 + index)}
                                        </span>

                                        <span className="flex-1">
                                            {option}
                                        </span>

                                        {isSelected && answerResult && (
                                            <span className="text-lg">
                                                {answerResult.correct ? "✓" : "×"}
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>

                        {answered && (
                            <div
                                className={`mt-5 rounded-2xl p-4 text-center ${answerResult?.correct
                                    ? "bg-[#E3EFEA] text-[#1F6F5C]"
                                    : timeUp || answerResult
                                        ? "bg-red-50 text-red-700"
                                        : "bg-[#F6F4EE] text-[#4A4F55]"
                                    }`}
                            >
                                <p className="font-bold">
                                    {answerResult ? (
                                        answerResult.correct
                                            ? "✓ Correct answer!"
                                            : "Incorrect answer!"
                                    ) : timeUp ? (
                                        "Time is up!"
                                    ) : (
                                        "Answer submitted. Waiting for other players..."
                                    )}
                                </p>
                            </div>
                        )}

                        <div className="mt-8 border-t border-[#E3DFD3] pt-6">
                            <div className="flex items-center justify-between">
                                <h3 className="font-bold text-[#1B1F23]">
                                    Live leaderboard
                                </h3>

                                <span className="text-xs font-medium text-[#8A8A8A]">
                                    {room.players.length} players
                                </span>
                            </div>

                            <div className="mt-4 space-y-3">
                                {sortedPlayers.map((player, index) => (
                                    <div
                                        key={player.id}
                                        className="flex items-center gap-3"
                                    >
                                        <span className="w-5 text-xs font-bold text-[#A3A09A]">
                                            {index + 1}.
                                        </span>

                                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E3EFEA] text-xs font-bold text-[#1F6F5C]">
                                            {getInitials(player.name)}
                                        </div>

                                        <span className="flex-1 text-sm font-semibold text-[#1B1F23]">
                                            {player.name}
                                            {player.id === socket.id && " (You)"}
                                        </span>

                                        <span className="text-sm font-bold text-[#1F6F5C]">
                                            {player.score} pts
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </section>
                )}

                {/* LEADERBOARD */}
                {room && leaderboard && (
                    <section className="rounded-3xl border border-[#E3DFD3] bg-white p-6 shadow-sm md:p-8">
                        <div className="text-center">
                            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F6F0DF] text-3xl">
                                🏆
                            </div>

                            <h2 className="mt-5 font-serif text-3xl font-bold text-[#1B1F23]">
                                Quiz completed!
                            </h2>

                            <p className="mt-2 text-sm text-[#8A8A8A]">
                                Here are the final results.
                            </p>

                            {leaderboard.length > 0 && (
                                <div className="mt-4">
                                    <p className="text-lg font-bold text-[#1F6F5C]">
                                        {leaderboard[0].name}
                                        {leaderboard.filter(
                                            (p) => p.score === leaderboard[0].score
                                        ).length > 1
                                            ? " — It's a tie!"
                                            : " — Champion!"}
                                    </p>

                                    <p className="mt-1 text-sm text-[#8A8A8A]">
                                        {leaderboard[0].score} points
                                    </p>
                                </div>
                            )}
                        </div>

                        {/* TOP 3 */}
                        <div className="mt-9 grid grid-cols-3 items-end gap-2 sm:gap-4">
                            {[1, 0, 2].map((index) => {
                                const player = leaderboard[index];

                                if (!player) {
                                    return (
                                        <div
                                            key={index}
                                            className="rounded-2xl bg-[#F6F4EE] p-3 text-center"
                                        >
                                            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#EEECE7] text-[#A3A09A]">
                                                ?
                                            </div>
                                            <p className="mt-2 text-xs text-[#8A8A8A]">
                                                No player
                                            </p>
                                        </div>
                                    );
                                }

                                const isFirst = index === 0;

                                return (
                                    <div
                                        key={player.id}
                                        className={`rounded-2xl border p-3 text-center ${isFirst
                                            ? "border-[#C5A75D] bg-[#FBF6E8] py-7"
                                            : "border-[#E3DFD3] bg-[#F6F4EE] py-4"
                                            }`}
                                    >
                                        <div className="mb-2 text-2xl">
                                            {isFirst
                                                ? "🥇"
                                                : index === 1
                                                    ? "🥈"
                                                    : "🥉"}
                                        </div>

                                        <div
                                            className={`mx-auto flex items-center justify-center rounded-full bg-[#1F6F5C] font-bold text-white ${isFirst
                                                ? "h-14 w-14 text-base"
                                                : "h-11 w-11 text-sm"
                                                }`}
                                        >
                                            {getInitials(player.name)}
                                        </div>

                                        <p className="mt-3 truncate text-xs font-bold text-[#1B1F23] sm:text-sm">
                                            {player.name}
                                        </p>

                                        <p className="mt-1 text-xs font-bold text-[#1F6F5C]">
                                            {player.score} pts
                                        </p>
                                    </div>
                                );
                            })}
                        </div>

                        {/* FULL RESULTS */}
                        <div className="mt-8">
                            <h3 className="mb-4 font-bold text-[#1B1F23]">
                                Final leaderboard
                            </h3>

                            <div className="space-y-3">
                                {leaderboard.map((player) => (
                                    <div
                                        key={player.id}
                                        className={`flex items-center gap-3 rounded-2xl border p-4 ${player.id === socket.id
                                            ? "border-[#B9D9CB] bg-[#F1F8F4]"
                                            : "border-[#E3DFD3] bg-[#FAF9F6]"
                                            }`}
                                    >
                                        <span className="w-8 text-center text-sm font-bold text-[#1F6F5C]">
                                            #{player.position}
                                        </span>

                                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E3EFEA] text-xs font-bold text-[#1F6F5C]">
                                            {getInitials(player.name)}
                                        </div>

                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-bold text-[#1B1F23]">
                                                {player.name}
                                                {player.id === socket.id && " (You)"}
                                            </p>

                                            {player.position === 1 && (
                                                <p className="mt-0.5 text-xs text-[#1F6F5C]">
                                                    Winner!
                                                </p>
                                            )}
                                        </div>

                                        <span className="text-sm font-bold text-[#1F6F5C]">
                                            {player.score} pts
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <button
                            onClick={backToRoom}
                            className="mt-7 w-full rounded-xl bg-[#1F6F5C] px-5 py-4 text-sm font-bold text-white transition hover:bg-[#195B4B]"
                        >
                            Back to lobby →
                        </button>

                        <p className="mt-3 text-center text-xs text-[#8A8A8A]">
                            Return to the room, get ready and play another round.
                        </p>
                    </section>
                )}

                {/* ERROR */}
                {error && (
                    <div className="mt-5 flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700">
                        <span className="text-lg">!</span>
                        <p>{error}</p>
                    </div>
                )}
            </div>
        </main>
    );
}
