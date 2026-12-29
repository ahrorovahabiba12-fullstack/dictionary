import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';
import { CreateWordFormDto } from './dto/create-word-form.dto';
import { UpdateWordFormDto } from './dto/update-word-form.dto';

@Injectable()
export class WordFormsService {
  constructor(private readonly prisma: PrismaService) { }

  async create(dto: CreateWordFormDto) {
    const word = await this.prisma.words.findUnique({
      where: { id: dto.word_id },
    });

    if (!word) {
      throw new NotFoundException('Word not found');
    }

    try {
      return await this.prisma.word_forms.create({
        data: dto,
        include: { word: true },
      });
    } catch (error: any) {
      if (error.code === 'P2002') {
        throw new ConflictException('This word form already exists');
      }
      throw error;
    }
  }

  async findAll() {
    return this.prisma.word_forms.findMany({
      include: { word: true },
      orderBy: { id: 'asc' },
    });
  }

  async findOne(id: number) {
    const wordForm = await this.prisma.word_forms.findUnique({
      where: { id },
      include: { word: true },
    });

    if (!wordForm) {
      throw new NotFoundException('Word form not found');
    }

    return wordForm;
  }

  async update(id: number, dto: UpdateWordFormDto) {
    await this.findOne(id);

    if (dto.word_id) {
      const word = await this.prisma.words.findUnique({
        where: { id: dto.word_id },
      });

      if (!word) {
        throw new NotFoundException('Word not found');
      }
    }

    try {
      return await this.prisma.word_forms.update({
        where: { id },
        data: dto,
        include: { word: true },
      });
    } catch (error: any) {
      if (error.code === 'P2002') {
        throw new ConflictException('This word form already exists');
      }
      throw error;
    }
  }

  async remove(id: number) {
    await this.findOne(id);

    return this.prisma.word_forms.delete({
      where: { id },
    });
  }
}