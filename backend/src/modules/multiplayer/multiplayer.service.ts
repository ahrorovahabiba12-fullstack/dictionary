
import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';

export interface QuizQuestion {
  id: number;
  prompt: string;
  answer: string;
  options: string[];
}

export interface GenerateQuestionsOptions {
  categoryIds?: number[];
  wordIds?: number[];
  wordCount?: number;
  selectionMode?: 'random' | 'word-list' | 'randomized-word-list';
  wordListId?: number;
}

@Injectable()
export class MultiplayerService {
  constructor(private readonly prisma: PrismaService) { }

  async generateQuestions(
    options: GenerateQuestionsOptions = {},
  ): Promise<QuizQuestion[]> {
    const categoryIds = this.normalizeIds(options.categoryIds);
    const wordIds = this.normalizeIds(options.wordIds);
    const wordCount = options.wordCount ?? 10;
    const selectionMode = options.selectionMode ?? 'random';

    if (!Number.isInteger(wordCount) || wordCount < 1 || wordCount > 50) {
      throw new BadRequestException('wordCount must be between 1 and 50');
    }

    if (!['random', 'word-list', 'randomized-word-list'].includes(selectionMode)) {
      throw new BadRequestException('Invalid word selection mode');
    }

    const wordSelect = {
      id: true,
      value: true,
      meanings: {
        orderBy: { position: 'asc' as const },
        select: { value: true },
      },
    };

    let words: Array<{ id: number; value: string; meanings: { value: string }[] }>;

    if (selectionMode === 'word-list' || selectionMode === 'randomized-word-list') {
      if (!Number.isInteger(options.wordListId) || !options.wordListId) {
        throw new BadRequestException('Choose a word list');
      }

      const listItems = await this.prisma.word_list_items.findMany({
        where: { word_list_id: options.wordListId },
        orderBy: [{ position: 'asc' }, { word_id: 'asc' }],
        select: {
          word: { select: wordSelect },
        },
      });
      words = listItems
        .map((item) => item.word)
        .filter((word) => word.meanings.length > 0);

      if (selectionMode === 'randomized-word-list') {
        words = this.shuffle(words);
      }
    } else {
      const where: any = { meanings: { some: {} } };
      if (wordIds.length > 0) where.id = { in: wordIds };
      if (categoryIds.length > 0) {
        where.wordListItems = {
          some: { word_list: { category_id: { in: categoryIds } } },
        };
      }
      words = await this.prisma.words.findMany({
        where,
        select: wordSelect,
      });
      words = this.shuffle(words);
    }

    if (words.length < wordCount) {
      throw new BadRequestException(
        `Selected source contains only ${words.length} usable words; ${wordCount} required`,
      );
    }
    if (words.length < 4) {
      throw new BadRequestException('At least 4 usable words are required to create answer options');
    }

    const selected = words.slice(0, wordCount);
    return selected.map((word) => {
      const answer = word.value;
      const wrongAnswers = this.shuffle(
        words.filter((item) => item.id !== word.id),
      ).slice(0, 3).map((item) => item.value);
      return {
        id: word.id,
        prompt: word.meanings[0]?.value ?? 'Meaning not available',
        answer,
        options: this.shuffle([answer, ...wrongAnswers]),
      };
    });
  }

  private normalizeIds(ids?: number[]): number[] {
    if (!Array.isArray(ids)) return [];

    return [
      ...new Set(
        ids.filter((id) => Number.isInteger(id) && id > 0),
      ),
    ];
  }

  private shuffle<T>(items: T[]): T[] {
    const result = [...items];

    for (let i = result.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));

      [result[i], result[j]] = [
        result[j],
        result[i],
      ];
    }

    return result;
  }
}
