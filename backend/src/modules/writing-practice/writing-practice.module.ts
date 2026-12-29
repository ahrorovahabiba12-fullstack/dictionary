import { Module } from '@nestjs/common';
import { WritingPracticeController } from './writing-practice.controller';

@Module({ controllers: [WritingPracticeController] })
export class WritingPracticeModule {}
