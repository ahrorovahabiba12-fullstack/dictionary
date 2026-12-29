import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';
import { CreateWordListDto } from './dto/create-word-list.dto';
import { UpdateWordListDto } from './dto/update-word-list.dto';

@Injectable()
export class WordListsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(createDto: CreateWordListDto, userId: number) {
    const category = await this.prisma.word_list_categories.findFirst({
      where: { id: createDto.category_id, user_id: userId },
      select: { id: true },
    });

    if (!category) {
      throw new NotFoundException('Word list category not found');
    }

    return this.prisma.$transaction(async (tx) => {
      const wordList = await tx.word_lists.create({
        data: createDto,
      });

      await tx.word_list_categories.update({
        where: { id: createDto.category_id },
        data: { list_count: { increment: 1 } },
      });

      return wordList;
    });
  }

  findAll(userId: number) {
    return this.prisma.word_lists.findMany({
      where: { category: { user_id: userId } },
      include: {
        category: true,
        wordListItems: { include: { word: true } },
      },
      orderBy: { position: 'asc' },
    });
  }

  async findOne(id: number, userId: number) {
    const wordList = await this.prisma.word_lists.findFirst({
      where: { id, category: { user_id: userId } },
      include: {
        category: true,
        wordListItems: {
          include: { word: true },
          orderBy: [{ position: 'asc' }, { word_id: 'asc' }],
        },
      },
    });

    if (!wordList) {
      throw new NotFoundException('Word list not found');
    }

    return wordList;
  }

  async update(
    id: number,
    userId: number,
    updateDto: UpdateWordListDto,
  ) {
    const existingWordList = await this.findOne(id, userId);

    if (updateDto.category_id !== undefined) {
      const category = await this.prisma.word_list_categories.findFirst({
        where: { id: updateDto.category_id, user_id: userId },
        select: { id: true },
      });

      if (!category) {
        throw new NotFoundException('Word list category not found');
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const updatedWordList = await tx.word_lists.update({
        where: { id },
        data: updateDto,
      });

      if (
        updateDto.category_id !== undefined &&
        updateDto.category_id !== existingWordList.category_id
      ) {
        await tx.word_list_categories.update({
          where: { id: existingWordList.category_id },
          data: { list_count: { decrement: 1 } },
        });

        await tx.word_list_categories.update({
          where: { id: updateDto.category_id },
          data: { list_count: { increment: 1 } },
        });
      }

      return updatedWordList;
    });
  }

  async remove(id: number, userId: number) {
    const wordList = await this.findOne(id, userId);

    return this.prisma.$transaction(async (tx) => {
      await tx.word_lists.delete({ where: { id } });

      await tx.word_list_categories.update({
        where: { id: wordList.category_id },
        data: { list_count: { decrement: 1 } },
      });

      return wordList;
    });
  }
}
