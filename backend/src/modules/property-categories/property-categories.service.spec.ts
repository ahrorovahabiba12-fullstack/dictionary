
import {
    NotFoundException,
    ConflictException,
} from '@nestjs/common';
import { PropertyCategoriesService } from './property-categories.service';
import { PrismaService } from '../../config/database/prisma.service';
import { successRes } from '../../common/helper/success-response';

jest.mock('../../common/helper/success-response', () => ({
    successRes: jest.fn((data, status = 200) => ({
        status,
        data,
    })),
}));

describe('PropertyCategoriesService', () => {
    let service: PropertyCategoriesService;

    let prisma: {
        languages: {
            findUnique: jest.Mock;
        };
        property_categories: {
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
            languages: {
                findUnique: jest.fn(),
            },
            property_categories: {
                create: jest.fn(),
                findMany: jest.fn(),
                findUnique: jest.fn(),
                update: jest.fn(),
                delete: jest.fn(),
            },
        };

        service = new PropertyCategoriesService(
            prisma as unknown as PrismaService,
        );
    });

    describe('create', () => {
        const dto = {
            language_id: 1,
            title: 'Physical properties',
            description: 'Description',
            is_mutually_exclusive: true,
            position: 1,
        };

        it('should create a category successfully', async () => {
            const language = { id: 1, name: 'English' };
            const category = { id: 1, ...dto };

            prisma.languages.findUnique.mockResolvedValue(language);
            prisma.property_categories.create.mockResolvedValue(category);

            const result = await service.create(dto);

            expect(prisma.languages.findUnique).toHaveBeenCalledWith({
                where: { id: 1 },
            });

            expect(prisma.property_categories.create).toHaveBeenCalledWith({
                data: dto,
            });

            expect(successRes).toHaveBeenCalledWith(category, 201);
            expect(result).toEqual({
                status: 201,
                data: category,
            });
        });

        it('should create a category without optional fields', async () => {
            const simpleDto = {
                language_id: 1,
                title: 'Physical properties',
            };

            const category = { id: 1, ...simpleDto };

            prisma.languages.findUnique.mockResolvedValue({ id: 1 });
            prisma.property_categories.create.mockResolvedValue(category);

            const result = await service.create(simpleDto);

            expect(prisma.property_categories.create).toHaveBeenCalledWith({
                data: simpleDto,
            });

            expect(result.data).toEqual(category);
        });

        it('should throw NotFoundException when language does not exist', async () => {
            prisma.languages.findUnique.mockResolvedValue(null);

            await expect(service.create(dto)).rejects.toThrow(
                new NotFoundException('Til topilmadi'),
            );

            expect(prisma.property_categories.create).not.toHaveBeenCalled();
        });

        it('should propagate error when language lookup fails', async () => {
            const error = new Error('Language lookup failed');

            prisma.languages.findUnique.mockRejectedValue(error);

            await expect(service.create(dto)).rejects.toThrow(error);
            expect(prisma.property_categories.create).not.toHaveBeenCalled();
        });

        it('should throw ConflictException for P2002 error', async () => {
            prisma.languages.findUnique.mockResolvedValue({ id: 1 });
            prisma.property_categories.create.mockRejectedValue({
                code: 'P2002',
            });

            await expect(service.create(dto)).rejects.toThrow(
                new ConflictException(
                    'Bu tilda bunday xususiyat kategoriyasi mavjud',
                ),
            );
        });

        it('should rethrow error when it is null', async () => {
            prisma.languages.findUnique.mockResolvedValue({ id: 1 });
            prisma.property_categories.create.mockRejectedValue(null);

            await expect(service.create(dto)).rejects.toBeNull();
        });

        it('should rethrow error when it is a string', async () => {
            prisma.languages.findUnique.mockResolvedValue({ id: 1 });
            prisma.property_categories.create.mockRejectedValue('Database error');

            await expect(service.create(dto)).rejects.toBe('Database error');
        });

        it('should rethrow error when it is an object without code', async () => {
            const error = { message: 'Unknown error' };

            prisma.languages.findUnique.mockResolvedValue({ id: 1 });
            prisma.property_categories.create.mockRejectedValue(error);

            await expect(service.create(dto)).rejects.toBe(error);
        });

        it('should rethrow error when code is not P2002', async () => {
            const error = { code: 'P2025' };

            prisma.languages.findUnique.mockResolvedValue({ id: 1 });
            prisma.property_categories.create.mockRejectedValue(error);

            await expect(service.create(dto)).rejects.toBe(error);
        });
    });

    describe('findAll', () => {
        it('should return all categories', async () => {
            const categories = [
                {
                    id: 1,
                    title: 'Physical properties',
                    language: { id: 1 },
                    properties: [],
                },
                {
                    id: 2,
                    title: 'Appearance',
                    language: { id: 2 },
                    properties: [],
                },
            ];

            prisma.property_categories.findMany.mockResolvedValue(categories);

            const result = await service.findAll();

            expect(prisma.property_categories.findMany).toHaveBeenCalledWith({
                include: {
                    language: true,
                    properties: true,
                },
                orderBy: { id: 'asc' },
            });

            expect(successRes).toHaveBeenCalledWith(categories);
            expect(result.data).toEqual(categories);
        });

        it('should return an empty array when no categories exist', async () => {
            prisma.property_categories.findMany.mockResolvedValue([]);

            const result = await service.findAll();

            expect(result.data).toEqual([]);
        });

        it('should propagate Prisma error', async () => {
            const error = new Error('Database error');

            prisma.property_categories.findMany.mockRejectedValue(error);

            await expect(service.findAll()).rejects.toThrow(error);
        });
    });

    describe('findOne', () => {
        it('should return a category by id', async () => {
            const category = {
                id: 1,
                title: 'Physical properties',
                language: { id: 1 },
                properties: [],
            };

            prisma.property_categories.findUnique.mockResolvedValue(category);

            const result = await service.findOne(1);

            expect(prisma.property_categories.findUnique).toHaveBeenCalledWith({
                where: { id: 1 },
                include: {
                    language: true,
                    properties: true,
                },
            });

            expect(successRes).toHaveBeenCalledWith(category);
            expect(result.data).toEqual(category);
        });

        it('should throw NotFoundException when category does not exist', async () => {
            prisma.property_categories.findUnique.mockResolvedValue(null);

            await expect(service.findOne(999)).rejects.toThrow(
                new NotFoundException('Xususiyat kategoriyasi topilmadi'),
            );
        });

        it('should propagate Prisma error', async () => {
            const error = new Error('Database error');

            prisma.property_categories.findUnique.mockRejectedValue(error);

            await expect(service.findOne(1)).rejects.toThrow(error);
        });
    });

    describe('update', () => {
        const dto = {
            language_id: 2,
            title: 'Updated category',
            description: 'Updated description',
            is_mutually_exclusive: false,
            position: 5,
        };

        beforeEach(() => {
            prisma.property_categories.findUnique.mockResolvedValue({
                id: 1,
                title: 'Old category',
            });

            prisma.languages.findUnique.mockResolvedValue({ id: 2 });

            prisma.property_categories.update.mockResolvedValue({
                id: 1,
                ...dto,
            });
        });

        it('should update a category successfully', async () => {
            const result = await service.update(1, dto);

            expect(prisma.property_categories.findUnique).toHaveBeenCalledWith({
                where: { id: 1 },
            });

            expect(prisma.languages.findUnique).toHaveBeenCalledWith({
                where: { id: 2 },
            });

            expect(prisma.property_categories.update).toHaveBeenCalledWith({
                where: { id: 1 },
                data: dto,
            });

            expect(result.data).toEqual({
                id: 1,
                ...dto,
            });
        });

        it('should update without changing language', async () => {
            const updateDto = {
                title: 'New title',
            };

            await service.update(1, updateDto);

            expect(prisma.languages.findUnique).not.toHaveBeenCalled();

            expect(prisma.property_categories.update).toHaveBeenCalledWith({
                where: { id: 1 },
                data: updateDto,
            });
        });

        it('should update optional fields', async () => {
            const updateDto = {
                description: 'New description',
                is_mutually_exclusive: true,
                position: 10,
            };

            await service.update(1, updateDto);

            expect(prisma.property_categories.update).toHaveBeenCalledWith({
                where: { id: 1 },
                data: updateDto,
            });
        });

        it('should allow null description', async () => {
            const updateDto = {
                description: null,
            };

            await service.update(1, updateDto);

            expect(prisma.property_categories.update).toHaveBeenCalledWith({
                where: { id: 1 },
                data: updateDto,
            });
        });

        it('should throw NotFoundException when category does not exist', async () => {
            prisma.property_categories.findUnique.mockResolvedValue(null);

            await expect(service.update(999, dto)).rejects.toThrow(
                new NotFoundException('Xususiyat kategoriyasi topilmadi'),
            );

            expect(prisma.languages.findUnique).not.toHaveBeenCalled();
            expect(prisma.property_categories.update).not.toHaveBeenCalled();
        });

        it('should throw NotFoundException when new language does not exist', async () => {
            prisma.languages.findUnique.mockResolvedValue(null);

            await expect(service.update(1, dto)).rejects.toThrow(
                new NotFoundException('Til topilmadi'),
            );

            expect(prisma.property_categories.update).not.toHaveBeenCalled();
        });

        it('should propagate error when category lookup fails', async () => {
            const error = new Error('Category lookup failed');

            prisma.property_categories.findUnique.mockRejectedValue(error);

            await expect(service.update(1, dto)).rejects.toThrow(error);
            expect(prisma.property_categories.update).not.toHaveBeenCalled();
        });

        it('should propagate error when language lookup fails', async () => {
            const error = new Error('Language lookup failed');

            prisma.languages.findUnique.mockRejectedValue(error);

            await expect(service.update(1, dto)).rejects.toThrow(error);
            expect(prisma.property_categories.update).not.toHaveBeenCalled();
        });

        it('should throw ConflictException for P2002 error', async () => {
            prisma.property_categories.update.mockRejectedValue({
                code: 'P2002',
            });

            await expect(service.update(1, dto)).rejects.toThrow(
                new ConflictException(
                    'Bu tilda bunday xususiyat kategoriyasi mavjud',
                ),
            );
        });

        it('should rethrow error when it is null', async () => {
            prisma.property_categories.update.mockRejectedValue(null);

            await expect(service.update(1, dto)).rejects.toBeNull();
        });

        it('should rethrow error when it is a string', async () => {
            prisma.property_categories.update.mockRejectedValue('Update failed');

            await expect(service.update(1, dto)).rejects.toBe('Update failed');
        });

        it('should rethrow error when it is an object without code', async () => {
            const error = { message: 'Unknown error' };

            prisma.property_categories.update.mockRejectedValue(error);

            await expect(service.update(1, dto)).rejects.toBe(error);
        });

        it('should rethrow error when code is not P2002', async () => {
            const error = { code: 'P2025' };

            prisma.property_categories.update.mockRejectedValue(error);

            await expect(service.update(1, dto)).rejects.toBe(error);
        });
    });

    describe('remove', () => {
        it('should remove a category successfully', async () => {
            prisma.property_categories.findUnique.mockResolvedValue({ id: 1 });
            prisma.property_categories.delete.mockResolvedValue({ id: 1 });

            const result = await service.remove(1);

            expect(prisma.property_categories.findUnique).toHaveBeenCalledWith({
                where: { id: 1 },
            });

            expect(prisma.property_categories.delete).toHaveBeenCalledWith({
                where: { id: 1 },
            });

            expect(result).toEqual({
                status: 200,
                data: {
                    message: "Xususiyat kategoriyasi muvaffaqiyatli o‘chirildi",
                },
            });
        });

        it('should throw NotFoundException when category does not exist', async () => {
            prisma.property_categories.findUnique.mockResolvedValue(null);

            await expect(service.remove(999)).rejects.toThrow(
                new NotFoundException('Xususiyat kategoriyasi topilmadi'),
            );

            expect(prisma.property_categories.delete).not.toHaveBeenCalled();
        });

        it('should propagate error when category lookup fails', async () => {
            const error = new Error('Lookup failed');

            prisma.property_categories.findUnique.mockRejectedValue(error);

            await expect(service.remove(1)).rejects.toThrow(error);
            expect(prisma.property_categories.delete).not.toHaveBeenCalled();
        });

        it('should propagate error when delete fails', async () => {
            const error = new Error('Delete failed');

            prisma.property_categories.findUnique.mockResolvedValue({ id: 1 });
            prisma.property_categories.delete.mockRejectedValue(error);

            await expect(service.remove(1)).rejects.toThrow(error);
        });
    });
});
