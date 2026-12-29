
import { NotFoundException } from '@nestjs/common';
import { PropertiesService } from './properties.service';
import { PrismaService } from '../../config/database/prisma.service';
import { successRes } from '../../common/helper/success-response';

jest.mock('../../common/helper/success-response', () => ({
    successRes: jest.fn((data, status = 200) => ({
        status,
        data,
    })),
}));

describe('PropertiesService', () => {
    let service: PropertiesService;

    let prisma: {
        property_categories: {
            findUnique: jest.Mock;
        };
        properties: {
            create: jest.Mock;
            findMany: jest.Mock;
            findUnique: jest.Mock;
            update: jest.Mock;
            delete: jest.Mock;
        };
    };

    beforeEach(() => {
        jest.clearAllMocks();

        prisma = {
            property_categories: {
                findUnique: jest.fn(),
            },
            properties: {
                create: jest.fn(),
                findMany: jest.fn(),
                findUnique: jest.fn(),
                update: jest.fn(),
                delete: jest.fn(),
            },
        };

        service = new PropertiesService(
            prisma as unknown as PrismaService,
        );
    });

    describe('create', () => {
        const dto = {
            category_id: 1,
            value: 'Example property',
            description: 'Example description',
            position: 2,
        };

        it('should create a property successfully', async () => {
            const category = { id: 1, title: 'Category' };
            const property = {
                id: 1,
                categoryId: 1,
                ...dto,
                category,
            };

            prisma.property_categories.findUnique.mockResolvedValue(category);
            prisma.properties.create.mockResolvedValue(property);

            const result = await service.create(dto);

            expect(prisma.property_categories.findUnique).toHaveBeenCalledWith({
                where: { id: 1 },
            });

            expect(prisma.properties.create).toHaveBeenCalledWith({
                data: {
                    categoryId: 1,
                    value: 'Example property',
                    description: 'Example description',
                    position: 2,
                },
                include: {
                    category: true,
                },
            });

            expect(successRes).toHaveBeenCalledWith(property, 201);
            expect(result).toEqual({
                status: 201,
                data: property,
            });
        });

        it('should create a property without optional fields', async () => {
            const category = { id: 1 };
            const simpleDto = {
                category_id: 1,
                value: 'Example',
            };
            const property = { id: 1, ...simpleDto };

            prisma.property_categories.findUnique.mockResolvedValue(category);
            prisma.properties.create.mockResolvedValue(property);

            const result = await service.create(simpleDto);

            expect(prisma.properties.create).toHaveBeenCalledWith({
                data: {
                    categoryId: 1,
                    value: 'Example',
                    description: undefined,
                    position: undefined,
                },
                include: {
                    category: true,
                },
            });

            expect(result.data).toEqual(property);
        });

        it('should throw NotFoundException when category does not exist', async () => {
            prisma.property_categories.findUnique.mockResolvedValue(null);

            await expect(service.create(dto)).rejects.toThrow(
                new NotFoundException('Xususiyat kategoriyasi topilmadi'),
            );

            expect(prisma.properties.create).not.toHaveBeenCalled();
        });

        it('should propagate Prisma error when category lookup fails', async () => {
            const error = new Error('Database error');

            prisma.property_categories.findUnique.mockRejectedValue(error);

            await expect(service.create(dto)).rejects.toThrow(error);
            expect(prisma.properties.create).not.toHaveBeenCalled();
        });

        it('should propagate Prisma error when property creation fails', async () => {
            const error = new Error('Create failed');

            prisma.property_categories.findUnique.mockResolvedValue({ id: 1 });
            prisma.properties.create.mockRejectedValue(error);

            await expect(service.create(dto)).rejects.toThrow(error);
        });
    });

    describe('findAll', () => {
        it('should return all properties', async () => {
            const properties = [
                { id: 1, value: 'Height' },
                { id: 2, value: 'Weight' },
            ];

            prisma.properties.findMany.mockResolvedValue(properties);

            const result = await service.findAll();

            expect(prisma.properties.findMany).toHaveBeenCalledWith({
                include: {
                    category: {
                        include: {
                            language: true,
                        },
                    },
                },
                orderBy: { id: 'asc' },
            });

            expect(successRes).toHaveBeenCalledWith(properties);
            expect(result.data).toEqual(properties);
        });

        it('should return an empty array when no properties exist', async () => {
            prisma.properties.findMany.mockResolvedValue([]);

            const result = await service.findAll();

            expect(result.data).toEqual([]);
        });

        it('should propagate Prisma error', async () => {
            const error = new Error('Database error');

            prisma.properties.findMany.mockRejectedValue(error);

            await expect(service.findAll()).rejects.toThrow(error);
        });
    });

    describe('findOne', () => {
        it('should return a property by id', async () => {
            const property = {
                id: 1,
                value: 'Height',
                category: {
                    id: 1,
                    language: { id: 1 },
                },
            };

            prisma.properties.findUnique.mockResolvedValue(property);

            const result = await service.findOne(1);

            expect(prisma.properties.findUnique).toHaveBeenCalledWith({
                where: { id: 1 },
                include: {
                    category: {
                        include: {
                            language: true,
                        },
                    },
                },
            });

            expect(successRes).toHaveBeenCalledWith(property);
            expect(result.data).toEqual(property);
        });

        it('should throw NotFoundException when property does not exist', async () => {
            prisma.properties.findUnique.mockResolvedValue(null);

            await expect(service.findOne(999)).rejects.toThrow(
                new NotFoundException('Xususiyat topilmadi'),
            );
        });

        it('should propagate Prisma error', async () => {
            const error = new Error('Database error');

            prisma.properties.findUnique.mockRejectedValue(error);

            await expect(service.findOne(1)).rejects.toThrow(error);
        });
    });

    describe('update', () => {
        const dto = {
            category_id: 2,
            value: 'Updated property',
            description: 'Updated description',
            position: 5,
        };

        beforeEach(() => {
            prisma.properties.findUnique.mockResolvedValue({
                id: 1,
                categoryId: 1,
                value: 'Old property',
            });

            prisma.property_categories.findUnique.mockResolvedValue({
                id: 2,
            });

            prisma.properties.update.mockResolvedValue({
                id: 1,
                categoryId: 2,
                ...dto,
            });
        });

        it('should update a property successfully', async () => {
            const result = await service.update(1, dto);

            expect(prisma.properties.findUnique).toHaveBeenCalledWith({
                where: { id: 1 },
            });

            expect(prisma.property_categories.findUnique).toHaveBeenCalledWith({
                where: { id: 2 },
            });

            expect(prisma.properties.update).toHaveBeenCalledWith({
                where: { id: 1 },
                data: {
                    categoryId: 2,
                    value: 'Updated property',
                    description: 'Updated description',
                    position: 5,
                },
                include: {
                    category: true,
                },
            });

            expect(result.data).toEqual({
                id: 1,
                categoryId: 2,
                ...dto,
            });
        });

        it('should update without changing category', async () => {
            const updateDto = {
                value: 'New value',
            };

            await service.update(1, updateDto);

            expect(prisma.property_categories.findUnique).not.toHaveBeenCalled();

            expect(prisma.properties.update).toHaveBeenCalledWith({
                where: { id: 1 },
                data: {
                    value: 'New value',
                },
                include: {
                    category: true,
                },
            });
        });

        it('should update optional fields when their values are provided', async () => {
            const updateDto = {
                description: 'New description',
                position: 10,
            };

            await service.update(1, updateDto);

            expect(prisma.properties.update).toHaveBeenCalledWith({
                where: { id: 1 },
                data: {
                    description: 'New description',
                    position: 10,
                },
                include: {
                    category: true,
                },
            });
        });

        it('should allow null description', async () => {
            const updateDto = {
                description: null,
            };

            await service.update(1, updateDto);

            expect(prisma.properties.update).toHaveBeenCalledWith({
                where: { id: 1 },
                data: {
                    description: null,
                },
                include: {
                    category: true,
                },
            });
        });

        it('should throw NotFoundException when property does not exist', async () => {
            prisma.properties.findUnique.mockResolvedValue(null);

            await expect(service.update(999, dto)).rejects.toThrow(
                new NotFoundException('Xususiyat topilmadi'),
            );

            expect(prisma.property_categories.findUnique).not.toHaveBeenCalled();
            expect(prisma.properties.update).not.toHaveBeenCalled();
        });

        it('should throw NotFoundException when new category does not exist', async () => {
            prisma.property_categories.findUnique.mockResolvedValue(null);

            await expect(service.update(1, dto)).rejects.toThrow(
                new NotFoundException('Xususiyat kategoriyasi topilmadi'),
            );

            expect(prisma.properties.update).not.toHaveBeenCalled();
        });

        it('should propagate error when property lookup fails', async () => {
            const error = new Error('Lookup failed');

            prisma.properties.findUnique.mockRejectedValue(error);

            await expect(service.update(1, dto)).rejects.toThrow(error);
            expect(prisma.properties.update).not.toHaveBeenCalled();
        });

        it('should propagate error when category lookup fails', async () => {
            const error = new Error('Category lookup failed');

            prisma.property_categories.findUnique.mockResolvedValue({ id: 2 });
            prisma.property_categories.findUnique.mockRejectedValueOnce(error);

            await expect(service.update(1, dto)).rejects.toThrow(error);
            expect(prisma.properties.update).not.toHaveBeenCalled();
        });

        it('should propagate error when update fails', async () => {
            const error = new Error('Update failed');

            prisma.properties.update.mockRejectedValue(error);

            await expect(service.update(1, dto)).rejects.toThrow(error);
        });
    });

    describe('remove', () => {
        it('should remove a property successfully', async () => {
            prisma.properties.findUnique.mockResolvedValue({ id: 1 });
            prisma.properties.delete.mockResolvedValue({ id: 1 });

            const result = await service.remove(1);

            expect(prisma.properties.findUnique).toHaveBeenCalledWith({
                where: { id: 1 },
            });

            expect(prisma.properties.delete).toHaveBeenCalledWith({
                where: { id: 1 },
            });

            expect(result).toEqual({
                status: 200,
                data: {
                    message: "Xususiyat muvaffaqiyatli o‘chirildi",
                },
            });
        });

        it('should throw NotFoundException when property does not exist', async () => {
            prisma.properties.findUnique.mockResolvedValue(null);

            await expect(service.remove(999)).rejects.toThrow(
                new NotFoundException('Xususiyat topilmadi'),
            );

            expect(prisma.properties.delete).not.toHaveBeenCalled();
        });

        it('should propagate error when property lookup fails', async () => {
            const error = new Error('Lookup failed');

            prisma.properties.findUnique.mockRejectedValue(error);

            await expect(service.remove(1)).rejects.toThrow(error);
            expect(prisma.properties.delete).not.toHaveBeenCalled();
        });

        it('should propagate error when delete fails', async () => {
            const error = new Error('Delete failed');

            prisma.properties.findUnique.mockResolvedValue({ id: 1 });
            prisma.properties.delete.mockRejectedValue(error);

            await expect(service.remove(1)).rejects.toThrow(error);
        });
    });
});
