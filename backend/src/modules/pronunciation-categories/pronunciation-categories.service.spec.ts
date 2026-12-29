
import {
    ConflictException,
    NotFoundException,
} from '@nestjs/common';
import { PronunciationCategoriesService } from './pronunciation-categories.service';
import { PrismaService } from '../../config/database/prisma.service';
import { CreatePronunciationCategoryDto } from './dto/create-pronunciation-category.dto';
import { UpdatePronunciationCategoryDto } from './dto/update-pronunciation-category.dto';

describe('PronunciationCategoriesService', () => {
    let service: PronunciationCategoriesService;

    const mockPrismaService = {
        pronunciation_categories: {
            create: jest.fn(),
            findMany: jest.fn(),
            findUnique: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
        },
    };

    const mockLanguage = {
        id: 1,
        name: 'English',
        code: 'en',
    };

    const mockCategory = {
        id: 1,
        language_id: 1,
        title: 'Vowels',
        description: 'English vowel sounds',
        position: 1,
        language: mockLanguage,
    };

    const createDto: CreatePronunciationCategoryDto = {
        language_id: 1,
        title: 'Vowels',
        description: 'English vowel sounds',
        position: 1,
    };

    const updateDto: UpdatePronunciationCategoryDto = {
        title: 'Consonants',
        description: 'English consonant sounds',
    };

    beforeEach(() => {
        jest.clearAllMocks();

        service = new PronunciationCategoriesService(
            mockPrismaService as unknown as PrismaService,
        );
    });

    describe('create', () => {
        it('should create a pronunciation category successfully', async () => {
            mockPrismaService.pronunciation_categories.create.mockResolvedValue(
                mockCategory,
            );

            const result = await service.create(createDto);

            expect(
                mockPrismaService.pronunciation_categories.create,
            ).toHaveBeenCalledWith({
                data: createDto,
                include: {
                    language: true,
                },
            });

            expect(result).toEqual(mockCategory);
        });

        it('should throw ConflictException when creation fails', async () => {
            mockPrismaService.pronunciation_categories.create.mockRejectedValue(
                new Error('Unique constraint failed'),
            );

            await expect(service.create(createDto)).rejects.toThrow(
                ConflictException,
            );

            await expect(service.create(createDto)).rejects.toThrow(
                'Bu tilda bunday nomli kategoriya mavjud',
            );
        });
    });

    describe('findAll', () => {
        it('should return all pronunciation categories', async () => {
            const categories = [mockCategory];

            mockPrismaService.pronunciation_categories.findMany.mockResolvedValue(
                categories,
            );

            const result = await service.findAll();

            expect(
                mockPrismaService.pronunciation_categories.findMany,
            ).toHaveBeenCalledWith({
                include: {
                    language: true,
                },
                orderBy: {
                    position: 'asc',
                },
            });

            expect(result).toEqual(categories);
        });

        it('should return an empty array when no categories exist', async () => {
            mockPrismaService.pronunciation_categories.findMany.mockResolvedValue(
                [],
            );

            const result = await service.findAll();

            expect(result).toEqual([]);
        });

        it('should propagate database errors', async () => {
            const error = new Error('Database error');

            mockPrismaService.pronunciation_categories.findMany.mockRejectedValue(
                error,
            );

            await expect(service.findAll()).rejects.toThrow(error);
        });
    });

    describe('findOne', () => {
        it('should return a category by ID', async () => {
            mockPrismaService.pronunciation_categories.findUnique.mockResolvedValue(
                mockCategory,
            );

            const result = await service.findOne(1);

            expect(
                mockPrismaService.pronunciation_categories.findUnique,
            ).toHaveBeenCalledWith({
                where: { id: 1 },
                include: {
                    language: true,
                },
            });

            expect(result).toEqual(mockCategory);
        });

        it('should throw NotFoundException when category does not exist', async () => {
            mockPrismaService.pronunciation_categories.findUnique.mockResolvedValue(
                null,
            );

            await expect(service.findOne(999)).rejects.toThrow(
                NotFoundException,
            );

            await expect(service.findOne(999)).rejects.toThrow(
                'Pronunciation category with ID 999 not found',
            );
        });

        it('should propagate database errors', async () => {
            const error = new Error('Database error');

            mockPrismaService.pronunciation_categories.findUnique.mockRejectedValue(
                error,
            );

            await expect(service.findOne(1)).rejects.toThrow(error);
        });
    });

    describe('update', () => {
        it('should update a category successfully', async () => {
            const updatedCategory = {
                ...mockCategory,
                ...updateDto,
            };

            mockPrismaService.pronunciation_categories.findUnique.mockResolvedValue(
                mockCategory,
            );

            mockPrismaService.pronunciation_categories.update.mockResolvedValue(
                updatedCategory,
            );

            const result = await service.update(1, updateDto);

            expect(
                mockPrismaService.pronunciation_categories.findUnique,
            ).toHaveBeenCalledWith({
                where: { id: 1 },
                include: {
                    language: true,
                },
            });

            expect(
                mockPrismaService.pronunciation_categories.update,
            ).toHaveBeenCalledWith({
                where: { id: 1 },
                data: updateDto,
                include: {
                    language: true,
                },
            });

            expect(result).toEqual(updatedCategory);
        });

        it('should throw NotFoundException when category does not exist', async () => {
            mockPrismaService.pronunciation_categories.findUnique.mockResolvedValue(
                null,
            );

            await expect(
                service.update(999, updateDto),
            ).rejects.toThrow(NotFoundException);

            expect(
                mockPrismaService.pronunciation_categories.update,
            ).not.toHaveBeenCalled();
        });

        it('should throw ConflictException when update fails', async () => {
            mockPrismaService.pronunciation_categories.findUnique.mockResolvedValue(
                mockCategory,
            );

            mockPrismaService.pronunciation_categories.update.mockRejectedValue(
                new Error('Unique constraint failed'),
            );

            await expect(
                service.update(1, updateDto),
            ).rejects.toThrow(ConflictException);

            expect(
                mockPrismaService.pronunciation_categories.update,
            ).toHaveBeenCalled();
        });

        it('should throw ConflictException with the correct message', async () => {
            mockPrismaService.pronunciation_categories.findUnique.mockResolvedValue(
                mockCategory,
            );

            mockPrismaService.pronunciation_categories.update.mockRejectedValue(
                new Error('Database error'),
            );

            await expect(
                service.update(1, updateDto),
            ).rejects.toThrow(
                'Bu tilda bunday nomli kategoriya mavjud',
            );
        });

        it('should propagate findUnique errors before update', async () => {
            const error = new Error('Database error');

            mockPrismaService.pronunciation_categories.findUnique.mockRejectedValue(
                error,
            );

            await expect(
                service.update(1, updateDto),
            ).rejects.toThrow(error);

            expect(
                mockPrismaService.pronunciation_categories.update,
            ).not.toHaveBeenCalled();
        });
    });

    describe('remove', () => {
        it('should remove a category successfully', async () => {
            mockPrismaService.pronunciation_categories.findUnique.mockResolvedValue(
                mockCategory,
            );

            mockPrismaService.pronunciation_categories.delete.mockResolvedValue(
                mockCategory,
            );

            const result = await service.remove(1);

            expect(
                mockPrismaService.pronunciation_categories.findUnique,
            ).toHaveBeenCalledWith({
                where: { id: 1 },
                include: {
                    language: true,
                },
            });

            expect(
                mockPrismaService.pronunciation_categories.delete,
            ).toHaveBeenCalledWith({
                where: { id: 1 },
            });

            expect(result).toEqual(mockCategory);
        });

        it('should throw NotFoundException when category does not exist', async () => {
            mockPrismaService.pronunciation_categories.findUnique.mockResolvedValue(
                null,
            );

            await expect(service.remove(999)).rejects.toThrow(
                NotFoundException,
            );

            expect(
                mockPrismaService.pronunciation_categories.delete,
            ).not.toHaveBeenCalled();
        });

        it('should throw ConflictException when deletion fails', async () => {
            mockPrismaService.pronunciation_categories.findUnique.mockResolvedValue(
                mockCategory,
            );

            mockPrismaService.pronunciation_categories.delete.mockRejectedValue(
                new Error('Foreign key constraint failed'),
            );

            await expect(service.remove(1)).rejects.toThrow(
                ConflictException,
            );

            expect(
                mockPrismaService.pronunciation_categories.delete,
            ).toHaveBeenCalledWith({
                where: { id: 1 },
            });
        });

        it('should throw ConflictException with the correct message', async () => {
            mockPrismaService.pronunciation_categories.findUnique.mockResolvedValue(
                mockCategory,
            );

            mockPrismaService.pronunciation_categories.delete.mockRejectedValue(
                new Error('Foreign key constraint failed'),
            );

            await expect(service.remove(1)).rejects.toThrow(
                'Bu kategoriya pronunciation yozuvlariga bog‘langan. Avval ularni boshqa kategoriyaga o‘tkazing yoki o‘chiring.',
            );
        });

        it('should propagate findUnique errors before deletion', async () => {
            const error = new Error('Database error');

            mockPrismaService.pronunciation_categories.findUnique.mockRejectedValue(
                error,
            );

            await expect(service.remove(1)).rejects.toThrow(error);

            expect(
                mockPrismaService.pronunciation_categories.delete,
            ).not.toHaveBeenCalled();
        });
    });
});
