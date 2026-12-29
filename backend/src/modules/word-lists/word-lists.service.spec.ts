
import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';
import { WordListsService } from './word-lists.service';
import { CreateWordListDto } from './dto/create-word-list.dto';
import { UpdateWordListDto } from './dto/update-word-list.dto';

describe('WordListsService', () => {
    let service: WordListsService;

    const mockPrisma = {
        word_lists: {
            create: jest.fn(),
            findMany: jest.fn(),
            findFirst: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
        },
        word_list_categories: {
            findFirst: jest.fn(),
            update: jest.fn(),
        },
        $transaction: jest.fn(),
    };

    const mockTx = {
        word_lists: {
            create: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
        },
        word_list_categories: {
            update: jest.fn(),
        },
    };

    const userId = 1;
    const categoryId = 10;
    const wordListId = 100;

    const createDto: CreateWordListDto = {
        title: 'Daily Words',
        description: 'Words to learn every day',
        category_id: categoryId,
        position: 1,
    };

    const existingWordList = {
        id: wordListId,
        title: 'Daily Words',
        description: 'Words to learn every day',
        category_id: categoryId,
        position: 1,
    };

    const updatedWordList = {
        ...existingWordList,
        title: 'Updated Words',
    };

    beforeEach(() => {
        jest.clearAllMocks();

        service = new WordListsService(
            mockPrisma as unknown as PrismaService,
        );

        mockPrisma.$transaction.mockImplementation(
            async (callback: (tx: typeof mockTx) => Promise<unknown>) =>
                callback(mockTx),
        );
    });

    // CREATE
    describe('create', () => {
        it('should create a word list and increment category list_count', async () => {
            mockPrisma.word_list_categories.findFirst.mockResolvedValue({
                id: categoryId,
            });

            mockTx.word_lists.create.mockResolvedValue(existingWordList);
            mockTx.word_list_categories.update.mockResolvedValue({});

            const result = await service.create(createDto, userId);

            expect(
                mockPrisma.word_list_categories.findFirst,
            ).toHaveBeenCalledWith({
                where: {
                    id: categoryId,
                    user_id: userId,
                },
                select: { id: true },
            });

            expect(mockTx.word_lists.create).toHaveBeenCalledWith({
                data: createDto,
            });

            expect(mockTx.word_list_categories.update).toHaveBeenCalledWith({
                where: { id: categoryId },
                data: { list_count: { increment: 1 } },
            });

            expect(result).toEqual(existingWordList);
        });

        it('should throw NotFoundException when category does not exist', async () => {
            mockPrisma.word_list_categories.findFirst.mockResolvedValue(null);

            await expect(
                service.create(createDto, userId),
            ).rejects.toThrow(
                new NotFoundException('Word list category not found'),
            );

            expect(mockPrisma.$transaction).not.toHaveBeenCalled();
        });

        it('should propagate category lookup errors', async () => {
            const error = new Error('Category lookup failed');

            mockPrisma.word_list_categories.findFirst.mockRejectedValue(error);

            await expect(
                service.create(createDto, userId),
            ).rejects.toThrow(error);
        });

        it('should propagate word list creation errors', async () => {
            mockPrisma.word_list_categories.findFirst.mockResolvedValue({
                id: categoryId,
            });

            const error = new Error('Word list creation failed');

            mockTx.word_lists.create.mockRejectedValue(error);

            await expect(
                service.create(createDto, userId),
            ).rejects.toThrow(error);

            expect(
                mockTx.word_list_categories.update,
            ).not.toHaveBeenCalled();
        });

        it('should propagate category counter update errors', async () => {
            mockPrisma.word_list_categories.findFirst.mockResolvedValue({
                id: categoryId,
            });

            mockTx.word_lists.create.mockResolvedValue(existingWordList);

            const error = new Error('Category counter update failed');

            mockTx.word_list_categories.update.mockRejectedValue(error);

            await expect(
                service.create(createDto, userId),
            ).rejects.toThrow(error);
        });
    });

    // FIND ALL
    describe('findAll', () => {
        it('should return all word lists belonging to the user', async () => {
            const wordLists = [existingWordList];

            mockPrisma.word_lists.findMany.mockResolvedValue(wordLists);

            const result = await service.findAll(userId);

            expect(mockPrisma.word_lists.findMany).toHaveBeenCalledWith({
                where: {
                    category: { user_id: userId },
                },
                include: {
                    category: true,
                    wordListItems: {
                        include: { word: true },
                    },
                },
                orderBy: { position: 'asc' },
            });

            expect(result).toEqual(wordLists);
        });

        it('should return an empty array when no word lists exist', async () => {
            mockPrisma.word_lists.findMany.mockResolvedValue([]);

            const result = await service.findAll(userId);

            expect(result).toEqual([]);
        });

        it('should propagate database errors', async () => {
            const error = new Error('Database error');

            mockPrisma.word_lists.findMany.mockRejectedValue(error);

            await expect(service.findAll(userId)).rejects.toThrow(error);
        });
    });

    // FIND ONE
    describe('findOne', () => {
        it('should return a word list when it exists', async () => {
            mockPrisma.word_lists.findFirst.mockResolvedValue(
                existingWordList,
            );

            const result = await service.findOne(wordListId, userId);

            expect(mockPrisma.word_lists.findFirst).toHaveBeenCalledWith({
                where: {
                    id: wordListId,
                    category: { user_id: userId },
                },
                include: {
                    category: true,
                    wordListItems: {
                        include: { word: true },
                    },
                },
            });

            expect(result).toEqual(existingWordList);
        });

        it('should throw NotFoundException when word list does not exist', async () => {
            mockPrisma.word_lists.findFirst.mockResolvedValue(null);

            await expect(
                service.findOne(wordListId, userId),
            ).rejects.toThrow(
                new NotFoundException('Word list not found'),
            );
        });

        it('should propagate database errors', async () => {
            const error = new Error('Database error');

            mockPrisma.word_lists.findFirst.mockRejectedValue(error);

            await expect(
                service.findOne(wordListId, userId),
            ).rejects.toThrow(error);
        });
    });

    // UPDATE
    describe('update', () => {
        it('should update a word list without changing its category', async () => {
            const updateDto: UpdateWordListDto = {
                title: 'Updated Words',
            };

            mockPrisma.word_lists.findFirst.mockResolvedValue(
                existingWordList,
            );

            mockTx.word_lists.update.mockResolvedValue(updatedWordList);

            const result = await service.update(
                wordListId,
                userId,
                updateDto,
            );

            expect(mockTx.word_lists.update).toHaveBeenCalledWith({
                where: { id: wordListId },
                data: updateDto,
            });

            expect(
                mockTx.word_list_categories.update,
            ).not.toHaveBeenCalled();

            expect(result).toEqual(updatedWordList);
        });

        it('should update a word list when category_id stays the same', async () => {
            const updateDto: UpdateWordListDto = {
                category_id: categoryId,
            };

            mockPrisma.word_lists.findFirst.mockResolvedValue(
                existingWordList,
            );

            mockPrisma.word_list_categories.findFirst.mockResolvedValue({
                id: categoryId,
            });

            mockTx.word_lists.update.mockResolvedValue(existingWordList);

            const result = await service.update(
                wordListId,
                userId,
                updateDto,
            );

            expect(
                mockPrisma.word_list_categories.findFirst,
            ).toHaveBeenCalledWith({
                where: {
                    id: categoryId,
                    user_id: userId,
                },
                select: { id: true },
            });

            expect(
                mockTx.word_list_categories.update,
            ).not.toHaveBeenCalled();

            expect(result).toEqual(existingWordList);
        });

        it('should move a word list to another category and update both counters', async () => {
            const newCategoryId = 20;

            const updateDto: UpdateWordListDto = {
                category_id: newCategoryId,
            };

            mockPrisma.word_lists.findFirst.mockResolvedValue(
                existingWordList,
            );

            mockPrisma.word_list_categories.findFirst.mockResolvedValue({
                id: newCategoryId,
            });

            mockTx.word_lists.update.mockResolvedValue({
                ...existingWordList,
                category_id: newCategoryId,
            });

            mockTx.word_list_categories.update.mockResolvedValue({});

            const result = await service.update(
                wordListId,
                userId,
                updateDto,
            );

            expect(mockTx.word_list_categories.update).toHaveBeenNthCalledWith(
                1,
                {
                    where: { id: categoryId },
                    data: { list_count: { decrement: 1 } },
                },
            );

            expect(mockTx.word_list_categories.update).toHaveBeenNthCalledWith(
                2,
                {
                    where: { id: newCategoryId },
                    data: { list_count: { increment: 1 } },
                },
            );

            expect(result.category_id).toBe(newCategoryId);
        });

        it('should throw NotFoundException when current word list does not exist', async () => {
            const updateDto: UpdateWordListDto = {
                title: 'Updated Words',
            };

            mockPrisma.word_lists.findFirst.mockResolvedValue(null);

            await expect(
                service.update(wordListId, userId, updateDto),
            ).rejects.toThrow(
                new NotFoundException('Word list not found'),
            );

            expect(mockPrisma.$transaction).not.toHaveBeenCalled();
        });

        it('should throw NotFoundException when new category does not exist', async () => {
            const updateDto: UpdateWordListDto = {
                category_id: 20,
            };

            mockPrisma.word_lists.findFirst.mockResolvedValue(
                existingWordList,
            );

            mockPrisma.word_list_categories.findFirst.mockResolvedValue(null);

            await expect(
                service.update(wordListId, userId, updateDto),
            ).rejects.toThrow(
                new NotFoundException('Word list category not found'),
            );

            expect(mockPrisma.$transaction).not.toHaveBeenCalled();
        });

        it('should propagate word list lookup errors', async () => {
            const updateDto: UpdateWordListDto = {
                title: 'Updated Words',
            };

            const error = new Error('Word list lookup failed');

            mockPrisma.word_lists.findFirst.mockRejectedValue(error);

            await expect(
                service.update(wordListId, userId, updateDto),
            ).rejects.toThrow(error);
        });

        it('should propagate category lookup errors', async () => {
            const updateDto: UpdateWordListDto = {
                category_id: 20,
            };

            const error = new Error('Category lookup failed');

            mockPrisma.word_lists.findFirst.mockResolvedValue(
                existingWordList,
            );

            mockPrisma.word_list_categories.findFirst.mockRejectedValue(
                error,
            );

            await expect(
                service.update(wordListId, userId, updateDto),
            ).rejects.toThrow(error);
        });

        it('should propagate word list update errors', async () => {
            const updateDto: UpdateWordListDto = {
                title: 'Updated Words',
            };

            const error = new Error('Word list update failed');

            mockPrisma.word_lists.findFirst.mockResolvedValue(
                existingWordList,
            );

            mockTx.word_lists.update.mockRejectedValue(error);

            await expect(
                service.update(wordListId, userId, updateDto),
            ).rejects.toThrow(error);
        });

        it('should propagate old category counter update errors', async () => {
            const updateDto: UpdateWordListDto = {
                category_id: 20,
            };

            const error = new Error('Old category counter update failed');

            mockPrisma.word_lists.findFirst.mockResolvedValue(
                existingWordList,
            );

            mockPrisma.word_list_categories.findFirst.mockResolvedValue({
                id: 20,
            });

            mockTx.word_lists.update.mockResolvedValue({
                ...existingWordList,
                category_id: 20,
            });

            mockTx.word_list_categories.update.mockRejectedValue(error);

            await expect(
                service.update(wordListId, userId, updateDto),
            ).rejects.toThrow(error);
        });

        it('should propagate new category counter update errors', async () => {
            const updateDto: UpdateWordListDto = {
                category_id: 20,
            };

            const error = new Error('New category counter update failed');

            mockPrisma.word_lists.findFirst.mockResolvedValue(
                existingWordList,
            );

            mockPrisma.word_list_categories.findFirst.mockResolvedValue({
                id: 20,
            });

            mockTx.word_lists.update.mockResolvedValue({
                ...existingWordList,
                category_id: 20,
            });

            mockTx.word_list_categories.update
                .mockResolvedValueOnce({})
                .mockRejectedValueOnce(error);

            await expect(
                service.update(wordListId, userId, updateDto),
            ).rejects.toThrow(error);
        });
    });

    // REMOVE
    describe('remove', () => {
        it('should delete a word list and decrement category list_count', async () => {
            mockPrisma.word_lists.findFirst.mockResolvedValue(
                existingWordList,
            );

            mockTx.word_lists.delete.mockResolvedValue(existingWordList);
            mockTx.word_list_categories.update.mockResolvedValue({});

            const result = await service.remove(wordListId, userId);

            expect(mockTx.word_lists.delete).toHaveBeenCalledWith({
                where: { id: wordListId },
            });

            expect(mockTx.word_list_categories.update).toHaveBeenCalledWith({
                where: { id: categoryId },
                data: { list_count: { decrement: 1 } },
            });

            expect(result).toEqual(existingWordList);
        });

        it('should throw NotFoundException when word list does not exist', async () => {
            mockPrisma.word_lists.findFirst.mockResolvedValue(null);

            await expect(
                service.remove(wordListId, userId),
            ).rejects.toThrow(
                new NotFoundException('Word list not found'),
            );

            expect(mockPrisma.$transaction).not.toHaveBeenCalled();
        });

        it('should propagate word list deletion errors', async () => {
            const error = new Error('Word list deletion failed');

            mockPrisma.word_lists.findFirst.mockResolvedValue(
                existingWordList,
            );

            mockTx.word_lists.delete.mockRejectedValue(error);

            await expect(
                service.remove(wordListId, userId),
            ).rejects.toThrow(error);

            expect(
                mockTx.word_list_categories.update,
            ).not.toHaveBeenCalled();
        });

        it('should propagate category counter update errors', async () => {
            const error = new Error('Category counter update failed');

            mockPrisma.word_lists.findFirst.mockResolvedValue(
                existingWordList,
            );

            mockTx.word_lists.delete.mockResolvedValue(existingWordList);
            mockTx.word_list_categories.update.mockRejectedValue(error);

            await expect(
                service.remove(wordListId, userId),
            ).rejects.toThrow(error);
        });

        it('should propagate word list lookup errors', async () => {
            const error = new Error('Word list lookup failed');

            mockPrisma.word_lists.findFirst.mockRejectedValue(error);

            await expect(
                service.remove(wordListId, userId),
            ).rejects.toThrow(error);

            expect(mockPrisma.$transaction).not.toHaveBeenCalled();
        });
    });
});
