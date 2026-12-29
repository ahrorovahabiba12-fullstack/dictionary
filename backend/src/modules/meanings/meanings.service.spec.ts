import { NotFoundException } from '@nestjs/common';
import { MeaningsService } from './meanings.service';
import { PrismaService } from '../../config/database/prisma.service';
import { CreateMeaningDto } from './dto/create-meaning.dto';
import { UpdateMeaningDto } from './dto/update-meaning.dto';
import { successRes } from '../../common/helper/success-response';

jest.mock('../../common/helper/success-response', () => ({
    successRes: jest.fn(async (data, status = 200) => ({
        status,
        data,
    })),
}));

describe('MeaningsService', () => {
    let service: MeaningsService;

    const prismaMock = {
        meanings: {
            create: jest.fn(),
            findMany: jest.fn(),
            findUnique: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
        },
    };

    const createMeaningDto: CreateMeaningDto = {
        word_id: 1,
        short_value: "go",
        value: "to move",
        notes: "A basic verb",
        cefr_level: "a1",
        position: 1,
    };

    const updateMeaningDto = {
        value: '  A different meaning  ',
        notes: 'Updated notes',
    } as UpdateMeaningDto;

    const mockMeaning = {
        id: 1,
        word_id: 1,
        short_value: 'Book',
        value: 'A written work',
        normalized_value: 'a written work',
        notes: 'A collection of pages',
        cefr_level: 'A1',
        position: 1,
        created_at: new Date(),
        updated_at: new Date(),
    };

    beforeEach(() => {
        jest.clearAllMocks();

        service = new MeaningsService(
            prismaMock as unknown as PrismaService,
        );
    });

    describe('create', () => {
        it('should create a meaning successfully and normalize its value', async () => {
            prismaMock.meanings.create.mockResolvedValue(mockMeaning);

            const result = await service.create(createMeaningDto);

            expect(prismaMock.meanings.create).toHaveBeenCalledWith({
                data: {
                    word_id: createMeaningDto.word_id,
                    short_value: createMeaningDto.short_value,
                    value: createMeaningDto.value,
                    normalized_value: createMeaningDto.value.trim().toLowerCase(),
                    notes: createMeaningDto.notes,
                    cefr_level: createMeaningDto.cefr_level,
                    position: createMeaningDto.position,
                },
            });

            expect(result).toEqual({
                status: 201,
                data: mockMeaning,
            });
        });

        it('should trim and lowercase normalized_value', async () => {
            const dto = {
                ...createMeaningDto,
                value: '  HELLO WORLD  ',
            } as CreateMeaningDto;

            prismaMock.meanings.create.mockResolvedValue(mockMeaning);

            await service.create(dto);

            expect(prismaMock.meanings.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    value: '  HELLO WORLD  ',
                    normalized_value: 'hello world',
                }),
            });
        });

        it('should throw an error when database create fails', async () => {
            const error = new Error('Database create failed');

            prismaMock.meanings.create.mockRejectedValue(error);

            await expect(service.create(createMeaningDto)).rejects.toThrow(
                error,
            );
        });
    });

    describe('findAll', () => {
        it('should return all meanings', async () => {
            const meanings = [mockMeaning];

            prismaMock.meanings.findMany.mockResolvedValue(meanings);

            const result = await service.findAll();

            expect(prismaMock.meanings.findMany).toHaveBeenCalledTimes(1);
            expect(result).toEqual({
                status: 200,
                data: meanings,
            });
        });

        it('should return an empty array when no meanings exist', async () => {
            prismaMock.meanings.findMany.mockResolvedValue([]);

            const result = await service.findAll();

            expect(result).toEqual({
                status: 200,
                data: [],
            });
        });

        it('should throw an error when database findMany fails', async () => {
            const error = new Error('Database findMany failed');

            prismaMock.meanings.findMany.mockRejectedValue(error);

            await expect(service.findAll()).rejects.toThrow(error);
        });
    });

    describe('findOne', () => {
        it('should return a meaning by id', async () => {
            prismaMock.meanings.findUnique.mockResolvedValue(mockMeaning);

            const result = await service.findOne(1);

            expect(prismaMock.meanings.findUnique).toHaveBeenCalledWith({
                where: { id: 1 },
            });

            expect(result).toEqual({
                status: 200,
                data: mockMeaning,
            });
        });

        it('should throw NotFoundException when meaning does not exist', async () => {
            prismaMock.meanings.findUnique.mockResolvedValue(null);

            await expect(service.findOne(1)).rejects.toThrow(
                NotFoundException,
            );

            await expect(service.findOne(1)).rejects.toThrow(
                'Ma’no topilmadi',
            );
        });

        it('should throw an error when database findUnique fails', async () => {
            const error = new Error('Database findUnique failed');

            prismaMock.meanings.findUnique.mockRejectedValue(error);

            await expect(service.findOne(1)).rejects.toThrow(error);
        });
    });

    describe('update', () => {
        it('should update a meaning successfully and normalize its value', async () => {
            prismaMock.meanings.findUnique.mockResolvedValue(mockMeaning);
            prismaMock.meanings.update.mockResolvedValue(mockMeaning);

            const result = await service.update(1, updateMeaningDto);

            expect(prismaMock.meanings.findUnique).toHaveBeenCalledWith({
                where: { id: 1 },
            });

            expect(prismaMock.meanings.update).toHaveBeenCalledWith({
                where: { id: 1 },
                data: {
                    ...updateMeaningDto,
                    normalized_value: 'a different meaning',
                },
            });

            expect(result).toEqual({
                status: 200,
                data: mockMeaning,
            });
        });

        it('should not update normalized_value when value is undefined', async () => {
            const dto = {
                notes: 'Only notes updated',
            } as UpdateMeaningDto;

            prismaMock.meanings.findUnique.mockResolvedValue(mockMeaning);
            prismaMock.meanings.update.mockResolvedValue(mockMeaning);

            await service.update(1, dto);

            expect(prismaMock.meanings.update).toHaveBeenCalledWith({
                where: { id: 1 },
                data: {
                    notes: 'Only notes updated',
                },
            });
        });

        it('should normalize value when updating with uppercase and spaces', async () => {
            const dto = {
                value: '  NEW VALUE  ',
            } as UpdateMeaningDto;

            prismaMock.meanings.findUnique.mockResolvedValue(mockMeaning);
            prismaMock.meanings.update.mockResolvedValue(mockMeaning);

            await service.update(1, dto);

            expect(prismaMock.meanings.update).toHaveBeenCalledWith({
                where: { id: 1 },
                data: {
                    value: '  NEW VALUE  ',
                    normalized_value: 'new value',
                },
            });
        });

        it('should throw NotFoundException when meaning does not exist', async () => {
            prismaMock.meanings.findUnique.mockResolvedValue(null);

            await expect(
                service.update(1, updateMeaningDto),
            ).rejects.toThrow(NotFoundException);

            expect(prismaMock.meanings.update).not.toHaveBeenCalled();
        });

        it('should throw an error when database update fails', async () => {
            const error = new Error('Database update failed');

            prismaMock.meanings.findUnique.mockResolvedValue(mockMeaning);
            prismaMock.meanings.update.mockRejectedValue(error);

            await expect(
                service.update(1, updateMeaningDto),
            ).rejects.toThrow(error);
        });

        it('should throw an error when database findUnique fails', async () => {
            const error = new Error('Database findUnique failed');

            prismaMock.meanings.findUnique.mockRejectedValue(error);

            await expect(
                service.update(1, updateMeaningDto),
            ).rejects.toThrow(error);

            expect(prismaMock.meanings.update).not.toHaveBeenCalled();
        });
    });

    describe('remove', () => {
        it('should delete a meaning successfully', async () => {
            prismaMock.meanings.findUnique.mockResolvedValue(mockMeaning);
            prismaMock.meanings.delete.mockResolvedValue(mockMeaning);

            const result = await service.remove(1);

            expect(prismaMock.meanings.findUnique).toHaveBeenCalledWith({
                where: { id: 1 },
            });

            expect(prismaMock.meanings.delete).toHaveBeenCalledWith({
                where: { id: 1 },
            });

            expect(result).toEqual({
                status: 200,
                data: mockMeaning,
            });
        });

        it('should throw NotFoundException when meaning does not exist', async () => {
            prismaMock.meanings.findUnique.mockResolvedValue(null);

            await expect(service.remove(1)).rejects.toThrow(
                NotFoundException,
            );

            expect(prismaMock.meanings.delete).not.toHaveBeenCalled();
        });

        it('should throw an error when database delete fails', async () => {
            const error = new Error('Database delete failed');

            prismaMock.meanings.findUnique.mockResolvedValue(mockMeaning);
            prismaMock.meanings.delete.mockRejectedValue(error);

            await expect(service.remove(1)).rejects.toThrow(error);
        });

        it('should throw an error when database findUnique fails', async () => {
            const error = new Error('Database findUnique failed');

            prismaMock.meanings.findUnique.mockRejectedValue(error);

            await expect(service.remove(1)).rejects.toThrow(error);

            expect(prismaMock.meanings.delete).not.toHaveBeenCalled();
        });
    });
});
