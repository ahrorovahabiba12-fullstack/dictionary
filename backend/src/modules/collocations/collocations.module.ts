import { Module } from '@nestjs/common';
import { CollocationsService } from './collocations.service';
import { CollocationsController } from './collocations.controller';

@Module({
  controllers: [CollocationsController],
  providers: [CollocationsService],
  exports: [CollocationsService],
})
export class CollocationsModule { }