
import { NotFoundException } from '@nestjs/common';
import { TranslationsService } from './translations.service';
import { PrismaService } from '../../config/database/prisma.service';
import { CreateTranslationDto } from './dto/create-translation.dto';
import { UpdateTranslationDto } from './dto/update-translation.dto';

describe('TranslationsService', () => {
    let service: TranslationsService;

    const mockPrisma = {
        translations: {
            create: jest.fn(),
            findMany: jest.fn(),
            findUnique: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
        },
    };

    beforeEach(() => {
        jest.clearAllMocks();

        service = new TranslationsService(
            mockPrisma as unknown as PrismaService,
        );
    });

    describe('create', () => {
        const createDto: CreateTranslationDto = {
            dictionary_id: 1,
            word_id: 2,
            meaning_id: 3,
            value: 'apple',
            normalized_value: 'apple',
            notes: 'Olma',
            position: 1,
        };

        it('should create a translation successfully', async () => {
            const translation = {
                id: 1,
                ...createDto,
            };

            mockPrisma.translations.create.mockResolvedValue(translation);

            await expect(service.create(createDto)).resolves.toEqual(translation);

            expect(mockPrisma.translations.create).toHaveBeenCalledWith({
                data: createDto,
            });
        });

        it('should create a translation without optional fields', async () => {
            const dto: CreateTranslationDto = {
                dictionary_id: 1,
                word_id: 2,
                meaning_id: 3,
                value: 'apple',
                normalized_value: 'apple',
            };

            const translation = { id: 1, ...dto };

            mockPrisma.translations.create.mockResolvedValue(translation);

            await expect(service.create(dto)).resolves.toEqual(translation);

            expect(mockPrisma.translations.create).toHaveBeenCalledWith({
                data: dto,
            });
        });

        it('should propagate Prisma error', async () => {
            const error = new Error('Create failed');

            mockPrisma.translations.create.mockRejectedValue(error);

            await expect(service.create(createDto)).rejects.toBe(error);
        });
    });

    describe('findAll', () => {
        it('should return all translations with relations', async () => {
            const translations = [
                {
                    id: 1,
                    dictionary_id: 1,
                    word_id: 2,
                    meaning_id: 3,
                    value: 'apple',
                    normalized_value: 'apple',
                    dictionary: { id: 1, title: 'English' },
                    word: { id: 2, value: 'apple' },
                    meaning: { id: 3, value: 'fruit' },
                },
            ];

            mockPrisma.translations.findMany.mockResolvedValue(translations);

            await expect(service.findAll()).resolves.toEqual(translations);

            expect(mockPrisma.translations.findMany).toHaveBeenCalledWith({
                include: {
                    dictionary: true,
                    word: true,
                    meaning: true,
                },
            });
        });

        it('should return an empty array when no translations exist', async () => {
            mockPrisma.translations.findMany.mockResolvedValue([]);

            await expect(service.findAll()).resolves.toEqual([]);
        });

        it('should propagate Prisma error', async () => {
            const error = new Error('Find all failed');

            mockPrisma.translations.findMany.mockRejectedValue(error);

            await expect(service.findAll()).rejects.toBe(error);
        });
    });

    describe('findOne', () => {
        const id = 1;

        it('should return a translation by id', async () => {
            const translation = {
                id,
                dictionary_id: 1,
                word_id: 2,
                meaning_id: 3,
                value: 'apple',
                normalized_value: 'apple',
                dictionary: { id: 1 },
                word: { id: 2 },
                meaning: { id: 3 },
            };

            mockPrisma.translations.findUnique.mockResolvedValue(translation);

            await expect(service.findOne(id)).resolves.toEqual(translation);

            expect(mockPrisma.translations.findUnique).toHaveBeenCalledWith({
                where: { id },
                include: {
                    dictionary: true,
                    word: true,
                    meaning: true,
                },
            });
        });

        it('should throw NotFoundException when translation does not exist', async () => {
            mockPrisma.translations.findUnique.mockResolvedValue(null);

            await expect(service.findOne(id)).rejects.toThrow(
                new NotFoundException('Translation not found'),
            );
        });

        it('should propagate Prisma error', async () => {
            const error = new Error('Find one failed');

            mockPrisma.translations.findUnique.mockRejectedValue(error);

            await expect(service.findOne(id)).rejects.toBe(error);
        });
    });

    describe('update', () => {
        const id = 1;

        const updateDto: UpdateTranslationDto = {
            value: 'fruit',
            normalized_value: 'fruit',
            notes: 'Updated note',
            position: 2,
        };

        const existingTranslation = {
            id,
            dictionary_id: 1,
            word_id: 2,
            meaning_id: 3,
            value: 'apple',
            normalized_value: 'apple',
        };

        it('should update a translation successfully', async () => {
            const updatedTranslation = {
                ...existingTranslation,
                ...updateDto,
            };

            mockPrisma.translations.findUnique.mockResolvedValue(existingTranslation);
            mockPrisma.translations.update.mockResolvedValue(updatedTranslation);

            await expect(
                service.update(id, updateDto),
            ).resolves.toEqual(updatedTranslation);

            expect(mockPrisma.translations.findUnique).toHaveBeenCalledWith({
                where: { id },
                include: {
                    dictionary: true,
                    word: true,
                    meaning: true,
                },
            });

            expect(mockPrisma.translations.update).toHaveBeenCalledWith({
                where: { id },
                data: updateDto,
            });
        });

        it('should update only provided fields', async () => {
            const dto: UpdateTranslationDto = {
                notes: 'Only note updated',
            };

            const updatedTranslation = {
                ...existingTranslation,
                ...dto,
            };

            mockPrisma.translations.findUnique.mockResolvedValue(existingTranslation);
            mockPrisma.translations.update.mockResolvedValue(updatedTranslation);

            await expect(
                service.update(id, dto),
            ).resolves.toEqual(updatedTranslation);

            expect(mockPrisma.translations.update).toHaveBeenCalledWith({
                where: { id },
                data: dto,
            });
        });

        it('should throw NotFoundException when translation does not exist', async () => {
            mockPrisma.translations.findUnique.mockResolvedValue(null);

            await expect(
                service.update(id, updateDto),
            ).rejects.toThrow(new NotFoundException('Translation not found'));

            expect(mockPrisma.translations.update).not.toHaveBeenCalled();
        });

        it('should propagate error when findOne fails', async () => {
            const error = new Error('Find one failed');

            mockPrisma.translations.findUnique.mockRejectedValue(error);

            await expect(service.update(id, updateDto)).rejects.toBe(error);

            expect(mockPrisma.translations.update).not.toHaveBeenCalled();
        });

        it('should propagate error when update fails', async () => {
            const error = new Error('Update failed');

            mockPrisma.translations.findUnique.mockResolvedValue(existingTranslation);
            mockPrisma.translations.update.mockRejectedValue(error);

            await expect(service.update(id, updateDto)).rejects.toBe(error);
        });
    });

    describe('remove', () => {
        const id = 1;

        const existingTranslation = {
            id,
            dictionary_id: 1,
            word_id: 2,
            meaning_id: 3,
            value: 'apple',
            normalized_value: 'apple',
        };

        it('should remove a translation successfully', async () => {
            mockPrisma.translations.findUnique.mockResolvedValue(existingTranslation);
            mockPrisma.translations.delete.mockResolvedValue(existingTranslation);

            await expect(service.remove(id)).resolves.toEqual(existingTranslation);

            expect(mockPrisma.translations.delete).toHaveBeenCalledWith({
                where: { id },
            });
        });

        it('should throw NotFoundException when translation does not exist', async () => {
            mockPrisma.translations.findUnique.mockResolvedValue(null);

            await expect(service.remove(id)).rejects.toThrow(
                new NotFoundException('Translation not found'),
            );

            expect(mockPrisma.translations.delete).not.toHaveBeenCalled();
        });

        it('should propagate error when findOne fails', async () => {
            const error = new Error('Find one failed');

            mockPrisma.translations.findUnique.mockRejectedValue(error);

            await expect(service.remove(id)).rejects.toBe(error);

            expect(mockPrisma.translations.delete).not.toHaveBeenCalled();
        });

        it('should propagate error when delete fails', async () => {
            const error = new Error('Delete failed');

            mockPrisma.translations.findUnique.mockResolvedValue(existingTranslation);
            mockPrisma.translations.delete.mockRejectedValue(error);

            await expect(service.remove(id)).rejects.toBe(error);
        });
    });
});
