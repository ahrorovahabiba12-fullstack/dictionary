
import {
    BadRequestException,
    NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';
import { PronunciationsService } from './pronunciations.service';
import { CreatePronunciationDto } from './dto/create-pronunciation.dto';
import { UpdatePronunciationDto } from './dto/update-pronunciation.dto';
import { mkdir, writeFile } from 'fs/promises';
import { join } from 'path';

jest.mock('fs/promises', () => ({
    mkdir: jest.fn(),
    writeFile: jest.fn(),
}));

describe('PronunciationsService', () => {
    let service: PronunciationsService;

    const mockPrismaService = {
        pronunciations: {
            create: jest.fn(),
            findMany: jest.fn(),
            findUnique: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
        },
    };

    const mockAudioFile = {
        originalname: 'audio.mp3',
        buffer: Buffer.from('test audio'),
    };

    const mockPronunciation = {
        id: 1,
        word_id: 1,
        category_id: 1,
        value: 'hello',
        audio: null,
        word: { id: 1, value: 'hello' },
        category: { id: 1, title: 'English' },
    };

    const createDto: CreatePronunciationDto = {
        word_id: 1,
        category_id: 1,
        value: 'hello',
    };

    const updateDto: UpdatePronunciationDto = {
        value: 'updated hello',
    };

    beforeEach(() => {
        jest.clearAllMocks();

        service = new PronunciationsService(
            mockPrismaService as unknown as PrismaService,
        );

        (mkdir as jest.Mock).mockResolvedValue(undefined);
        (writeFile as jest.Mock).mockResolvedValue(undefined);
    });

    describe('create', () => {
        it('should create pronunciation without audio file', async () => {
            mockPrismaService.pronunciations.create.mockResolvedValue(
                mockPronunciation,
            );

            const result = await service.create(createDto);

            expect(result).toEqual(mockPronunciation);

            expect(mockPrismaService.pronunciations.create).toHaveBeenCalledWith({
                data: {
                    word_id: 1,
                    category_id: 1,
                    value: 'hello',
                    audio: null,
                },
                include: {
                    word: true,
                    category: true,
                },
            });

            expect(mkdir).not.toHaveBeenCalled();
            expect(writeFile).not.toHaveBeenCalled();
        });

        it('should create pronunciation with audio file', async () => {
            mockPrismaService.pronunciations.create.mockResolvedValue({
                ...mockPronunciation,
                audio: 'uploads/audio/audio.mp3',
            });

            const result = await service.create(createDto, mockAudioFile);

            expect(result.audio).toBe('uploads/audio/audio.mp3');

            expect(mkdir).toHaveBeenCalledWith(
                join(process.cwd(), 'uploads', 'audio'),
                { recursive: true },
            );

            expect(writeFile).toHaveBeenCalledWith(
                join(process.cwd(), 'uploads', 'audio', 'audio.mp3'),
                mockAudioFile.buffer,
                { flag: 'wx' },
            );

            expect(mockPrismaService.pronunciations.create).toHaveBeenCalledWith({
                data: {
                    word_id: 1,
                    category_id: 1,
                    value: 'hello',
                    audio: 'uploads/audio/audio.mp3',
                },
                include: {
                    word: true,
                    category: true,
                },
            });
        });

        it('should sanitize audio filename', async () => {
            mockPrismaService.pronunciations.create.mockResolvedValue(
                mockPronunciation,
            );

            const audioFile = {
                ...mockAudioFile,
                originalname: 'folder/subfolder/audio.mp3',
            };

            await service.create(createDto, audioFile);

            expect(writeFile).toHaveBeenCalledWith(
                join(process.cwd(), 'uploads', 'audio', 'audio.mp3'),
                audioFile.buffer,
                { flag: 'wx' },
            );
        });

        it('should throw BadRequestException when filename has no extension', async () => {
            const audioFile = {
                ...mockAudioFile,
                originalname: 'audio',
            };

            await expect(
                service.create(createDto, audioFile),
            ).rejects.toThrow(
                new BadRequestException('Audio fayl nomi noto‘g‘ri'),
            );

            expect(writeFile).not.toHaveBeenCalled();
            expect(mockPrismaService.pronunciations.create).not.toHaveBeenCalled();
        });

        it('should throw BadRequestException when filename is empty', async () => {
            const audioFile = {
                ...mockAudioFile,
                originalname: '',
            };

            await expect(
                service.create(createDto, audioFile),
            ).rejects.toThrow(BadRequestException);

            expect(writeFile).not.toHaveBeenCalled();
        });

        it('should throw BadRequestException when audio file already exists', async () => {
            const error = Object.assign(new Error('File exists'), {
                code: 'EEXIST',
            });

            (writeFile as jest.Mock).mockRejectedValue(error);

            await expect(
                service.create(createDto, mockAudioFile),
            ).rejects.toThrow(
                new BadRequestException(
                    'Bu nomdagi audio fayl allaqachon mavjud',
                ),
            );

            expect(mockPrismaService.pronunciations.create).not.toHaveBeenCalled();
        });

        it('should rethrow other file writing errors', async () => {
            const error = new Error('Permission denied');

            (writeFile as jest.Mock).mockRejectedValue(error);

            await expect(
                service.create(createDto, mockAudioFile),
            ).rejects.toThrow(error);

            expect(mockPrismaService.pronunciations.create).not.toHaveBeenCalled();
        });

        it('should rethrow Prisma create errors', async () => {
            const error = new Error('Database error');

            mockPrismaService.pronunciations.create.mockRejectedValue(error);

            await expect(
                service.create(createDto),
            ).rejects.toThrow(error);
        });
    });

    describe('findAll', () => {
        it('should return all pronunciations', async () => {
            const pronunciations = [mockPronunciation];

            mockPrismaService.pronunciations.findMany.mockResolvedValue(
                pronunciations,
            );

            const result = await service.findAll();

            expect(result).toEqual(pronunciations);

            expect(
                mockPrismaService.pronunciations.findMany,
            ).toHaveBeenCalledWith({
                include: {
                    word: true,
                    category: true,
                },
            });
        });

        it('should return an empty array when no pronunciations exist', async () => {
            mockPrismaService.pronunciations.findMany.mockResolvedValue([]);

            const result = await service.findAll();

            expect(result).toEqual([]);
        });

        it('should rethrow Prisma findMany errors', async () => {
            const error = new Error('Database error');

            mockPrismaService.pronunciations.findMany.mockRejectedValue(error);

            await expect(service.findAll()).rejects.toThrow(error);
        });
    });

    describe('findOne', () => {
        it('should return pronunciation by ID', async () => {
            mockPrismaService.pronunciations.findUnique.mockResolvedValue(
                mockPronunciation,
            );

            const result = await service.findOne(1);

            expect(result).toEqual(mockPronunciation);

            expect(
                mockPrismaService.pronunciations.findUnique,
            ).toHaveBeenCalledWith({
                where: { id: 1 },
                include: {
                    word: true,
                    category: true,
                },
            });
        });

        it('should throw NotFoundException when pronunciation does not exist', async () => {
            mockPrismaService.pronunciations.findUnique.mockResolvedValue(null);

            await expect(service.findOne(999)).rejects.toThrow(
                new NotFoundException('Pronunciation not found'),
            );
        });

        it('should rethrow Prisma findUnique errors', async () => {
            const error = new Error('Database error');

            mockPrismaService.pronunciations.findUnique.mockRejectedValue(error);

            await expect(service.findOne(1)).rejects.toThrow(error);
        });
    });

    describe('update', () => {
        it('should update pronunciation without audio file', async () => {
            mockPrismaService.pronunciations.findUnique.mockResolvedValue(
                mockPronunciation,
            );

            mockPrismaService.pronunciations.update.mockResolvedValue({
                ...mockPronunciation,
                value: 'updated hello',
            });

            const result = await service.update(1, updateDto);

            expect(result.value).toBe('updated hello');

            expect(mockPrismaService.pronunciations.update).toHaveBeenCalledWith({
                where: { id: 1 },
                data: {
                    value: 'updated hello',
                },
                include: {
                    word: true,
                    category: true,
                },
            });

            expect(mkdir).not.toHaveBeenCalled();
            expect(writeFile).not.toHaveBeenCalled();
        });

        it('should update pronunciation with audio file', async () => {
            mockPrismaService.pronunciations.findUnique.mockResolvedValue(
                mockPronunciation,
            );

            mockPrismaService.pronunciations.update.mockResolvedValue({
                ...mockPronunciation,
                audio: 'uploads/audio/audio.mp3',
            });

            const result = await service.update(
                1,
                updateDto,
                mockAudioFile,
            );

            expect(result.audio).toBe('uploads/audio/audio.mp3');

            expect(writeFile).toHaveBeenCalledWith(
                join(process.cwd(), 'uploads', 'audio', 'audio.mp3'),
                mockAudioFile.buffer,
                { flag: 'wx' },
            );

            expect(mockPrismaService.pronunciations.update).toHaveBeenCalledWith({
                where: { id: 1 },
                data: {
                    value: 'updated hello',
                    audio: 'uploads/audio/audio.mp3',
                },
                include: {
                    word: true,
                    category: true,
                },
            });
        });

        it('should sanitize audio filename during update', async () => {
            mockPrismaService.pronunciations.findUnique.mockResolvedValue(
                mockPronunciation,
            );

            mockPrismaService.pronunciations.update.mockResolvedValue(
                mockPronunciation,
            );

            const audioFile = {
                ...mockAudioFile,
                originalname: 'folder/audio.mp3',
            };

            await service.update(1, updateDto, audioFile);

            expect(writeFile).toHaveBeenCalledWith(
                join(process.cwd(), 'uploads', 'audio', 'audio.mp3'),
                audioFile.buffer,
                { flag: 'wx' },
            );
        });

        it('should throw NotFoundException when updating a missing pronunciation', async () => {
            mockPrismaService.pronunciations.findUnique.mockResolvedValue(null);

            await expect(
                service.update(999, updateDto),
            ).rejects.toThrow(NotFoundException);

            expect(mockPrismaService.pronunciations.update).not.toHaveBeenCalled();
            expect(mkdir).not.toHaveBeenCalled();
        });

        it('should throw BadRequestException when update filename has no extension', async () => {
            mockPrismaService.pronunciations.findUnique.mockResolvedValue(
                mockPronunciation,
            );

            const audioFile = {
                ...mockAudioFile,
                originalname: 'audio',
            };

            await expect(
                service.update(1, updateDto, audioFile),
            ).rejects.toThrow(BadRequestException);

            expect(writeFile).not.toHaveBeenCalled();
            expect(mockPrismaService.pronunciations.update).not.toHaveBeenCalled();
        });

        it('should throw BadRequestException when update audio file already exists', async () => {
            mockPrismaService.pronunciations.findUnique.mockResolvedValue(
                mockPronunciation,
            );

            const error = Object.assign(new Error('File exists'), {
                code: 'EEXIST',
            });

            (writeFile as jest.Mock).mockRejectedValue(error);

            await expect(
                service.update(1, updateDto, mockAudioFile),
            ).rejects.toThrow(
                new BadRequestException(
                    'Bu nomdagi audio fayl allaqachon mavjud',
                ),
            );

            expect(mockPrismaService.pronunciations.update).not.toHaveBeenCalled();
        });

        it('should rethrow other file writing errors during update', async () => {
            mockPrismaService.pronunciations.findUnique.mockResolvedValue(
                mockPronunciation,
            );

            const error = new Error('Permission denied');

            (writeFile as jest.Mock).mockRejectedValue(error);

            await expect(
                service.update(1, updateDto, mockAudioFile),
            ).rejects.toThrow(error);

            expect(mockPrismaService.pronunciations.update).not.toHaveBeenCalled();
        });

        it('should rethrow Prisma update errors', async () => {
            mockPrismaService.pronunciations.findUnique.mockResolvedValue(
                mockPronunciation,
            );

            const error = new Error('Database error');

            mockPrismaService.pronunciations.update.mockRejectedValue(error);

            await expect(
                service.update(1, updateDto),
            ).rejects.toThrow(error);
        });
    });

    describe('remove', () => {
        it('should remove pronunciation', async () => {
            mockPrismaService.pronunciations.findUnique.mockResolvedValue(
                mockPronunciation,
            );

            mockPrismaService.pronunciations.delete.mockResolvedValue(
                mockPronunciation,
            );

            const result = await service.remove(1);

            expect(result).toEqual(mockPronunciation);

            expect(
                mockPrismaService.pronunciations.delete,
            ).toHaveBeenCalledWith({
                where: { id: 1 },
            });
        });

        it('should throw NotFoundException when removing a missing pronunciation', async () => {
            mockPrismaService.pronunciations.findUnique.mockResolvedValue(null);

            await expect(service.remove(999)).rejects.toThrow(
                new NotFoundException('Pronunciation not found'),
            );

            expect(mockPrismaService.pronunciations.delete).not.toHaveBeenCalled();
        });

        it('should rethrow Prisma delete errors', async () => {
            mockPrismaService.pronunciations.findUnique.mockResolvedValue(
                mockPronunciation,
            );

            const error = new Error('Database error');

            mockPrismaService.pronunciations.delete.mockRejectedValue(error);

            await expect(service.remove(1)).rejects.toThrow(error);
        });
    });
});
