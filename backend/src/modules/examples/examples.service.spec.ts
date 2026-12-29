
import { NotFoundException } from '@nestjs/common';
import { ExamplesService } from './examples.service';
import { PrismaService } from '../../config/database/prisma.service';
import { CreateExampleDto } from './dto/create-example.dto';
import { UpdateExampleDto } from './dto/update-example.dto';
import { successRes } from '../../common/helper/success-response';

describe('ExamplesService', () => {
    let service: ExamplesService;

    const prismaMock = {
        examples: {
            create: jest.fn(),
            findMany: jest.fn(),
            findUnique: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
        },
    };

    const createDto = {
        meaning_id: 1,
        value: 'I am learning English.',
        usage: 'Daily conversation',
    } as CreateExampleDto;

    const updateDto = {
        value: 'She is reading a book.',
        usage: 'Present continuous',
    } as UpdateExampleDto;

    const mockExample = {
        id: 1,
        meaning_id: 1,
        value: 'I am learning English.',
        usage: 'Daily conversation',
        created_at: new Date(),
        updated_at: new Date(),
    };

    beforeEach(() => {
        jest.clearAllMocks();

        service = new ExamplesService(
            prismaMock as unknown as PrismaService,
        );
    });

    // CREATE
    describe('create', () => {
        it('should create an example successfully', async () => {
            prismaMock.examples.create.mockResolvedValue(mockExample);

            const result = await service.create(createDto);

            expect(prismaMock.examples.create).toHaveBeenCalledWith({
                data: {
                    meaning_id: createDto.meaning_id,
                    value: createDto.value,
                    usage: createDto.usage,
                },
            });

            expect(result).toEqual(await successRes(mockExample, 201));
        });

        it('should throw an error when database create fails', async () => {
            const error = new Error('Database create error');

            prismaMock.examples.create.mockRejectedValue(error);

            await expect(service.create(createDto)).rejects.toThrow(error);
        });
    });

    // FIND ALL
    describe('findAll', () => {
        it('should return all examples', async () => {
            const examples = [
                mockExample,
                {
                    ...mockExample,
                    id: 2,
                    value: 'How are you?',
                },
            ];

            prismaMock.examples.findMany.mockResolvedValue(examples);

            const result = await service.findAll();

            expect(prismaMock.examples.findMany).toHaveBeenCalledWith();

            expect(result).toEqual(await successRes(examples));
        });

        it('should return an empty array when no examples exist', async () => {
            prismaMock.examples.findMany.mockResolvedValue([]);

            const result = await service.findAll();

            expect(result).toEqual(await successRes([]));
        });

        it('should throw an error when database findMany fails', async () => {
            const error = new Error('Database findMany error');

            prismaMock.examples.findMany.mockRejectedValue(error);

            await expect(service.findAll()).rejects.toThrow(error);
        });
    });

    // FIND ONE
    describe('findOne', () => {
        it('should return an example by id', async () => {
            prismaMock.examples.findUnique.mockResolvedValue(mockExample);

            const result = await service.findOne(1);

            expect(prismaMock.examples.findUnique).toHaveBeenCalledWith({
                where: { id: 1 },
            });

            expect(result).toEqual(await successRes(mockExample));
        });

        it('should throw NotFoundException when example does not exist', async () => {
            prismaMock.examples.findUnique.mockResolvedValue(null);

            await expect(service.findOne(999)).rejects.toThrow(
                NotFoundException,
            );

            await expect(service.findOne(999)).rejects.toThrow(
                'Misol topilmadi',
            );
        });

        it('should throw an error when database findUnique fails', async () => {
            const error = new Error('Database findUnique error');

            prismaMock.examples.findUnique.mockRejectedValue(error);

            await expect(service.findOne(1)).rejects.toThrow(error);
        });
    });

    // UPDATE
    describe('update', () => {
        it('should update an example successfully', async () => {
            const updatedExample = {
                ...mockExample,
                ...updateDto,
            };

            prismaMock.examples.findUnique.mockResolvedValue(mockExample);
            prismaMock.examples.update.mockResolvedValue(updatedExample);

            const result = await service.update(1, updateDto);

            expect(prismaMock.examples.findUnique).toHaveBeenCalledWith({
                where: { id: 1 },
            });

            expect(prismaMock.examples.update).toHaveBeenCalledWith({
                where: { id: 1 },
                data: updateDto,
            });

            expect(result).toEqual(await successRes(updatedExample));
        });

        it('should throw NotFoundException when example does not exist', async () => {
            prismaMock.examples.findUnique.mockResolvedValue(null);

            await expect(service.update(999, updateDto)).rejects.toThrow(
                NotFoundException,
            );

            expect(prismaMock.examples.update).not.toHaveBeenCalled();
        });

        it('should throw an error when database update fails', async () => {
            const error = new Error('Database update error');

            prismaMock.examples.findUnique.mockResolvedValue(mockExample);
            prismaMock.examples.update.mockRejectedValue(error);

            await expect(service.update(1, updateDto)).rejects.toThrow(error);
        });

        it('should throw an error when database findUnique fails', async () => {
            const error = new Error('Database lookup error');

            prismaMock.examples.findUnique.mockRejectedValue(error);

            await expect(service.update(1, updateDto)).rejects.toThrow(error);

            expect(prismaMock.examples.update).not.toHaveBeenCalled();
        });
    });

    // REMOVE
    describe('remove', () => {
        it('should delete an example successfully', async () => {
            prismaMock.examples.findUnique.mockResolvedValue(mockExample);
            prismaMock.examples.delete.mockResolvedValue(mockExample);

            const result = await service.remove(1);

            expect(prismaMock.examples.findUnique).toHaveBeenCalledWith({
                where: { id: 1 },
            });

            expect(prismaMock.examples.delete).toHaveBeenCalledWith({
                where: { id: 1 },
            });

            expect(result).toEqual(await successRes(mockExample));
        });

        it('should throw NotFoundException when example does not exist', async () => {
            prismaMock.examples.findUnique.mockResolvedValue(null);

            await expect(service.remove(999)).rejects.toThrow(
                NotFoundException,
            );

            expect(prismaMock.examples.delete).not.toHaveBeenCalled();
        });

        it('should throw an error when database delete fails', async () => {
            const error = new Error('Database delete error');

            prismaMock.examples.findUnique.mockResolvedValue(mockExample);
            prismaMock.examples.delete.mockRejectedValue(error);

            await expect(service.remove(1)).rejects.toThrow(error);
        });

        it('should throw an error when database findUnique fails', async () => {
            const error = new Error('Database lookup error');

            prismaMock.examples.findUnique.mockRejectedValue(error);

            await expect(service.remove(1)).rejects.toThrow(error);

            expect(prismaMock.examples.delete).not.toHaveBeenCalled();
        });
    });
});
