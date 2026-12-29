import { Module } from '@nestjs/common';
import { NotebookController } from './notebook.controller';

@Module({ controllers: [NotebookController] })
export class NotebookModule {}
