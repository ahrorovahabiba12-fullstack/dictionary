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
import { CollocationsService } from './collocations.service';
import { CreateCollocationDto } from './dto/create-collocation.dto';
import { UpdateCollocationDto } from './dto/update-collocation.dto';

@ApiTags('Collocations')
@Controller('collocations')
export class CollocationsController {
  constructor(private readonly service: CollocationsService) { }

  @Post()
  @ApiOperation({ summary: 'Create collocation' })
  create(@Body() dto: CreateCollocationDto) {
    return this.service.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all collocations' })
  findAll() {
    return this.service.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get collocation by ID' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update collocation' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCollocationDto,
  ) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete collocation' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id);
  }
}