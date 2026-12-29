import { Body, Controller, Delete, Get, NotFoundException, Param, ParseIntPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { PrismaService } from '../../config/database/prisma.service';
import { AuthGuard } from '../../common/guard/jwt-auth.guard';
import { RolesGuard } from '../../common/guard/roles.guard';
import { AccessRoles } from '../../common/decorator/roles.decorator';
import { Roles } from '../../common/enum';
import { NoteDto, NoteTextDto } from './note.dto';
import { recordDailyActivity } from '../../common/utils/daily-activity';

type Authed = Request & { user: { sub: number } };

@UseGuards(AuthGuard, RolesGuard)
@AccessRoles(Roles.USER, Roles.SUPERADMIN)
@Controller('notebook')
export class NotebookController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  findAll(@Req() req: Authed) {
    return this.prisma.user_notes.findMany({
      where: { user_id: req.user.sub, word_id: { not: null } },
      include: {
        word: {
          include: {
            dictionary: { select: { id: true, title: true, source_language_id: true, target_language_id: true } },
            translations: { orderBy: { position: 'asc' } },
            meanings: {
              orderBy: { position: 'asc' },
              include: {
                translations: { orderBy: { position: 'asc' } },
                examples: { orderBy: { id: 'asc' } },
              },
            },
          },
        },
      },
      orderBy: { created_at: 'desc' },
    });
  }

  // Global ro'yxatga faqat lug'atdagi so'zlar kiradi: shaxsiy so'zlar boshqalarga ko'rinmaydi
  @Get('hard-words')
  async hardWords() {
    const groups = await this.prisma.user_notes.groupBy({
      by: ['word_id'],
      where: { is_hard: true, word_id: { not: null } },
      _count: { user_id: true },
      orderBy: { _count: { user_id: 'desc' } },
      take: 10,
    });
    const words = await this.prisma.words.findMany({ where: { id: { in: groups.map((g) => g.word_id!) } } });
    return groups.map((g) => ({ term: words.find((w) => w.id === g.word_id)?.value ?? '', users: g._count.user_id }));
  }

  // So'z oldin saqlangan bo'lsa, o'sha yozuv qaytadi
  @Post()
  async create(@Req() req: Authed, @Body() dto: NoteDto) {
    const word = await this.prisma.words.findUnique({ where: { id: dto.word_id } });
    if (!word) throw new NotFoundException('So‘z topilmadi');
    const existing = await this.prisma.user_notes.findUnique({
      where: { user_id_word_id: { user_id: req.user.sub, word_id: word.id } },
      select: { id: true },
    });
    const saved = await this.prisma.user_notes.upsert({
      where: { user_id_word_id: { user_id: req.user.sub, word_id: word.id } },
      update: {},
      create: { user_id: req.user.sub, word_id: word.id, term: word.value },
    });
    if (!existing) await recordDailyActivity(this.prisma, req.user.sub, 'words_saved');
    return saved;
  }

  @Patch(':id/note')
  async saveNote(@Req() req: Authed, @Param('id', ParseIntPipe) id: number, @Body() dto: NoteTextDto) {
    await this.own(id, req.user.sub);
    return this.prisma.user_notes.update({ where: { id }, data: { note: dto.note } });
  }

  @Patch(':id/hard')
  async toggleHard(@Req() req: Authed, @Param('id', ParseIntPipe) id: number) {
    const item = await this.own(id, req.user.sub);
    return this.prisma.user_notes.update({ where: { id }, data: { is_hard: !item.is_hard } });
  }

  @Delete(':id')
  async remove(@Req() req: Authed, @Param('id', ParseIntPipe) id: number) {
    const item = await this.own(id, req.user.sub);
    if (item.word_id !== null) {
      await this.prisma.vocabularyReview.deleteMany({
        where: { user_id: req.user.sub, word_id: item.word_id, source: 'NOTEBOOK' },
      });
    }
    return this.prisma.user_notes.delete({ where: { id } });
  }

  private async own(id: number, user_id: number) {
    const item = await this.prisma.user_notes.findFirst({ where: { id, user_id } });
    if (!item) throw new NotFoundException('Topilmadi');
    return item;
  }
}
