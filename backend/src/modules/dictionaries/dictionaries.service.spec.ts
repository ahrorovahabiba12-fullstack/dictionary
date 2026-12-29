
import { NotFoundException } from '@nestjs/common';
import { DictionariesService } from './dictionaries.service';
import { PrismaService } from '../../config/database/prisma.service';
import { CreateDictionaryDto } from './dto/create-dictionary.dto';
import { UpdateDictionaryDto } from './dto/update-dictionary.dto';
import { successRes } from '../../common/helper/success-response';

describe('DictionariesService', () => {
    let service: DictionariesService;

    const prismaMock = {
        dictionaries: {
            create: jest.fn(),
            findMany: jest.fn(),
            findUnique: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
        },
    };

    const createDto = {
        title: 'English - Uzbek',
        description: 'English to Uzbek dictionary',
        source_language_id: 1,
        target_language_id: 2,
    } as CreateDictionaryDto;

    const updateDto = {
        title: 'Updated Dictionary',
        description: 'Updated description',
    } as UpdateDictionaryDto;

    const mockDictionary = {
        id: 1,
        title: 'English - Uzbek',
        description: 'English to Uzbek dictionary',
        source_language_id: 1,
        target_language_id: 2,
        word_count: 0,
        created_at: new Date(),
        updated_at: new Date(),
    };

    beforeEach(() => {
        jest.clearAllMocks();

        service = new DictionariesService(
            prismaMock as unknown as PrismaService,
        );
    });

    // CREATE
    describe('create', () => {
        it('should create a dictionary successfully', async () => {
            prismaMock.dictionaries.create.mockResolvedValue(mockDictionary);

            const result = await service.create(createDto);

            expect(prismaMock.dictionaries.create).toHaveBeenCalledWith({
                data: {
                    title: createDto.title,
                    description: createDto.description,
                    source_language_id: createDto.source_language_id,
                    target_language_id: createDto.target_language_id,
                },
            });

            expect(result).toEqual(await successRes(mockDictionary, 201));
        });

        it('should throw an error when database create fails', async () => {
            const error = new Error('Database error');

            prismaMock.dictionaries.create.mockRejectedValue(error);

            await expect(service.create(createDto)).rejects.toThrow(error);
        });
    });

    // FIND ALL
    describe('findAll', () => {
        it('should return all dictionaries with calculated word_count', async () => {
            const dictionaries = [
                {
                    ...mockDictionary,
                    _count: { words: 5 },
                    source_language: { id: 1, name: 'English' },
                    target_language: { id: 2, name: 'Uzbek' },
                },
                {
                    ...mockDictionary,
                    id: 2,
                    _count: { words: 10 },
                    source_language: { id: 2, name: 'Uzbek' },
                    target_language: { id: 1, name: 'English' },
                },
            ];

            prismaMock.dictionaries.findMany.mockResolvedValue(dictionaries);

            const result = await service.findAll();

            expect(prismaMock.dictionaries.findMany).toHaveBeenCalledWith({
                include: {
                    _count: { select: { words: true } },
                    source_language: true,
                    target_language: true,
                },
            });

            const expectedDictionaries = dictionaries.map(
                ({ _count, ...item }) => ({
                    ...item,
                    word_count: _count.words,
                }),
            );

            expect(result).toEqual(await successRes(expectedDictionaries));
        });

        it('should return an empty array when no dictionaries exist', async () => {
            prismaMock.dictionaries.findMany.mockResolvedValue([]);

            const result = await service.findAll();

            expect(result).toEqual(await successRes([]));
        });

        it('should throw an error when database findMany fails', async () => {
            const error = new Error('Database error');

            prismaMock.dictionaries.findMany.mockRejectedValue(error);

            await expect(service.findAll()).rejects.toThrow(error);
        });
    });

    // FIND ONE
    describe('findOne', () => {
        it('should return a dictionary by id', async () => {
            prismaMock.dictionaries.findUnique.mockResolvedValue(mockDictionary);

            const result = await service.findOne(1);

            expect(prismaMock.dictionaries.findUnique).toHaveBeenCalledWith({
                where: { id: 1 },
            });

            expect(result).toEqual(await successRes(mockDictionary));
        });

        it('should throw NotFoundException when dictionary does not exist', async () => {
            prismaMock.dictionaries.findUnique.mockResolvedValue(null);

            await expect(service.findOne(999)).rejects.toThrow(
                NotFoundException,
            );

            await expect(service.findOne(999)).rejects.toThrow(
                'Lug‘at topilmadi',
            );
        });

        it('should throw an error when database findUnique fails', async () => {
            const error = new Error('Database error');

            prismaMock.dictionaries.findUnique.mockRejectedValue(error);

            await expect(service.findOne(1)).rejects.toThrow(error);
        });
    });

    // UPDATE
    describe('update', () => {
        it('should update a dictionary successfully', async () => {
            const updatedDictionary = {
                ...mockDictionary,
                ...updateDto,
            };

            prismaMock.dictionaries.findUnique.mockResolvedValue(mockDictionary);
            prismaMock.dictionaries.update.mockResolvedValue(updatedDictionary);

            const result = await service.update(1, updateDto);

            expect(prismaMock.dictionaries.findUnique).toHaveBeenCalledWith({
                where: { id: 1 },
            });

            expect(prismaMock.dictionaries.update).toHaveBeenCalledWith({
                where: { id: 1 },
                data: updateDto,
            });

            expect(result).toEqual(await successRes(updatedDictionary));
        });

        it('should throw NotFoundException when dictionary does not exist', async () => {
            prismaMock.dictionaries.findUnique.mockResolvedValue(null);

            await expect(service.update(999, updateDto)).rejects.toThrow(
                NotFoundException,
            );

            expect(prismaMock.dictionaries.update).not.toHaveBeenCalled();
        });

        it('should throw an error when database update fails', async () => {
            const error = new Error('Database update error');

            prismaMock.dictionaries.findUnique.mockResolvedValue(mockDictionary);
            prismaMock.dictionaries.update.mockRejectedValue(error);

            await expect(service.update(1, updateDto)).rejects.toThrow(error);
        });
    });

    // REMOVE
    describe('remove', () => {
        it('should delete a dictionary successfully', async () => {
            prismaMock.dictionaries.findUnique.mockResolvedValue(mockDictionary);
            prismaMock.dictionaries.delete.mockResolvedValue(mockDictionary);

            const result = await service.remove(1);

            expect(prismaMock.dictionaries.findUnique).toHaveBeenCalledWith({
                where: { id: 1 },
            });

            expect(prismaMock.dictionaries.delete).toHaveBeenCalledWith({
                where: { id: 1 },
            });

            expect(result).toEqual(await successRes(mockDictionary));
        });

        it('should throw NotFoundException when dictionary does not exist', async () => {
            prismaMock.dictionaries.findUnique.mockResolvedValue(null);

            await expect(service.remove(999)).rejects.toThrow(
                NotFoundException,
            );

            expect(prismaMock.dictionaries.delete).not.toHaveBeenCalled();
        });

        it('should throw an error when database delete fails', async () => {
            const error = new Error('Database delete error');

            prismaMock.dictionaries.findUnique.mockResolvedValue(mockDictionary);
            prismaMock.dictionaries.delete.mockRejectedValue(error);

            await expect(service.remove(1)).rejects.toThrow(error);
        });
    });
});
