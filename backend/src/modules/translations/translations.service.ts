import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service'
import { CreateTranslationDto } from './dto/create-translation.dto';
import { UpdateTranslationDto } from './dto/update-translation.dto';

@Injectable()
export class TranslationsService {
  constructor(private readonly prisma: PrismaService) { }

  create(createTranslationDto: CreateTranslationDto) {
    return this.prisma.translations.create({
      data: createTranslationDto,
    });
  }

  findAll() {
    return this.prisma.translations.findMany({
      include: {
        dictionary: true,
        word: true,
        meaning: true,
      },
    });
  }

  async findOne(id: number) {
    const translation = await this.prisma.translations.findUnique({
      where: { id },
      include: {
        dictionary: true,
        word: true,
        meaning: true,
      },
    });

    if (!translation) {
      throw new NotFoundException('Translation not found');
    }

    return translation;
  }

  async update(id: number, updateTranslationDto: UpdateTranslationDto) {
    await this.findOne(id);

    return this.prisma.translations.update({
      where: { id },
      data: updateTranslationDto,
    });
  }

  async remove(id: number) {
    await this.findOne(id);

    return this.prisma.translations.delete({
      where: { id },
    });
  }
}