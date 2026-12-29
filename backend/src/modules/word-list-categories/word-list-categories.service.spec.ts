
import { NotFoundException } from '@nestjs/common';
import { WordListCategoriesService } from './word-list-categories.service';
import { PrismaService } from '../../config/database/prisma.service';
import { CreateWordListCategoryDto } from './dto/create-word-list-category.dto';
import { UpdateWordListCategoryDto } from './dto/update-word-list-category.dto';

describe('WordListCategoriesService', () => {
    let service: WordListCategoriesService;

    const mockPrisma = {
        word_list_categories: {
            create: jest.fn(),
            findMany: jest.fn(),
            findFirst: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
        },
    };

    const userId = 10;
    const categoryId = 1;

    const existingCategory = {
        id: categoryId,
        user_id: userId,
        dictionary_id: 1,
        parent_id: null,
        title: 'English Vocabulary',
        description: 'My English words',
        position: 1,
    };

    beforeEach(() => {
        jest.clearAllMocks();

        service = new WordListCategoriesService(
            mockPrisma as unknown as PrismaService,
        );
    });

    describe('create', () => {
        const createDto: CreateWordListCategoryDto & { user_id: number } = {
            user_id: userId,
            dictionary_id: 1,
            parent_id: null,
            title: 'English Vocabulary',
            description: 'My English words',
            position: 1,
        };

        it('should create a category successfully', async () => {
            const category = { id: categoryId, ...createDto };

            mockPrisma.word_list_categories.create.mockResolvedValue(category);

            await expect(service.create(createDto)).resolves.toEqual(category);

            expect(mockPrisma.word_list_categories.create).toHaveBeenCalledWith({
                data: createDto,
            });
        });

        it('should propagate Prisma error', async () => {
            const error = new Error('Create failed');

            mockPrisma.word_list_categories.create.mockRejectedValue(error);

            await expect(service.create(createDto)).rejects.toBe(error);
        });
    });

    describe('findAll', () => {
        it('should return all categories belonging to the user', async () => {
            const categories = [existingCategory];

            mockPrisma.word_list_categories.findMany.mockResolvedValue(categories);

            await expect(service.findAll(userId)).resolves.toEqual(categories);

            expect(mockPrisma.word_list_categories.findMany).toHaveBeenCalledWith({
                where: { user_id: userId },
                include: {
                    user: {
                        select: {
                            id: true,
                            username: true,
                            first_name: true,
                            last_name: true,
                            profile_image: true,
                        },
                    },
                    dictionary: true,
                    parent: true,
                    children: true,
                    wordLists: true,
                },
                orderBy: { position: 'asc' },
            });
        });

        it('should return an empty array when no categories exist', async () => {
            mockPrisma.word_list_categories.findMany.mockResolvedValue([]);

            await expect(service.findAll(userId)).resolves.toEqual([]);
        });

        it('should propagate Prisma error', async () => {
            const error = new Error('Find all failed');

            mockPrisma.word_list_categories.findMany.mockRejectedValue(error);

            await expect(service.findAll(userId)).rejects.toBe(error);
        });
    });

    describe('findOne', () => {
        it('should return a category by id and user id', async () => {
            mockPrisma.word_list_categories.findFirst.mockResolvedValue(
                existingCategory,
            );

            await expect(
                service.findOne(categoryId, userId),
            ).resolves.toEqual(existingCategory);

            expect(mockPrisma.word_list_categories.findFirst).toHaveBeenCalledWith({
                where: {
                    id: categoryId,
                    user_id: userId,
                },
                include: {
                    user: {
                        select: {
                            id: true,
                            username: true,
                            first_name: true,
                            last_name: true,
                            profile_image: true,
                        },
                    },
                    dictionary: true,
                    parent: true,
                    children: true,
                    wordLists: true,
                },
            });
        });

        it('should throw NotFoundException when category does not exist', async () => {
            mockPrisma.word_list_categories.findFirst.mockResolvedValue(null);

            await expect(
                service.findOne(categoryId, userId),
            ).rejects.toThrow(
                new NotFoundException('Word list category not found'),
            );
        });

        it('should propagate Prisma error', async () => {
            const error = new Error('Find one failed');

            mockPrisma.word_list_categories.findFirst.mockRejectedValue(error);

            await expect(
                service.findOne(categoryId, userId),
            ).rejects.toBe(error);
        });
    });

    describe('update', () => {
        const updateDto: UpdateWordListCategoryDto = {
            title: 'Updated Vocabulary',
            description: 'Updated description',
            position: 2,
        };

        beforeEach(() => {
            mockPrisma.word_list_categories.findFirst.mockResolvedValue(
                existingCategory,
            );
        });

        it('should update a category successfully', async () => {
            const updatedCategory = {
                ...existingCategory,
                ...updateDto,
            };

            mockPrisma.word_list_categories.update.mockResolvedValue(
                updatedCategory,
            );

            await expect(
                service.update(categoryId, userId, updateDto),
            ).resolves.toEqual(updatedCategory);

            expect(mockPrisma.word_list_categories.update).toHaveBeenCalledWith({
                where: { id: categoryId },
                data: updateDto,
            });
        });

        it('should update parent category when parent exists', async () => {
            const dto: UpdateWordListCategoryDto = {
                parent_id: 2,
            };

            const parentCategory = { id: 2 };

            mockPrisma.word_list_categories.findFirst
                .mockResolvedValueOnce(existingCategory)
                .mockResolvedValueOnce(parentCategory);

            mockPrisma.word_list_categories.update.mockResolvedValue({
                ...existingCategory,
                parent_id: 2,
            });

            await expect(
                service.update(categoryId, userId, dto),
            ).resolves.toEqual({
                ...existingCategory,
                parent_id: 2,
            });

            expect(mockPrisma.word_list_categories.findFirst).toHaveBeenNthCalledWith(
                2,
                {
                    where: {
                        id: 2,
                        user_id: userId,
                    },
                    select: { id: true },
                },
            );

            expect(mockPrisma.word_list_categories.update).toHaveBeenCalledWith({
                where: { id: categoryId },
                data: dto,
            });
        });

        it('should allow parent_id to be null', async () => {
            const dto: UpdateWordListCategoryDto = {
                parent_id: null,
            };

            mockPrisma.word_list_categories.update.mockResolvedValue({
                ...existingCategory,
                parent_id: null,
            });

            await expect(
                service.update(categoryId, userId, dto),
            ).resolves.toEqual({
                ...existingCategory,
                parent_id: null,
            });

            expect(mockPrisma.word_list_categories.findFirst).toHaveBeenCalledTimes(1);

            expect(mockPrisma.word_list_categories.update).toHaveBeenCalledWith({
                where: { id: categoryId },
                data: dto,
            });
        });

        it('should throw NotFoundException when parent category does not exist', async () => {
            const dto: UpdateWordListCategoryDto = {
                parent_id: 99,
            };

            mockPrisma.word_list_categories.findFirst
                .mockResolvedValueOnce(existingCategory)
                .mockResolvedValueOnce(null);

            await expect(
                service.update(categoryId, userId, dto),
            ).rejects.toThrow(
                new NotFoundException('Parent category not found'),
            );

            expect(mockPrisma.word_list_categories.update).not.toHaveBeenCalled();
        });

        it('should not update when current category does not exist', async () => {
            mockPrisma.word_list_categories.findFirst.mockResolvedValue(null);

            await expect(
                service.update(categoryId, userId, updateDto),
            ).rejects.toThrow(
                new NotFoundException('Word list category not found'),
            );

            expect(mockPrisma.word_list_categories.update).not.toHaveBeenCalled();
        });

        it('should exclude user_id from update data', async () => {
            const dto: UpdateWordListCategoryDto = {
                title: 'New title',
                user_id: 20,
            };

            mockPrisma.word_list_categories.update.mockResolvedValue({
                ...existingCategory,
                title: 'New title',
            });

            await service.update(categoryId, userId, dto);

            expect(mockPrisma.word_list_categories.update).toHaveBeenCalledWith({
                where: { id: categoryId },
                data: {
                    title: 'New title',
                },
            });
        });

        it('should propagate error when current category lookup fails', async () => {
            const error = new Error('Find one failed');

            mockPrisma.word_list_categories.findFirst.mockRejectedValue(error);

            await expect(
                service.update(categoryId, userId, updateDto),
            ).rejects.toBe(error);

            expect(mockPrisma.word_list_categories.update).not.toHaveBeenCalled();
        });

        it('should propagate error when parent lookup fails', async () => {
            const error = new Error('Parent lookup failed');

            mockPrisma.word_list_categories.findFirst
                .mockResolvedValueOnce(existingCategory)
                .mockRejectedValueOnce(error);

            await expect(
                service.update(categoryId, userId, { parent_id: 2 }),
            ).rejects.toBe(error);

            expect(mockPrisma.word_list_categories.update).not.toHaveBeenCalled();
        });

        it('should propagate error when update fails', async () => {
            const error = new Error('Update failed');

            mockPrisma.word_list_categories.update.mockRejectedValue(error);

            await expect(
                service.update(categoryId, userId, updateDto),
            ).rejects.toBe(error);
        });
    });

    describe('remove', () => {
        it('should remove a category successfully', async () => {
            mockPrisma.word_list_categories.findFirst.mockResolvedValue(
                existingCategory,
            );

            mockPrisma.word_list_categories.delete.mockResolvedValue(
                existingCategory,
            );

            await expect(
                service.remove(categoryId, userId),
            ).resolves.toEqual(existingCategory);

            expect(mockPrisma.word_list_categories.delete).toHaveBeenCalledWith({
                where: { id: categoryId },
            });
        });

        it('should throw NotFoundException when category does not exist', async () => {
            mockPrisma.word_list_categories.findFirst.mockResolvedValue(null);

            await expect(
                service.remove(categoryId, userId),
            ).rejects.toThrow(
                new NotFoundException('Word list category not found'),
            );

            expect(mockPrisma.word_list_categories.delete).not.toHaveBeenCalled();
        });

        it('should propagate error when category lookup fails', async () => {
            const error = new Error('Find one failed');

            mockPrisma.word_list_categories.findFirst.mockRejectedValue(error);

            await expect(
                service.remove(categoryId, userId),
            ).rejects.toBe(error);

            expect(mockPrisma.word_list_categories.delete).not.toHaveBeenCalled();
        });

        it('should propagate error when delete fails', async () => {
            const error = new Error('Delete failed');

            mockPrisma.word_list_categories.findFirst.mockResolvedValue(
                existingCategory,
            );

            mockPrisma.word_list_categories.delete.mockRejectedValue(error);

            await expect(
                service.remove(categoryId, userId),
            ).rejects.toBe(error);
        });
    });
});
