import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';
import { CreateCollocationDto } from './dto/create-collocation.dto';
import { UpdateCollocationDto } from './dto/update-collocation.dto';

@Injectable()
export class CollocationsService {
  constructor(private readonly prisma: PrismaService) { }

  async create(dto: CreateCollocationDto) {
    const meaning = await this.prisma.meanings.findUnique({
      where: { id: dto.meaning_id },
    });

    if (!meaning) {
      throw new NotFoundException('Meaning not found');
    }

    return this.prisma.collocations.create({
      data: {
        meaning_id: dto.meaning_id,
        value: dto.value,
        normalized_value:
          dto.normalized_value ?? dto.value.trim().toLowerCase(),
        notes: dto.notes,
        position: dto.position ?? 1,
      },
      include: {
        meaning: true,
      },
    });
  }

  async findAll() {
    return this.prisma.collocations.findMany({
      include: {
        meaning: true,
      },
      orderBy: { position: 'asc' },
    });
  }

  async findOne(id: number) {
    const collocation = await this.prisma.collocations.findUnique({
      where: { id },
      include: { meaning: true },
    });

    if (!collocation) {
      throw new NotFoundException('Collocation not found');
    }

    return collocation;
  }

  async update(id: number, dto: UpdateCollocationDto) {
    await this.findOne(id);

    if (dto.meaning_id) {
      const meaning = await this.prisma.meanings.findUnique({
        where: { id: dto.meaning_id },
      });

      if (!meaning) {
        throw new NotFoundException('Meaning not found');
      }
    }

    return this.prisma.collocations.update({
      where: { id },
      data: {
        ...dto,
        normalized_value:
          dto.normalized_value ??
          (dto.value ? dto.value.trim().toLowerCase() : undefined),
      },
      include: { meaning: true },
    });
  }

  async remove(id: number) {
    await this.findOne(id);

    return this.prisma.collocations.delete({
      where: { id },
    });
  }
}