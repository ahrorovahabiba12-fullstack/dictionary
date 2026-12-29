
import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';
import { NotebookController } from './notebook.controller';
import { NoteDto, NoteTextDto } from './note.dto';

describe('NotebookController', () => {
    let controller: NotebookController;

    const mockPrisma = {
        user_notes: {
            findMany: jest.fn(),
            groupBy: jest.fn(),
            upsert: jest.fn(),
            findFirst: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
        },
        words: {
            findUnique: jest.fn(),
            findMany: jest.fn(),
        },
    };

    const userId = 1;
    const noteId = 10;

    const request = {
        user: { sub: userId },
    } as Parameters<NotebookController['findAll']>[0];

    const word = {
        id: 5,
        value: 'Apple',
    };

    const noteItem = {
        id: noteId,
        user_id: userId,
        word_id: word.id,
        term: word.value,
        note: 'Learn this word',
        is_hard: false,
    };

    beforeEach(() => {
        jest.clearAllMocks();

        controller = new NotebookController(
            mockPrisma as unknown as PrismaService,
        );
    });

    // FIND ALL
    describe('findAll', () => {
        it('should return all notes belonging to the current user', async () => {
            const notes = [noteItem];

            mockPrisma.user_notes.findMany.mockResolvedValue(notes);

            const result = await controller.findAll(request);

            expect(mockPrisma.user_notes.findMany).toHaveBeenCalledWith({
                where: {
                    user_id: userId,
                    word_id: { not: null },
                },
                include: {
                    word: {
                        include: { translations: true },
                    },
                },
                orderBy: { created_at: 'desc' },
            });

            expect(result).toEqual(notes);
        });

        it('should return an empty array when no notes exist', async () => {
            mockPrisma.user_notes.findMany.mockResolvedValue([]);

            const result = await controller.findAll(request);

            expect(result).toEqual([]);
        });

        it('should propagate database errors', async () => {
            const error = new Error('Database error');

            mockPrisma.user_notes.findMany.mockRejectedValue(error);

            await expect(controller.findAll(request)).rejects.toThrow(error);
        });
    });

    // HARD WORDS
    describe('hardWords', () => {
        it('should return hard words ordered by the number of users', async () => {
            const groups = [
                {
                    word_id: 5,
                    _count: { user_id: 10 },
                },
                {
                    word_id: 6,
                    _count: { user_id: 7 },
                },
            ];

            const words = [
                { id: 5, value: 'Apple' },
                { id: 6, value: 'Book' },
            ];

            mockPrisma.user_notes.groupBy.mockResolvedValue(groups);
            mockPrisma.words.findMany.mockResolvedValue(words);

            const result = await controller.hardWords();

            expect(mockPrisma.user_notes.groupBy).toHaveBeenCalledWith({
                by: ['word_id'],
                where: {
                    is_hard: true,
                    word_id: { not: null },
                },
                _count: { user_id: true },
                orderBy: {
                    _count: { user_id: 'desc' },
                },
                take: 10,
            });

            expect(mockPrisma.words.findMany).toHaveBeenCalledWith({
                where: {
                    id: { in: [5, 6] },
                },
            });

            expect(result).toEqual([
                { term: 'Apple', users: 10 },
                { term: 'Book', users: 7 },
            ]);
        });

        it('should return an empty array when there are no hard words', async () => {
            mockPrisma.user_notes.groupBy.mockResolvedValue([]);
            mockPrisma.words.findMany.mockResolvedValue([]);

            const result = await controller.hardWords();

            expect(mockPrisma.words.findMany).toHaveBeenCalledWith({
                where: { id: { in: [] } },
            });

            expect(result).toEqual([]);
        });

        it('should return an empty term when a grouped word is not found', async () => {
            mockPrisma.user_notes.groupBy.mockResolvedValue([
                {
                    word_id: 99,
                    _count: { user_id: 3 },
                },
            ]);

            mockPrisma.words.findMany.mockResolvedValue([]);

            const result = await controller.hardWords();

            expect(result).toEqual([
                { term: '', users: 3 },
            ]);
        });

        it('should propagate groupBy errors', async () => {
            const error = new Error('Group query failed');

            mockPrisma.user_notes.groupBy.mockRejectedValue(error);

            await expect(controller.hardWords()).rejects.toThrow(error);

            expect(mockPrisma.words.findMany).not.toHaveBeenCalled();
        });

        it('should propagate words query errors', async () => {
            const error = new Error('Words query failed');

            mockPrisma.user_notes.groupBy.mockResolvedValue([
                {
                    word_id: 5,
                    _count: { user_id: 2 },
                },
            ]);

            mockPrisma.words.findMany.mockRejectedValue(error);

            await expect(controller.hardWords()).rejects.toThrow(error);
        });
    });

    // CREATE
    describe('create', () => {
        const dto: NoteDto = {
            word_id: word.id,
        };

        it('should create a note for an existing word', async () => {
            mockPrisma.words.findUnique.mockResolvedValue(word);
            mockPrisma.user_notes.upsert.mockResolvedValue(noteItem);

            const result = await controller.create(request, dto);

            expect(mockPrisma.words.findUnique).toHaveBeenCalledWith({
                where: { id: dto.word_id },
            });

            expect(mockPrisma.user_notes.upsert).toHaveBeenCalledWith({
                where: {
                    user_id_word_id: {
                        user_id: userId,
                        word_id: word.id,
                    },
                },
                update: {},
                create: {
                    user_id: userId,
                    word_id: word.id,
                    term: word.value,
                },
            });

            expect(result).toEqual(noteItem);
        });

        it('should throw NotFoundException when word does not exist', async () => {
            mockPrisma.words.findUnique.mockResolvedValue(null);

            await expect(
                controller.create(request, dto),
            ).rejects.toThrow(
                new NotFoundException('So‘z topilmadi'),
            );

            expect(mockPrisma.user_notes.upsert).not.toHaveBeenCalled();
        });

        it('should propagate word lookup errors', async () => {
            const error = new Error('Word lookup failed');

            mockPrisma.words.findUnique.mockRejectedValue(error);

            await expect(
                controller.create(request, dto),
            ).rejects.toThrow(error);
        });

        it('should propagate upsert errors', async () => {
            const error = new Error('Upsert failed');

            mockPrisma.words.findUnique.mockResolvedValue(word);
            mockPrisma.user_notes.upsert.mockRejectedValue(error);

            await expect(
                controller.create(request, dto),
            ).rejects.toThrow(error);
        });
    });

    // SAVE NOTE
    describe('saveNote', () => {
        const dto: NoteTextDto = {
            note: 'Important word',
        };

        it('should save note text when the note belongs to the user', async () => {
            const updatedNote = {
                ...noteItem,
                note: dto.note,
            };

            mockPrisma.user_notes.findFirst.mockResolvedValue(noteItem);
            mockPrisma.user_notes.update.mockResolvedValue(updatedNote);

            const result = await controller.saveNote(
                request,
                noteId,
                dto,
            );

            expect(mockPrisma.user_notes.findFirst).toHaveBeenCalledWith({
                where: {
                    id: noteId,
                    user_id: userId,
                },
            });

            expect(mockPrisma.user_notes.update).toHaveBeenCalledWith({
                where: { id: noteId },
                data: { note: dto.note },
            });

            expect(result).toEqual(updatedNote);
        });

        it('should throw NotFoundException when note does not belong to user', async () => {
            mockPrisma.user_notes.findFirst.mockResolvedValue(null);

            await expect(
                controller.saveNote(request, noteId, dto),
            ).rejects.toThrow(
                new NotFoundException('Topilmadi'),
            );

            expect(mockPrisma.user_notes.update).not.toHaveBeenCalled();
        });

        it('should propagate note lookup errors', async () => {
            const error = new Error('Note lookup failed');

            mockPrisma.user_notes.findFirst.mockRejectedValue(error);

            await expect(
                controller.saveNote(request, noteId, dto),
            ).rejects.toThrow(error);
        });

        it('should propagate note update errors', async () => {
            const error = new Error('Note update failed');

            mockPrisma.user_notes.findFirst.mockResolvedValue(noteItem);
            mockPrisma.user_notes.update.mockRejectedValue(error);

            await expect(
                controller.saveNote(request, noteId, dto),
            ).rejects.toThrow(error);
        });
    });

    // TOGGLE HARD
    describe('toggleHard', () => {
        it('should mark a note as hard when is_hard is false', async () => {
            mockPrisma.user_notes.findFirst.mockResolvedValue({
                ...noteItem,
                is_hard: false,
            });

            mockPrisma.user_notes.update.mockResolvedValue({
                ...noteItem,
                is_hard: true,
            });

            const result = await controller.toggleHard(request, noteId);

            expect(mockPrisma.user_notes.update).toHaveBeenCalledWith({
                where: { id: noteId },
                data: { is_hard: true },
            });

            expect(result.is_hard).toBe(true);
        });

        it('should unmark a note as hard when is_hard is true', async () => {
            mockPrisma.user_notes.findFirst.mockResolvedValue({
                ...noteItem,
                is_hard: true,
            });

            mockPrisma.user_notes.update.mockResolvedValue({
                ...noteItem,
                is_hard: false,
            });

            const result = await controller.toggleHard(request, noteId);

            expect(mockPrisma.user_notes.update).toHaveBeenCalledWith({
                where: { id: noteId },
                data: { is_hard: false },
            });

            expect(result.is_hard).toBe(false);
        });

        it('should throw NotFoundException when note does not exist', async () => {
            mockPrisma.user_notes.findFirst.mockResolvedValue(null);

            await expect(
                controller.toggleHard(request, noteId),
            ).rejects.toThrow(
                new NotFoundException('Topilmadi'),
            );

            expect(mockPrisma.user_notes.update).not.toHaveBeenCalled();
        });

        it('should propagate note lookup errors', async () => {
            const error = new Error('Note lookup failed');

            mockPrisma.user_notes.findFirst.mockRejectedValue(error);

            await expect(
                controller.toggleHard(request, noteId),
            ).rejects.toThrow(error);
        });

        it('should propagate note update errors', async () => {
            const error = new Error('Toggle failed');

            mockPrisma.user_notes.findFirst.mockResolvedValue(noteItem);
            mockPrisma.user_notes.update.mockRejectedValue(error);

            await expect(
                controller.toggleHard(request, noteId),
            ).rejects.toThrow(error);
        });
    });

    // REMOVE
    describe('remove', () => {
        it('should delete a note belonging to the user', async () => {
            mockPrisma.user_notes.findFirst.mockResolvedValue(noteItem);
            mockPrisma.user_notes.delete.mockResolvedValue(noteItem);

            const result = await controller.remove(request, noteId);

            expect(mockPrisma.user_notes.findFirst).toHaveBeenCalledWith({
                where: {
                    id: noteId,
                    user_id: userId,
                },
            });

            expect(mockPrisma.user_notes.delete).toHaveBeenCalledWith({
                where: { id: noteId },
            });

            expect(result).toEqual(noteItem);
        });

        it('should throw NotFoundException when note does not belong to user', async () => {
            mockPrisma.user_notes.findFirst.mockResolvedValue(null);

            await expect(
                controller.remove(request, noteId),
            ).rejects.toThrow(
                new NotFoundException('Topilmadi'),
            );

            expect(mockPrisma.user_notes.delete).not.toHaveBeenCalled();
        });

        it('should propagate note lookup errors', async () => {
            const error = new Error('Note lookup failed');

            mockPrisma.user_notes.findFirst.mockRejectedValue(error);

            await expect(
                controller.remove(request, noteId),
            ).rejects.toThrow(error);
        });

        it('should propagate delete errors', async () => {
            const error = new Error('Delete failed');

            mockPrisma.user_notes.findFirst.mockResolvedValue(noteItem);
            mockPrisma.user_notes.delete.mockRejectedValue(error);

            await expect(
                controller.remove(request, noteId),
            ).rejects.toThrow(error);
        });
    });
});
