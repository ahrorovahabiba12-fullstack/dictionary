import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';
import { CreateWordListItemDto } from './dto/create-word-list-item.dto';

@Injectable()
export class WordListItemsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(createDto: CreateWordListItemDto, userId: number) {
    const wordList = await this.prisma.word_lists.findFirst({
      where: {
        id: createDto.word_list_id,
        category: { user_id: userId },
      },
      select: { category_id: true },
    });

    if (!wordList) {
      throw new NotFoundException('Word list not found');
    }

    const word = await this.prisma.words.findUnique({
      where: { id: createDto.word_id },
      select: { id: true },
    });

    if (!word) {
      throw new NotFoundException('Word not found');
    }

    return this.prisma.$transaction(async (tx) => {
      const existingItem = await tx.word_list_items.findUnique({
        where: {
          word_list_id_word_id: {
            word_list_id: createDto.word_list_id,
            word_id: createDto.word_id,
          },
        },
      });

      if (existingItem) {
        throw new ConflictException(
          'This word already exists in this list',
        );
      }

      const wordListItem = await tx.word_list_items.create({
        data: createDto,
      });

      await tx.word_lists.update({
        where: { id: createDto.word_list_id },
        data: { word_count: { increment: 1 } },
      });

      await tx.word_list_categories.update({
        where: { id: wordList.category_id },
        data: { word_count: { increment: 1 } },
      });

      return wordListItem;
    });
  }

  findAll(userId: number) {
    return this.prisma.word_list_items.findMany({
      where: { word_list: { category: { user_id: userId } } },
      include: {
        word_list: true,
        word: true,
      },
    });
  }

  async findOne(
    word_list_id: number,
    word_id: number,
    userId: number,
  ) {
    const wordListItem = await this.prisma.word_list_items.findFirst({
      where: {
        word_list_id,
        word_id,
        word_list: { category: { user_id: userId } },
      },
      include: {
        word_list: true,
        word: true,
      },
    });

    if (!wordListItem) {
      throw new NotFoundException('Word list item not found');
    }

    return wordListItem;
  }

  async remove(
    word_list_id: number,
    word_id: number,
    userId: number,
  ) {
    const wordListItem = await this.findOne(
      word_list_id,
      word_id,
      userId,
    );

    return this.prisma.$transaction(async (tx) => {
      await tx.word_list_items.delete({
        where: {
          word_list_id_word_id: { word_list_id, word_id },
        },
      });

      await tx.word_lists.update({
        where: { id: word_list_id },
        data: { word_count: { decrement: 1 } },
      });

      await tx.word_list_categories.update({
        where: { id: wordListItem.word_list.category_id },
        data: { word_count: { decrement: 1 } },
      });

      return wordListItem;
    });
  }
}
