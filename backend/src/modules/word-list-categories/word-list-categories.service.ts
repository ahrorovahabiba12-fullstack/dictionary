import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';
import { CreateWordListCategoryDto } from './dto/create-word-list-category.dto';
import { UpdateWordListCategoryDto } from './dto/update-word-list-category.dto';

@Injectable()
export class WordListCategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  create(createDto: CreateWordListCategoryDto & { user_id: number }) {
    return this.prisma.word_list_categories.create({
      data: createDto,
    });
  }

  findAll(userId: number) {
    return this.prisma.word_list_categories.findMany({
      where: { user_id: userId },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            first_name: true,
            last_name: true,
            profile_image: true,
          },
        },
        dictionary: true,
        parent: true,
        children: true,
        wordLists: true,
      },
      orderBy: { position: 'asc' },
    });
  }

  async findOne(id: number, userId: number) {
    const category = await this.prisma.word_list_categories.findFirst({
      where: { id, user_id: userId },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            first_name: true,
            last_name: true,
            profile_image: true,
          },
        },
        dictionary: true,
        parent: true,
        children: true,
        wordLists: true,
      },
    });

    if (!category) {
      throw new NotFoundException('Word list category not found');
    }

    return category;
  }

  async update(
    id: number,
    userId: number,
    updateDto: UpdateWordListCategoryDto,
  ) {
    await this.findOne(id, userId);

    if (updateDto.parent_id !== undefined && updateDto.parent_id !== null) {
      const parent = await this.prisma.word_list_categories.findFirst({
        where: { id: updateDto.parent_id, user_id: userId },
        select: { id: true },
      });

      if (!parent) {
        throw new NotFoundException('Parent category not found');
      }
    }

    const { user_id: _userId, ...data } = updateDto;

    return this.prisma.word_list_categories.update({
      where: { id },
      data,
    });
  }

  async remove(id: number, userId: number) {
    await this.findOne(id, userId);

    return this.prisma.word_list_categories.delete({
      where: { id },
    });
  }
}
