import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';
import { CreateMeaningRelationDto } from './dto/create-meaning-relation.dto';
import { UpdateMeaningRelationDto } from './dto/update-meaning-relation.dto';

@Injectable()
export class MeaningRelationsService {
  constructor(private readonly prisma: PrismaService) { }

  async create(dto: CreateMeaningRelationDto) {
    if (dto.source_meaning_id === dto.target_meaning_id) {
      throw new BadRequestException('Meaning cannot be related to itself');
    }

    const [source, target] = await Promise.all([
      this.prisma.meanings.findUnique({
        where: { id: dto.source_meaning_id },
      }),
      this.prisma.meanings.findUnique({
        where: { id: dto.target_meaning_id },
      }),
    ]);

    if (!source || !target) {
      throw new NotFoundException('Source or target meaning not found');
    }

    try {
      return await this.prisma.meaning_relations.create({
        data: {
          source_meaning_id: dto.source_meaning_id,
          target_meaning_id: dto.target_meaning_id,
          relation_type: dto.relation_type as any,
        },
        include: {
          source_meaning: true,
          target_meaning: true,
        },
      });
    } catch (error: any) {
      if (error.code === 'P2002') {
        throw new ConflictException('This relation already exists');
      }
      throw error;
    }
  }

  async findAll() {
    return this.prisma.meaning_relations.findMany({
      include: {
        source_meaning: true,
        target_meaning: true,
      },
      orderBy: {
        source_meaning_id: 'asc',
      },
    });
  }

  async findOne(
    sourceId: number,
    targetId: number,
    relationType: string,
  ) {
    const relation = await this.prisma.meaning_relations.findFirst({
      where: {
        source_meaning_id: sourceId,
        target_meaning_id: targetId,
        relation_type: relationType as any,
      },
      include: {
        source_meaning: true,
        target_meaning: true,
      },
    });

    if (!relation) {
      throw new NotFoundException('Meaning relation not found');
    }

    return relation;
  }

  async update(
    sourceId: number,
    targetId: number,
    relationType: string,
    dto: UpdateMeaningRelationDto,
  ) {
    await this.findOne(sourceId, targetId, relationType);

    const newSourceId = dto.source_meaning_id ?? sourceId;
    const newTargetId = dto.target_meaning_id ?? targetId;
    const newRelationType = dto.relation_type ?? relationType;

    if (newSourceId === newTargetId) {
      throw new BadRequestException('Meaning cannot be related to itself');
    }

    return this.prisma.meaning_relations.update({
      where: {
        source_meaning_id_target_meaning_id_relation_type: {
          source_meaning_id: sourceId,
          target_meaning_id: targetId,
          relation_type: relationType as any,
        },
      },
      data: {
        source_meaning_id: newSourceId,
        target_meaning_id: newTargetId,
        relation_type: newRelationType as any,
      },
      include: {
        source_meaning: true,
        target_meaning: true,
      },
    });
  }

  async remove(
    sourceId: number,
    targetId: number,
    relationType: string,
  ) {
    await this.findOne(sourceId, targetId, relationType);

    return this.prisma.meaning_relations.delete({
      where: {
        source_meaning_id_target_meaning_id_relation_type: {
          source_meaning_id: sourceId,
          target_meaning_id: targetId,
          relation_type: relationType as any,
        },
      },
    });
  }
}