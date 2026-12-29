import { Module } from '@nestjs/common';
import { MeaningRelationsService } from './meaning-relations.service';
import { MeaningRelationsController } from './meaning-relations.controller';
import { PrismaService } from '../../config/database/prisma.service';

@Module({
  controllers: [MeaningRelationsController],
  providers: [MeaningRelationsService, PrismaService],
  exports: [MeaningRelationsService],
})
export class MeaningRelationsModule {}