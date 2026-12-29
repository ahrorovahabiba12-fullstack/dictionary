import { Module } from '@nestjs/common';
import { MeaningPropertiesService } from './meaning-properties.service';
import { MeaningPropertiesController } from './meaning-properties.controller';

@Module({
  controllers: [MeaningPropertiesController],
  providers: [MeaningPropertiesService],
})
export class MeaningPropertiesModule { }