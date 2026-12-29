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
import { MeaningPropertiesService } from './meaning-properties.service';
import { CreateMeaningPropertyDto } from './dto/create-meaning-property.dto';
import { UpdateMeaningPropertyDto } from './dto/update-meaning-property.dto';

@Controller('meaning-properties')
export class MeaningPropertiesController {
  constructor(private readonly service: MeaningPropertiesService) { }

  @Post()
  create(@Body() dto: CreateMeaningPropertyDto) {
    return this.service.create(dto);
  }

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Get(':meaningId/:propertyId')
  findOne(
    @Param('meaningId', ParseIntPipe) meaningId: number,
    @Param('propertyId', ParseIntPipe) propertyId: number,
  ) {
    return this.service.findOne(meaningId, propertyId);
  }

  @Patch(':meaningId/:propertyId')
  update(
    @Param('meaningId', ParseIntPipe) meaningId: number,
    @Param('propertyId', ParseIntPipe) propertyId: number,
    @Body() dto: UpdateMeaningPropertyDto,
  ) {
    return this.service.update(meaningId, propertyId, dto);
  }

  @Delete(':meaningId/:propertyId')
  remove(
    @Param('meaningId', ParseIntPipe) meaningId: number,
    @Param('propertyId', ParseIntPipe) propertyId: number,
  ) {
    return this.service.remove(meaningId, propertyId);
  }
}