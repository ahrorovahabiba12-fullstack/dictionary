
import {
    ConflictException,
    NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';
import { WordListItemsService } from './word-list-items.service';
import { CreateWordListItemDto } from './dto/create-word-list-item.dto';

describe('WordListItemsService', () => {
    let service: WordListItemsService;

    const mockPrisma = {
        word_lists: {
            findFirst: jest.fn(),
            update: jest.fn(),
        },
        words: {
            findUnique: jest.fn(),
        },
        word_list_items: {
            findUnique: jest.fn(),
            findMany: jest.fn(),
            findFirst: jest.fn(),
            create: jest.fn(),
            delete: jest.fn(),
        },
        word_list_categories: {
            update: jest.fn(),
        },
        $transaction: jest.fn(),
    };

    const mockTx = {
        word_list_items: {
            findUnique: jest.fn(),
            create: jest.fn(),
            delete: jest.fn(),
        },
        word_lists: {
            update: jest.fn(),
        },
        word_list_categories: {
            update: jest.fn(),
        },
    };

    const createDto: CreateWordListItemDto = {
        word_list_id: 1,
        word_id: 2,
    };

    const userId = 10;

    const mockWordList = {
        category_id: 5,
    };

    const mockWord = {
        id: 2,
    };

    const mockItem = {
        word_list_id: 1,
        word_id: 2,
        word_list: {
            id: 1,
            category_id: 5,
        },
        word: {
            id: 2,
        },
    };

    beforeEach(() => {
        jest.clearAllMocks();

        service = new WordListItemsService(
            mockPrisma as unknown as PrismaService,
        );

        mockPrisma.$transaction.mockImplementation(
            async (callback: (tx: typeof mockTx) => Promise<unknown>) =>
                callback(mockTx),
        );
    });

    describe('create', () => {
        it('should create a word list item and increment both word counts', async () => {
            mockPrisma.word_lists.findFirst.mockResolvedValue(mockWordList);
            mockPrisma.words.findUnique.mockResolvedValue(mockWord);
            mockTx.word_list_items.findUnique.mockResolvedValue(null);
            mockTx.word_list_items.create.mockResolvedValue(mockItem);
            mockTx.word_lists.update.mockResolvedValue({});
            mockTx.word_list_categories.update.mockResolvedValue({});

            const result = await service.create(createDto, userId);

            expect(result).toEqual(mockItem);

            expect(mockPrisma.word_lists.findFirst).toHaveBeenCalledWith({
                where: {
                    id: createDto.word_list_id,
                    category: { user_id: userId },
                },
                select: { category_id: true },
            });

            expect(mockPrisma.words.findUnique).toHaveBeenCalledWith({
                where: { id: createDto.word_id },
                select: { id: true },
            });

            expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);

            expect(mockTx.word_list_items.findUnique).toHaveBeenCalledWith({
                where: {
                    word_list_id_word_id: {
                        word_list_id: createDto.word_list_id,
                        word_id: createDto.word_id,
                    },
                },
            });

            expect(mockTx.word_list_items.create).toHaveBeenCalledWith({
                data: createDto,
            });

            expect(mockTx.word_lists.update).toHaveBeenCalledWith({
                where: { id: createDto.word_list_id },
                data: { word_count: { increment: 1 } },
            });

            expect(mockTx.word_list_categories.update).toHaveBeenCalledWith({
                where: { id: mockWordList.category_id },
                data: { word_count: { increment: 1 } },
            });
        });

        it('should throw NotFoundException if word list does not exist for the user', async () => {
            mockPrisma.word_lists.findFirst.mockResolvedValue(null);

            await expect(
                service.create(createDto, userId),
            ).rejects.toThrow(
                new NotFoundException('Word list not found'),
            );

            expect(mockPrisma.words.findUnique).not.toHaveBeenCalled();
            expect(mockPrisma.$transaction).not.toHaveBeenCalled();
        });

        it('should throw NotFoundException if word does not exist', async () => {
            mockPrisma.word_lists.findFirst.mockResolvedValue(mockWordList);
            mockPrisma.words.findUnique.mockResolvedValue(null);

            await expect(
                service.create(createDto, userId),
            ).rejects.toThrow(
                new NotFoundException('Word not found'),
            );

            expect(mockPrisma.$transaction).not.toHaveBeenCalled();
        });

        it('should throw ConflictException if word already exists in the list', async () => {
            mockPrisma.word_lists.findFirst.mockResolvedValue(mockWordList);
            mockPrisma.words.findUnique.mockResolvedValue(mockWord);
            mockTx.word_list_items.findUnique.mockResolvedValue(mockItem);

            await expect(
                service.create(createDto, userId),
            ).rejects.toThrow(
                new ConflictException('This word already exists in this list'),
            );

            expect(mockTx.word_list_items.create).not.toHaveBeenCalled();
            expect(mockTx.word_lists.update).not.toHaveBeenCalled();
            expect(mockTx.word_list_categories.update).not.toHaveBeenCalled();
        });

        it('should throw an error if transaction cannot create the item', async () => {
            const error = new Error('Create failed');

            mockPrisma.word_lists.findFirst.mockResolvedValue(mockWordList);
            mockPrisma.words.findUnique.mockResolvedValue(mockWord);
            mockTx.word_list_items.findUnique.mockResolvedValue(null);
            mockTx.word_list_items.create.mockRejectedValue(error);

            await expect(
                service.create(createDto, userId),
            ).rejects.toThrow(error);

            expect(mockTx.word_lists.update).not.toHaveBeenCalled();
            expect(mockTx.word_list_categories.update).not.toHaveBeenCalled();
        });

        it('should throw an error if word list count update fails', async () => {
            const error = new Error('Word list update failed');

            mockPrisma.word_lists.findFirst.mockResolvedValue(mockWordList);
            mockPrisma.words.findUnique.mockResolvedValue(mockWord);
            mockTx.word_list_items.findUnique.mockResolvedValue(null);
            mockTx.word_list_items.create.mockResolvedValue(mockItem);
            mockTx.word_lists.update.mockRejectedValue(error);

            await expect(
                service.create(createDto, userId),
            ).rejects.toThrow(error);

            expect(mockTx.word_list_categories.update).not.toHaveBeenCalled();
        });

        it('should throw an error if category count update fails', async () => {
            const error = new Error('Category update failed');

            mockPrisma.word_lists.findFirst.mockResolvedValue(mockWordList);
            mockPrisma.words.findUnique.mockResolvedValue(mockWord);
            mockTx.word_list_items.findUnique.mockResolvedValue(null);
            mockTx.word_list_items.create.mockResolvedValue(mockItem);
            mockTx.word_lists.update.mockResolvedValue({});
            mockTx.word_list_categories.update.mockRejectedValue(error);

            await expect(
                service.create(createDto, userId),
            ).rejects.toThrow(error);
        });
    });

    describe('findAll', () => {
        it('should return all word list items belonging to the user', async () => {
            const items = [mockItem];

            mockPrisma.word_list_items.findMany.mockResolvedValue(items);

            const result = await service.findAll(userId);

            expect(result).toEqual(items);

            expect(mockPrisma.word_list_items.findMany).toHaveBeenCalledWith({
                where: {
                    word_list: {
                        category: { user_id: userId },
                    },
                },
                include: {
                    word_list: true,
                    word: true,
                },
            });
        });

        it('should return an empty array if no items exist', async () => {
            mockPrisma.word_list_items.findMany.mockResolvedValue([]);

            const result = await service.findAll(userId);

            expect(result).toEqual([]);
        });

        it('should throw an error if findMany fails', async () => {
            const error = new Error('Database error');

            mockPrisma.word_list_items.findMany.mockRejectedValue(error);

            await expect(service.findAll(userId)).rejects.toThrow(error);
        });
    });

    describe('findOne', () => {
        it('should return a word list item if it exists', async () => {
            mockPrisma.word_list_items.findFirst.mockResolvedValue(mockItem);

            const result = await service.findOne(
                createDto.word_list_id,
                createDto.word_id,
                userId,
            );

            expect(result).toEqual(mockItem);

            expect(mockPrisma.word_list_items.findFirst).toHaveBeenCalledWith({
                where: {
                    word_list_id: createDto.word_list_id,
                    word_id: createDto.word_id,
                    word_list: {
                        category: { user_id: userId },
                    },
                },
                include: {
                    word_list: true,
                    word: true,
                },
            });
        });

        it('should throw NotFoundException if item does not exist', async () => {
            mockPrisma.word_list_items.findFirst.mockResolvedValue(null);

            await expect(
                service.findOne(
                    createDto.word_list_id,
                    createDto.word_id,
                    userId,
                ),
            ).rejects.toThrow(
                new NotFoundException('Word list item not found'),
            );
        });

        it('should throw an error if findFirst fails', async () => {
            const error = new Error('Database error');

            mockPrisma.word_list_items.findFirst.mockRejectedValue(error);

            await expect(
                service.findOne(
                    createDto.word_list_id,
                    createDto.word_id,
                    userId,
                ),
            ).rejects.toThrow(error);
        });
    });

    describe('remove', () => {
        it('should delete the item and decrement both word counts', async () => {
            mockPrisma.word_list_items.findFirst.mockResolvedValue(mockItem);
            mockTx.word_list_items.delete.mockResolvedValue(mockItem);
            mockTx.word_lists.update.mockResolvedValue({});
            mockTx.word_list_categories.update.mockResolvedValue({});

            const result = await service.remove(
                createDto.word_list_id,
                createDto.word_id,
                userId,
            );

            expect(result).toEqual(mockItem);

            expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);

            expect(mockTx.word_list_items.delete).toHaveBeenCalledWith({
                where: {
                    word_list_id_word_id: {
                        word_list_id: createDto.word_list_id,
                        word_id: createDto.word_id,
                    },
                },
            });

            expect(mockTx.word_lists.update).toHaveBeenCalledWith({
                where: { id: createDto.word_list_id },
                data: { word_count: { decrement: 1 } },
            });

            expect(mockTx.word_list_categories.update).toHaveBeenCalledWith({
                where: { id: mockItem.word_list.category_id },
                data: { word_count: { decrement: 1 } },
            });
        });

        it('should throw NotFoundException if item does not exist', async () => {
            mockPrisma.word_list_items.findFirst.mockResolvedValue(null);

            await expect(
                service.remove(
                    createDto.word_list_id,
                    createDto.word_id,
                    userId,
                ),
            ).rejects.toThrow(
                new NotFoundException('Word list item not found'),
            );

            expect(mockPrisma.$transaction).not.toHaveBeenCalled();
        });

        it('should throw an error if item deletion fails', async () => {
            const error = new Error('Delete failed');

            mockPrisma.word_list_items.findFirst.mockResolvedValue(mockItem);
            mockTx.word_list_items.delete.mockRejectedValue(error);

            await expect(
                service.remove(
                    createDto.word_list_id,
                    createDto.word_id,
                    userId,
                ),
            ).rejects.toThrow(error);

            expect(mockTx.word_lists.update).not.toHaveBeenCalled();
            expect(mockTx.word_list_categories.update).not.toHaveBeenCalled();
        });

        it('should throw an error if word list count update fails', async () => {
            const error = new Error('Word list update failed');

            mockPrisma.word_list_items.findFirst.mockResolvedValue(mockItem);
            mockTx.word_list_items.delete.mockResolvedValue(mockItem);
            mockTx.word_lists.update.mockRejectedValue(error);

            await expect(
                service.remove(
                    createDto.word_list_id,
                    createDto.word_id,
                    userId,
                ),
            ).rejects.toThrow(error);

            expect(mockTx.word_list_categories.update).not.toHaveBeenCalled();
        });

        it('should throw an error if category count update fails', async () => {
            const error = new Error('Category update failed');

            mockPrisma.word_list_items.findFirst.mockResolvedValue(mockItem);
            mockTx.word_list_items.delete.mockResolvedValue(mockItem);
            mockTx.word_lists.update.mockResolvedValue({});
            mockTx.word_list_categories.update.mockRejectedValue(error);

            await expect(
                service.remove(
                    createDto.word_list_id,
                    createDto.word_id,
                    userId,
                ),
            ).rejects.toThrow(error);
        });
    });
});
