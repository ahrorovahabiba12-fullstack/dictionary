
import { NotFoundException } from '@nestjs/common';
import { WordsService } from './words.service';
import { PrismaService } from '../../config/database/prisma.service';

describe('WordsService', () => {
  let service: WordsService;

  let prisma: {
    words: {
      create: jest.Mock;
      findMany: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
      findFirst: jest.Mock;
      aggregate: jest.Mock;
    };
  };

  beforeEach(() => {
    prisma = {
      words: {
        create: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        findFirst: jest.fn(),
        aggregate: jest.fn(),
      },
    };

    service = new WordsService(prisma as unknown as PrismaService);
  });

  describe('create', () => {
    it('normalizes the word before saving it', async () => {
      const created = {
        id: 12,
        value: '  Beautiful  ',
        normalized_value: 'beautiful',
      };

      prisma.words.create.mockResolvedValue(created);

      const result = await service.create({
        dictionary_id: 1,
        part_of_speech_id: 2,
        value: '  Beautiful  ',
      } as any);

      expect(prisma.words.create).toHaveBeenCalledWith({
        data: {
          dictionary_id: 1,
          part_of_speech_id: 2,
          value: '  Beautiful  ',
          normalized_value: 'beautiful',
        },
      });

      expect(result).toEqual({
        statusCode: 201,
        data: created,
      });
    });
  });

  describe('search', () => {
    it('applies query, CEFR, part of speech, dictionary and pagination filters', async () => {
      prisma.words.findMany.mockResolvedValue([]);

      await service.search({
        q: '  APP ',
        level: 'b1',
        pos: 'Noun',
        dictionary: 3,
        page: 2,
        sort: 'alphabetical',
      } as any);

      const args = prisma.words.findMany.mock.calls[0][0];

      expect(args.where).toMatchObject({
        dictionary_id: 3,
        meanings: {
          some: {
            cefr_level: 'b1',
          },
        },
        part_of_speech: {
          title: {
            equals: 'Noun',
            mode: 'insensitive',
          },
        },
        OR: [
          {
            normalized_value: {
              startsWith: 'app',
            },
          },
        ],
      });

      expect(args.skip).toBe(20);
      expect(args.take).toBe(20);

      expect(args.orderBy).toEqual([
        { normalized_value: 'asc' },
        { id: 'asc' },
      ]);
    });

    it('searches translations when reverse search is enabled', async () => {
      prisma.words.findMany.mockResolvedValue([]);

      await service.search({
        q: 'olma',
        reverse: '1',
      } as any);

      const where = prisma.words.findMany.mock.calls[0][0].where;

      expect(where.OR).toEqual([
        {
          translations: {
            some: {
              OR: [
                {
                  normalized_value: {
                    startsWith: 'olma',
                  },
                },
              ],
            },
          },
        },
        {
          meanings: {
            some: {
              translations: {
                some: {
                  OR: [
                    {
                      normalized_value: {
                        startsWith: 'olma',
                      },
                    },
                  ],
                },
              },
            },
          },
        },
      ]);
    });

    it('uses descending id order for newest sorting', async () => {
      prisma.words.findMany.mockResolvedValue([]);

      await service.search({
        sort: 'newest',
      } as any);

      expect(
        prisma.words.findMany.mock.calls[0][0].orderBy,
      ).toEqual([{ id: 'desc' }]);
    });

    it('returns all words when query is empty', async () => {
      prisma.words.findMany.mockResolvedValue([]);

      await service.search({} as any);

      const args = prisma.words.findMany.mock.calls[0][0];

      expect(args.where).toEqual({});
      expect(args.skip).toBe(0);
      expect(args.take).toBe(20);
    });

    it('generates apostrophe variants for search', async () => {
      prisma.words.findMany.mockResolvedValue([]);

      await service.search({
        q: "o'quv",
      } as any);

      const where = prisma.words.findMany.mock.calls[0][0].where;

      expect(where.OR).toHaveLength(7);

      expect(where.OR).toEqual(
        expect.arrayContaining([
          { normalized_value: { startsWith: "o'quv" } },
          { normalized_value: { startsWith: 'o‘quv' } },
          { normalized_value: { startsWith: 'o’quv' } },
          { normalized_value: { startsWith: 'oʻquv' } },
          { normalized_value: { startsWith: 'oʼquv' } },
          { normalized_value: { startsWith: 'o`quv' } },
          { normalized_value: { startsWith: 'o´quv' } },
        ]),
      );
    });
  });

  describe('random', () => {
    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('returns up to 10 unique words', async () => {
      prisma.words.aggregate.mockResolvedValue({
        _max: { id: 100 },
      });

      let index = 0;

      prisma.words.findFirst.mockImplementation(() => {
        index++;

        if (index <= 12) {
          return Promise.resolve({
            id: index,
            value: `word-${index}`,
          });
        }

        return Promise.resolve(null);
      });

      jest.spyOn(Math, 'random').mockReturnValue(0.5);

      const result = await service.random();

      expect(prisma.words.aggregate).toHaveBeenCalledWith({
        _max: { id: true },
      });

      expect(prisma.words.findFirst).toHaveBeenCalledTimes(30);
      expect(result.data).toHaveLength(10);

      expect(
        new Set(result.data.map((word: any) => word.id)).size,
      ).toBe(10);
    });

    it('returns an empty array when no words are found', async () => {
      prisma.words.aggregate.mockResolvedValue({
        _max: { id: null },
      });

      prisma.words.findFirst.mockResolvedValue(null);

      const result = await service.random();

      expect(result).toEqual({
        statusCode: 200,
        data: [],
      });
    });
  });

  describe('findAll', () => {
    it('returns all words', async () => {
      const words = [
        { id: 1, value: 'apple' },
        { id: 2, value: 'book' },
      ];

      prisma.words.findMany.mockResolvedValue(words);

      const result = await service.findAll();

      expect(prisma.words.findMany).toHaveBeenCalledWith();

      expect(result).toEqual({
        statusCode: 200,
        data: words,
      });
    });
  });

  describe('findOne', () => {
    it('returns the word when it exists', async () => {
      const word = {
        id: 7,
        value: 'book',
        meanings: [],
      };

      prisma.words.findUnique.mockResolvedValue(word);

      await expect(service.findOne(7)).resolves.toEqual({
        statusCode: 200,
        data: word,
      });

      expect(prisma.words.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 7 },
        }),
      );
    });

    it('throws NotFoundException when the word does not exist', async () => {
      prisma.words.findUnique.mockResolvedValue(null);

      await expect(
        service.findOne(404),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('update', () => {
    it('normalizes normalized_value when value changes', async () => {
      prisma.words.findUnique.mockResolvedValue({
        id: 4,
        value: 'Old',
      });

      prisma.words.update.mockResolvedValue({
        id: 4,
        value: ' New Word ',
        normalized_value: 'new word',
      });

      await service.update(
        4,
        { value: ' New Word ' } as any,
      );

      expect(prisma.words.update).toHaveBeenCalledWith({
        where: { id: 4 },
        data: {
          value: ' New Word ',
          normalized_value: 'new word',
        },
      });
    });

    it('does not overwrite normalized_value when value is omitted', async () => {
      prisma.words.findUnique.mockResolvedValue({
        id: 4,
        value: 'Old',
      });

      prisma.words.update.mockResolvedValue({
        id: 4,
      });

      await service.update(4, {} as any);

      expect(prisma.words.update).toHaveBeenCalledWith({
        where: { id: 4 },
        data: {},
      });
    });
  });

  describe('remove', () => {
    it('checks existence before deleting', async () => {
      prisma.words.findUnique.mockResolvedValue({
        id: 5,
        value: 'test',
      });

      prisma.words.delete.mockResolvedValue({
        id: 5,
        value: 'test',
      });

      const result = await service.remove(5);

      expect(prisma.words.delete).toHaveBeenCalledWith({
        where: { id: 5 },
      });

      expect(result).toEqual({
        statusCode: 200,
        data: {
          id: 5,
          value: 'test',
        },
      });
    });

    it('does not delete a missing word', async () => {
      prisma.words.findUnique.mockResolvedValue(null);

      await expect(
        service.remove(99),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(prisma.words.delete).not.toHaveBeenCalled();
    });
  });
});
