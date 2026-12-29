import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';
import { CreateMeaningPropertyDto } from './dto/create-meaning-property.dto';
import { UpdateMeaningPropertyDto } from './dto/update-meaning-property.dto';

@Injectable()
export class MeaningPropertiesService {
  constructor(private prisma: PrismaService) { }

  async create(dto: CreateMeaningPropertyDto) {
    const meaning = await this.prisma.meanings.findUnique({
      where: { id: dto.meaning_id },
    });

    if (!meaning) throw new NotFoundException('Meaning not found');

    const property = await this.prisma.properties.findUnique({
      where: { id: dto.property_id },
    });

    if (!property) throw new NotFoundException('Property not found');

    try {
      return await this.prisma.meaning_properties.create({
        data: dto,
        include: {
          meaning: true,
          property: { include: { category: true } },
        },
      });
    } catch {
      throw new ConflictException('Meaning property already exists');
    }
  }

  async findAll() {
    return this.prisma.meaning_properties.findMany({
      include: {
        meaning: true,
        property: { include: { category: true } },
      },
    });
  }

  async findOne(meaning_id: number, property_id: number) {
    const item = await this.prisma.meaning_properties.findUnique({
      where: {
        meaning_id_property_id: { meaning_id, property_id },
      },
      include: {
        meaning: true,
        property: { include: { category: true } },
      },
    });

    if (!item) throw new NotFoundException('Meaning property not found');

    return item;
  }

  async update(
    meaning_id: number,
    property_id: number,
    dto: UpdateMeaningPropertyDto,
  ) {
    await this.findOne(meaning_id, property_id);

    const newMeaningId = dto.meaning_id ?? meaning_id;
    const newPropertyId = dto.property_id ?? property_id;

    return this.prisma.meaning_properties.update({
      where: {
        meaning_id_property_id: { meaning_id, property_id },
      },
      data: {
        meaning_id: newMeaningId,
        property_id: newPropertyId,
      },
    });
  }

  async remove(meaning_id: number, property_id: number) {
    await this.findOne(meaning_id, property_id);

    return this.prisma.meaning_properties.delete({
      where: {
        meaning_id_property_id: { meaning_id, property_id },
      },
    });
  }
}