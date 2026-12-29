import { Module } from '@nestjs/common';
import { WordFormsService } from './word-forms.service';
import { WordFormsController } from './word-forms.controller';

@Module({
  controllers: [WordFormsController],
  providers: [WordFormsService],
  exports: [WordFormsService],
})
export class WordFormsModule { }