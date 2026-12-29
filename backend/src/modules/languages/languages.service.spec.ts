
import {
    ConflictException,
    NotFoundException,
} from '@nestjs/common';
import { LanguagesService } from './languages.service';
import { PrismaService } from '../../config/database/prisma.service';
import { CreateLanguageDto } from './dto/create-language.dto';
import { UpdateLanguageDto } from './dto/update-language.dto';
import { successRes } from '../../common/helper/success-response';

describe('LanguagesService', () => {
    let service: LanguagesService;

    const prismaMock = {
        languages: {
            create: jest.fn(),
            findMany: jest.fn(),
            findUnique: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
        },
    };

    const createDto = {
        name: 'English',
        code: 'en',
    } as unknown as CreateLanguageDto;

    const updateDto = {
        name: 'Uzbek',
        code: 'uz',
    } as unknown as UpdateLanguageDto;

    const mockLanguage = {
        id: 1,
        name: 'English',
        code: 'en',
        created_at: new Date(),
        updated_at: new Date(),
    };

    beforeEach(() => {
        jest.clearAllMocks();

        service = new LanguagesService(
            prismaMock as unknown as PrismaService,
        );
    });

    // CREATE
    describe('create', () => {
        it('should create a language successfully', async () => {
            prismaMock.languages.create.mockResolvedValue(mockLanguage);

            const result = await service.create(createDto);

            expect(prismaMock.languages.create).toHaveBeenCalledWith({
                data: createDto,
            });

            expect(result).toEqual(await successRes(mockLanguage, 201));
        });

        it('should throw ConflictException when language already exists', async () => {
            prismaMock.languages.create.mockRejectedValue({
                code: 'P2002',
            });

            await expect(service.create(createDto)).rejects.toThrow(
                ConflictException,
            );

            await expect(service.create(createDto)).rejects.toThrow(
                'Bu til allaqachon mavjud',
            );
        });

        it.each([
            ['null error', null],
            ['string error', 'Database error'],
            ['object without code', {}],
            ['different Prisma error code', { code: 'P2025' }],
        ])('should rethrow the original error when receiving %s', async (_, error) => {
            prismaMock.languages.create.mockRejectedValue(error);

            await expect(service.create(createDto)).rejects.toBe(error);
        });
    });

    // FIND ALL
    describe('findAll', () => {
        it('should return all languages ordered by id ascending', async () => {
            const languages = [
                mockLanguage,
                {
                    ...mockLanguage,
                    id: 2,
                    name: 'Uzbek',
                    code: 'uz',
                },
            ];

            prismaMock.languages.findMany.mockResolvedValue(languages);

            const result = await service.findAll();

            expect(prismaMock.languages.findMany).toHaveBeenCalledWith({
                orderBy: { id: 'asc' },
            });

            expect(result).toEqual(await successRes(languages));
        });

        it('should return an empty array when no languages exist', async () => {
            prismaMock.languages.findMany.mockResolvedValue([]);

            const result = await service.findAll();

            expect(result).toEqual(await successRes([]));
        });

        it('should throw an error when database findMany fails', async () => {
            const error = new Error('Database error');

            prismaMock.languages.findMany.mockRejectedValue(error);

            await expect(service.findAll()).rejects.toThrow(error);
        });
    });

    // FIND ONE
    describe('findOne', () => {
        it('should return a language by id', async () => {
            prismaMock.languages.findUnique.mockResolvedValue(mockLanguage);

            const result = await service.findOne(1);

            expect(prismaMock.languages.findUnique).toHaveBeenCalledWith({
                where: { id: 1 },
            });

            expect(result).toEqual(await successRes(mockLanguage));
        });

        it('should throw NotFoundException when language does not exist', async () => {
            prismaMock.languages.findUnique.mockResolvedValue(null);

            await expect(service.findOne(999)).rejects.toThrow(
                NotFoundException,
            );

            await expect(service.findOne(999)).rejects.toThrow(
                'Til topilmadi',
            );
        });

        it('should throw an error when database findUnique fails', async () => {
            const error = new Error('Database error');

            prismaMock.languages.findUnique.mockRejectedValue(error);

            await expect(service.findOne(1)).rejects.toThrow(error);
        });
    });

    // UPDATE
    describe('update', () => {
        it('should update a language successfully', async () => {
            const updatedLanguage = {
                ...mockLanguage,
                ...updateDto,
            };

            prismaMock.languages.findUnique.mockResolvedValue(mockLanguage);
            prismaMock.languages.update.mockResolvedValue(updatedLanguage);

            const result = await service.update(1, updateDto);

            expect(prismaMock.languages.findUnique).toHaveBeenCalledWith({
                where: { id: 1 },
            });

            expect(prismaMock.languages.update).toHaveBeenCalledWith({
                where: { id: 1 },
                data: updateDto,
            });

            expect(result).toEqual(await successRes(updatedLanguage));
        });

        it('should throw NotFoundException when language does not exist', async () => {
            prismaMock.languages.findUnique.mockResolvedValue(null);

            await expect(service.update(999, updateDto)).rejects.toThrow(
                NotFoundException,
            );

            expect(prismaMock.languages.update).not.toHaveBeenCalled();
        });

        it('should throw ConflictException when updated language already exists', async () => {
            prismaMock.languages.findUnique.mockResolvedValue(mockLanguage);
            prismaMock.languages.update.mockRejectedValue({
                code: 'P2002',
            });

            await expect(service.update(1, updateDto)).rejects.toThrow(
                ConflictException,
            );

            await expect(service.update(1, updateDto)).rejects.toThrow(
                'Bu til allaqachon mavjud',
            );
        });

        it.each([
            ['null error', null],
            ['string error', 'Database error'],
            ['object without code', {}],
            ['different Prisma error code', { code: 'P2025' }],
        ])('should rethrow the original error when receiving %s', async (_, error) => {
            prismaMock.languages.findUnique.mockResolvedValue(mockLanguage);
            prismaMock.languages.update.mockRejectedValue(error);

            await expect(service.update(1, updateDto)).rejects.toBe(error);
        });

        it('should throw an error when database findUnique fails', async () => {
            const error = new Error('Database lookup error');

            prismaMock.languages.findUnique.mockRejectedValue(error);

            await expect(service.update(1, updateDto)).rejects.toThrow(error);

            expect(prismaMock.languages.update).not.toHaveBeenCalled();
        });
    });

    // REMOVE
    describe('remove', () => {
        it('should delete a language successfully', async () => {
            prismaMock.languages.findUnique.mockResolvedValue(mockLanguage);
            prismaMock.languages.delete.mockResolvedValue(mockLanguage);

            const result = await service.remove(1);

            expect(prismaMock.languages.findUnique).toHaveBeenCalledWith({
                where: { id: 1 },
            });

            expect(prismaMock.languages.delete).toHaveBeenCalledWith({
                where: { id: 1 },
            });

            expect(result).toEqual(
                await successRes({
                    message: "Til muvaffaqiyatli o'chirildi",
                }),
            );
        });

        it('should throw NotFoundException when language does not exist', async () => {
            prismaMock.languages.findUnique.mockResolvedValue(null);

            await expect(service.remove(999)).rejects.toThrow(
                NotFoundException,
            );

            expect(prismaMock.languages.delete).not.toHaveBeenCalled();
        });

        it('should throw an error when database delete fails', async () => {
            const error = new Error('Database delete error');

            prismaMock.languages.findUnique.mockResolvedValue(mockLanguage);
            prismaMock.languages.delete.mockRejectedValue(error);

            await expect(service.remove(1)).rejects.toThrow(error);
        });

        it('should throw an error when database findUnique fails', async () => {
            const error = new Error('Database lookup error');

            prismaMock.languages.findUnique.mockRejectedValue(error);

            await expect(service.remove(1)).rejects.toThrow(error);

            expect(prismaMock.languages.delete).not.toHaveBeenCalled();
        });
    });
});
