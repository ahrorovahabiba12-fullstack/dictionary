import {
    Body,
    Controller,
    Get,
    Module,
    Post,
    Param,
    ParseIntPipe,
    Req,
    UseGuards,
    BadRequestException,
} from '@nestjs/common';
import { IsBoolean, IsInt, Min } from 'class-validator';
import type { Request } from 'express';

import { PrismaService } from '../../config/database/prisma.service';
import { AuthGuard } from '../../common/guard/jwt-auth.guard';
import { RolesGuard } from '../../common/guard/roles.guard';
import { AccessRoles } from '../../common/decorator/roles.decorator';
import { Roles } from '../../common/enum';
import { recordDailyActivity } from '../../common/utils/daily-activity';

export class AnswerDto {
    @IsInt()
    @Min(1)
    word_id!: number;

    @IsBoolean()
    correct!: boolean;
}

type Authed = Request & {
    user: { sub: number };
};


const ladder = ['new', 'learning', 'mastered'] as const;

@UseGuards(AuthGuard, RolesGuard)
@AccessRoles(Roles.USER, Roles.SUPERADMIN)
@Controller('progress')
export class ProgressController {
    constructor(private readonly prisma: PrismaService) { }

    // Foydalanuvchining barcha learning progress ma'lumotlari
    @Get()
    async mine(@Req() req: Authed) {
        return this.prisma.user_word_progress.findMany({
            where: {
                user_id: req.user.sub,
            },
            include: {
                word: {
                    select: {
                        id: true,
                        value: true,
                        meanings: {
                            select: {
                                id: true,
                                value: true,
                            },
                        },
                    },
                },
            },
            orderBy: {
                word_id: 'desc',
            },
        });
    }

    // Learning status statistikasi
    @Get('statistics')
    async statistics(@Req() req: Authed) {
        const user_id = req.user.sub;

        const [total, statuses] = await Promise.all([
            this.prisma.user_word_progress.count({
                where: { user_id },
            }),
            this.prisma.user_word_progress.groupBy({
                by: ['status'],
                where: { user_id },
                _count: {
                    status: true,
                },
            }),
        ]);

        const counts = {
            new: 0,
            learning: 0,
            mastered: 0,
        };

        statuses.forEach((item) => {
            counts[item.status] = item._count.status;
        });

        return {
            total,
            ...counts,
            progress: total
                ? Math.round((counts.mastered / total) * 100)
                : 0,
        };
    }


    // Kengaytirilgan statistika va gamification ko'rsatkichlari.
    // XP mavjud progress va notebook ma'lumotlaridan deterministik hisoblanadi,
    // shuning uchun alohida XP jadvali yoki qo'shimcha migration talab qilmaydi.
    @Get('overview')
    async overview(@Req() req: Authed) {
        const user_id = req.user.sub;
        const [progressRows, notes, totalWords] = await Promise.all([
            this.prisma.user_word_progress.findMany({
                where: { user_id },
                select: { status: true },
            }),
            this.prisma.user_notes.findMany({
                where: { user_id },
                select: { created_at: true, is_hard: true },
            }),
            this.prisma.user_word_progress.count({ where: { user_id } }),
        ]);

        const counts = { new: 0, learning: 0, mastered: 0 };
        progressRows.forEach(({ status }) => { counts[status] += 1; });

        const xp = counts.learning * 10 + counts.mastered * 25 + notes.length * 5;
        const level = Math.floor(xp / 100) + 1;
        const levelXp = xp % 100;
        const today = new Date();
        const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
        const dayMs = 24 * 60 * 60 * 1000;
        const dailyGoal = 5;
        const todayCount = notes.filter((note) => new Date(note.created_at) >= startOfToday).length;
        const activity = Array.from({ length: 30 }, (_, index) => {
            const date = new Date(startOfToday.getTime() - (29 - index) * dayMs);
            const next = new Date(date.getTime() + dayMs);
            const count = notes.filter((note) => {
                const created = new Date(note.created_at);
                return created >= date && created < next;
            }).length;
            return { date: date.toISOString().slice(0, 10), count };
        });

        const achievements = [
            { id: 'first-word', title: 'First steps', description: 'Notebookga birinchi so‘zni qo‘shing', unlocked: notes.length >= 1 },
            { id: 'word-collector', title: 'Word collector', description: '10 ta so‘z saqlang', unlocked: notes.length >= 10 },
            { id: 'learning-five', title: 'Getting started', description: '5 ta so‘zni o‘rganish bosqichiga olib chiqing', unlocked: counts.learning + counts.mastered >= 5 },
            { id: 'master-ten', title: 'Word master', description: '10 ta so‘zni mukammal o‘rganing', unlocked: counts.mastered >= 10 },
            { id: 'daily-goal', title: 'Daily goal', description: 'Bir kunda 5 ta so‘z qo‘shing', unlocked: todayCount >= dailyGoal },
        ];

        return {
            words: { total: totalWords, ...counts },
            xp,
            level,
            levelXp,
            xpToNextLevel: 100 - levelXp,
            dailyGoal: { target: dailyGoal, completed: todayCount, percent: Math.min(100, Math.round((todayCount / dailyGoal) * 100)) },
            achievements,
            activity,
            hardWords: notes.filter((note) => note.is_hard).length,
        };
    }

    // Global XP reytingi. Faqat username va o'yin uchun kerakli XP ko'rsatiladi.
    @Get('leaderboard')
    async leaderboard() {
        const users = await this.prisma.users.findMany({
            where: { is_active: true, deleted_at: null },
            select: {
                id: true,
                username: true,
                userWordProgresses: { select: { status: true } },
                notes: { select: { id: true } },
            },
        });

        return users.map((user) => {
            const learning = user.userWordProgresses.filter((row) => row.status === 'learning').length;
            const mastered = user.userWordProgresses.filter((row) => row.status === 'mastered').length;
            const xp = learning * 10 + mastered * 25 + user.notes.length * 5;
            return { id: user.id, username: user.username, xp, level: Math.floor(xp / 100) + 1 };
        }).sort((a, b) => b.xp - a.xp).slice(0, 10)
            .map((row, index) => ({ rank: index + 1, ...row }));
    }

    // Quiz javobiga qarab statusni o'zgartirish
    @Post('answer')
    async answer(
        @Req() req: Authed,
        @Body() { word_id, correct }: AnswerDto,
    ) {
        const key = {
            user_id: req.user.sub,
            word_id,
        };

        const word = await this.prisma.words.findUnique({
            where: { id: word_id },
            select: { id: true },
        });

        if (!word) {
            throw new BadRequestException('Word not found');
        }

        const old = await this.prisma.user_word_progress.findUnique({
            where: {
                user_id_word_id: key,
            },
        });

        const current = old?.status ?? 'new';
        const step =
            ladder.indexOf(current) + (correct ? 1 : -1);

        const status =
            ladder[Math.max(0, Math.min(2, step))];

        const saved = await this.prisma.user_word_progress.upsert({
            where: {
                user_id_word_id: key,
            },
            create: {
                ...key,
                status,
            },
            update: {
                status,
            },
        });
        await recordDailyActivity(this.prisma, req.user.sub, 'quiz_answers');
        return saved;
    }
}

@Module({
    controllers: [ProgressController],
})
export class ProgressModule { }
