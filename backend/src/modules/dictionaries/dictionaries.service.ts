import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateDictionaryDto } from './dto/create-dictionary.dto';
import { UpdateDictionaryDto } from './dto/update-dictionary.dto';
import { PrismaService } from '../../config/database/prisma.service';
import { successRes } from '../../common/helper/success-response';

@Injectable()
export class DictionariesService {
  constructor(private readonly prisma: PrismaService) { }

  async create(createDictionaryDto: CreateDictionaryDto) {
    const dictionary = await this.prisma.dictionaries.create({
      data: {
        title: createDictionaryDto.title,
        description: createDictionaryDto.description,
        source_language_id: createDictionaryDto.source_language_id,
        target_language_id: createDictionaryDto.target_language_id,
      },
    });

    return successRes(dictionary, 201);
  }

  async findAll() {
    const dictionaries = await this.prisma.dictionaries.findMany({ include: { _count: { select: { words: true } }, source_language: true, target_language: true } });

    // word_count ustuni yangilanmaydi, shuning uchun so'zlar bazadan sanaladi
    return successRes(dictionaries.map(({ _count, ...item }) => ({ ...item, word_count: _count.words })));
  }

  async findOne(id: number) {
    const dictionary = await this.prisma.dictionaries.findUnique({
      where: { id },
    });

    if (!dictionary) {
      throw new NotFoundException('Lug‘at topilmadi');
    }

    return successRes(dictionary);
  }

  async update(id: number, updateDictionaryDto: UpdateDictionaryDto) {
    await this.findOne(id);

    const dictionary = await this.prisma.dictionaries.update({
      where: { id },
      data: updateDictionaryDto,
    });

    return successRes(dictionary);
  }

  async remove(id: number) {
    await this.findOne(id);

    const dictionary = await this.prisma.dictionaries.delete({
      where: { id },
    });

    return successRes(dictionary);
  }
}