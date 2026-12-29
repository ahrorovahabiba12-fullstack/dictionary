import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  ParseIntPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { WordFormsService } from './word-forms.service';
import { CreateWordFormDto } from './dto/create-word-form.dto';
import { UpdateWordFormDto } from './dto/update-word-form.dto';

@ApiTags('WordForms')
@Controller('word-forms')
export class WordFormsController {
  constructor(private readonly service: WordFormsService) { }

  @Post()
  @ApiOperation({ summary: 'Create word form' })
  create(@Body() dto: CreateWordFormDto) {
    return this.service.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all word forms' })
  findAll() {
    return this.service.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get word form by ID' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update word form' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateWordFormDto,
  ) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete word form' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id);
  }
}