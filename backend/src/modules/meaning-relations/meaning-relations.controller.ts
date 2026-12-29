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
import { MeaningRelationsService } from './meaning-relations.service';
import { CreateMeaningRelationDto } from './dto/create-meaning-relation.dto';
import { UpdateMeaningRelationDto } from './dto/update-meaning-relation.dto';

@ApiTags('MeaningRelations')
@Controller('meaning-relations')
export class MeaningRelationsController {
  constructor(
    private readonly meaningRelationsService: MeaningRelationsService,
  ) { }

  @Post()
  @ApiOperation({ summary: 'Create meaning relation' })
  create(@Body() dto: CreateMeaningRelationDto) {
    return this.meaningRelationsService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all meaning relations' })
  findAll() {
    return this.meaningRelationsService.findAll();
  }

  @Get(':sourceId/:targetId/:relationType')
  @ApiOperation({ summary: 'Get one meaning relation' })
  findOne(
    @Param('sourceId', ParseIntPipe) sourceId: number,
    @Param('targetId', ParseIntPipe) targetId: number,
    @Param('relationType') relationType: string,
  ) {
    return this.meaningRelationsService.findOne(
      sourceId,
      targetId,
      relationType,
    );
  }

  @Patch(':sourceId/:targetId/:relationType')
  @ApiOperation({ summary: 'Update meaning relation' })
  update(
    @Param('sourceId', ParseIntPipe) sourceId: number,
    @Param('targetId', ParseIntPipe) targetId: number,
    @Param('relationType') relationType: string,
    @Body() dto: UpdateMeaningRelationDto,
  ) {
    return this.meaningRelationsService.update(
      sourceId,
      targetId,
      relationType,
      dto,
    );
  }

  @Delete(':sourceId/:targetId/:relationType')
  @ApiOperation({ summary: 'Delete meaning relation' })
  remove(
    @Param('sourceId', ParseIntPipe) sourceId: number,
    @Param('targetId', ParseIntPipe) targetId: number,
    @Param('relationType') relationType: string,
  ) {
    return this.meaningRelationsService.remove(
      sourceId,
      targetId,
      relationType,
    );
  }
}