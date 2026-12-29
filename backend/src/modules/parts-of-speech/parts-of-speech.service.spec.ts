
import {
    ConflictException,
    NotFoundException,
} from '@nestjs/common';
import { PartsOfSpeechService } from './parts-of-speech.service';
import { PrismaService } from '../../config/database/prisma.service';
import { CreatePartsOfSpeechDto } from './dto/create-parts-of-speech.dto';
import { UpdatePartsOfSpeechDto } from './dto/update-parts-of-speech.dto';
import { successRes } from '../../common/helper/success-response';

jest.mock('../../common/helper/success-response', () => ({
    successRes: jest.fn((data, statusCode) => ({
        data,
        statusCode: statusCode ?? 200,
    })),
}));

describe('PartsOfSpeechService', () => {
    let service: PartsOfSpeechService;

    let prisma: {
        languages: {
            findUnique: jest.Mock;
        };
        parts_of_speech: {
            create: jest.Mock;
            findMany: jest.Mock;
            findUnique: jest.Mock;
            update: jest.Mock;
            delete: jest.Mock;
        };
    };

    const mockLanguage = {
        id: 1,
        name: 'English',
        code: 'en',
    };

    const mockPartOfSpeech = {
        id: 1,
        language_id: 1,
        name: 'Noun',
        language: mockLanguage,
    };

    const createDto: CreatePartsOfSpeechDto = {
        language_id: 1,
        title: 'Noun',
    };

    const updateDto = {
        name: 'Verb',
    } as UpdatePartsOfSpeechDto;

    beforeEach(() => {
        jest.clearAllMocks();

        prisma = {
            languages: {
                findUnique: jest.fn(),
            },
            parts_of_speech: {
                create: jest.fn(),
                findMany: jest.fn(),
                findUnique: jest.fn(),
                update: jest.fn(),
                delete: jest.fn(),
            },
        };

        service = new PartsOfSpeechService(
            prisma as unknown as PrismaService,
        );
    });

    // CREATE
    describe('create', () => {
        it('should create a part of speech successfully', async () => {
            prisma.languages.findUnique.mockResolvedValue(mockLanguage);
            prisma.parts_of_speech.create.mockResolvedValue(mockPartOfSpeech);

            const result = await service.create(createDto);

            expect(prisma.languages.findUnique).toHaveBeenCalledWith({
                where: { id: createDto.language_id },
            });

            expect(prisma.parts_of_speech.create).toHaveBeenCalledWith({
                data: createDto,
            });

            expect(successRes).toHaveBeenCalledWith(mockPartOfSpeech, 201);
            expect(result).toEqual({
                data: mockPartOfSpeech,
                statusCode: 201,
            });
        });

        it('should throw NotFoundException when language does not exist', async () => {
            prisma.languages.findUnique.mockResolvedValue(null);

            await expect(service.create(createDto)).rejects.toThrow(
                new NotFoundException('Til topilmadi'),
            );

            expect(prisma.parts_of_speech.create).not.toHaveBeenCalled();
        });

        it('should propagate error when language lookup fails', async () => {
            const error = new Error('Database error');

            prisma.languages.findUnique.mockRejectedValue(error);

            await expect(service.create(createDto)).rejects.toThrow(error);

            expect(prisma.parts_of_speech.create).not.toHaveBeenCalled();
        });

        it('should propagate error when create fails', async () => {
            prisma.languages.findUnique.mockResolvedValue(mockLanguage);

            const error = new Error('Create failed');
            prisma.parts_of_speech.create.mockRejectedValue(error);

            await expect(service.create(createDto)).rejects.toThrow(error);
        });
    });

    // FIND ALL
    describe('findAll', () => {
        it('should return all parts of speech with languages', async () => {
            const records = [mockPartOfSpeech];

            prisma.parts_of_speech.findMany.mockResolvedValue(records);

            const result = await service.findAll();

            expect(prisma.parts_of_speech.findMany).toHaveBeenCalledWith({
                include: {
                    language: true,
                },
                orderBy: { id: 'asc' },
            });

            expect(successRes).toHaveBeenCalledWith(records);
            expect(result).toEqual({
                data: records,
                statusCode: 200,
            });
        });

        it('should return an empty array when no records exist', async () => {
            prisma.parts_of_speech.findMany.mockResolvedValue([]);

            const result = await service.findAll();

            expect(result).toEqual({
                data: [],
                statusCode: 200,
            });
        });

        it('should propagate error when findMany fails', async () => {
            const error = new Error('Database error');

            prisma.parts_of_speech.findMany.mockRejectedValue(error);

            await expect(service.findAll()).rejects.toThrow(error);
        });
    });

    // FIND ONE
    describe('findOne', () => {
        it('should return a part of speech by id', async () => {
            prisma.parts_of_speech.findUnique.mockResolvedValue(mockPartOfSpeech);

            const result = await service.findOne(1);

            expect(prisma.parts_of_speech.findUnique).toHaveBeenCalledWith({
                where: { id: 1 },
                include: {
                    language: true,
                },
            });

            expect(successRes).toHaveBeenCalledWith(mockPartOfSpeech);
            expect(result).toEqual({
                data: mockPartOfSpeech,
                statusCode: 200,
            });
        });

        it('should throw NotFoundException when part of speech does not exist', async () => {
            prisma.parts_of_speech.findUnique.mockResolvedValue(null);

            await expect(service.findOne(999)).rejects.toThrow(
                new NotFoundException('So‘z turkumi topilmadi'),
            );
        });

        it('should propagate error when findUnique fails', async () => {
            const error = new Error('Database error');

            prisma.parts_of_speech.findUnique.mockRejectedValue(error);

            await expect(service.findOne(1)).rejects.toThrow(error);
        });
    });

    // UPDATE
    describe('update', () => {
        it('should update a part of speech successfully', async () => {
            prisma.parts_of_speech.findUnique.mockResolvedValue(mockPartOfSpeech);
            prisma.parts_of_speech.update.mockResolvedValue({
                ...mockPartOfSpeech,
                name: 'Verb',
            });

            const result = await service.update(1, updateDto);

            expect(prisma.parts_of_speech.findUnique).toHaveBeenCalledWith({
                where: { id: 1 },
            });

            expect(prisma.parts_of_speech.update).toHaveBeenCalledWith({
                where: { id: 1 },
                data: updateDto,
            });

            expect(result).toEqual({
                data: {
                    ...mockPartOfSpeech,
                    name: 'Verb',
                },
                statusCode: 200,
            });
        });

        it('should throw NotFoundException when part of speech does not exist', async () => {
            prisma.parts_of_speech.findUnique.mockResolvedValue(null);

            await expect(service.update(999, updateDto)).rejects.toThrow(
                new NotFoundException('So‘z turkumi topilmadi'),
            );

            expect(prisma.parts_of_speech.update).not.toHaveBeenCalled();
        });

        it('should validate language when language_id is provided', async () => {
            prisma.parts_of_speech.findUnique.mockResolvedValue(mockPartOfSpeech);
            prisma.languages.findUnique.mockResolvedValue(mockLanguage);

            const dto = {
                language_id: 2,
            } as UpdatePartsOfSpeechDto;

            prisma.parts_of_speech.update.mockResolvedValue({
                ...mockPartOfSpeech,
                language_id: 2,
            });

            await service.update(1, dto);

            expect(prisma.languages.findUnique).toHaveBeenCalledWith({
                where: { id: 2 },
            });

            expect(prisma.parts_of_speech.update).toHaveBeenCalledWith({
                where: { id: 1 },
                data: dto,
            });
        });

        it('should throw NotFoundException when provided language does not exist', async () => {
            prisma.parts_of_speech.findUnique.mockResolvedValue(mockPartOfSpeech);
            prisma.languages.findUnique.mockResolvedValue(null);

            const dto = {
                language_id: 999,
            } as UpdatePartsOfSpeechDto;

            await expect(service.update(1, dto)).rejects.toThrow(
                new NotFoundException('Til topilmadi'),
            );

            expect(prisma.parts_of_speech.update).not.toHaveBeenCalled();
        });

        it('should not validate language when language_id is undefined', async () => {
            prisma.parts_of_speech.findUnique.mockResolvedValue(mockPartOfSpeech);

            prisma.parts_of_speech.update.mockResolvedValue({
                ...mockPartOfSpeech,
                name: 'Verb',
            });

            await service.update(1, updateDto);

            expect(prisma.languages.findUnique).not.toHaveBeenCalled();
            expect(prisma.parts_of_speech.update).toHaveBeenCalled();
        });

        it('should propagate error when initial findUnique fails', async () => {
            const error = new Error('Database error');

            prisma.parts_of_speech.findUnique.mockRejectedValue(error);

            await expect(service.update(1, updateDto)).rejects.toThrow(error);

            expect(prisma.parts_of_speech.update).not.toHaveBeenCalled();
        });

        it('should propagate error when language lookup fails', async () => {
            prisma.parts_of_speech.findUnique.mockResolvedValue(mockPartOfSpeech);

            const error = new Error('Language lookup failed');
            prisma.languages.findUnique.mockRejectedValue(error);

            const dto = {
                language_id: 2,
            } as UpdatePartsOfSpeechDto;

            await expect(service.update(1, dto)).rejects.toThrow(error);

            expect(prisma.parts_of_speech.update).not.toHaveBeenCalled();
        });

        it('should propagate error when update fails', async () => {
            prisma.parts_of_speech.findUnique.mockResolvedValue(mockPartOfSpeech);

            const error = new Error('Update failed');
            prisma.parts_of_speech.update.mockRejectedValue(error);

            await expect(service.update(1, updateDto)).rejects.toThrow(error);
        });
    });

    // REMOVE
    describe('remove', () => {
        it('should delete a part of speech successfully', async () => {
            prisma.parts_of_speech.findUnique.mockResolvedValue(mockPartOfSpeech);
            prisma.parts_of_speech.delete.mockResolvedValue(mockPartOfSpeech);

            const result = await service.remove(1);

            expect(prisma.parts_of_speech.findUnique).toHaveBeenCalledWith({
                where: { id: 1 },
            });

            expect(prisma.parts_of_speech.delete).toHaveBeenCalledWith({
                where: { id: 1 },
            });

            expect(result).toEqual({
                data: {
                    message: "So‘z turkumi muvaffaqiyatli o‘chirildi",
                },
                statusCode: 200,
            });
        });

        it('should throw NotFoundException when part of speech does not exist', async () => {
            prisma.parts_of_speech.findUnique.mockResolvedValue(null);

            await expect(service.remove(999)).rejects.toThrow(
                new NotFoundException('So‘z turkumi topilmadi'),
            );

            expect(prisma.parts_of_speech.delete).not.toHaveBeenCalled();
        });

        it('should propagate error when findUnique fails', async () => {
            const error = new Error('Database error');

            prisma.parts_of_speech.findUnique.mockRejectedValue(error);

            await expect(service.remove(1)).rejects.toThrow(error);

            expect(prisma.parts_of_speech.delete).not.toHaveBeenCalled();
        });

        it('should propagate error when delete fails', async () => {
            prisma.parts_of_speech.findUnique.mockResolvedValue(mockPartOfSpeech);

            const error = new Error('Delete failed');
            prisma.parts_of_speech.delete.mockRejectedValue(error);

            await expect(service.remove(1)).rejects.toThrow(error);
        });
    });
});
