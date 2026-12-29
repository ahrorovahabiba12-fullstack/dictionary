import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  ParseIntPipe,
  UseGuards,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { WordListCategoriesService } from './word-list-categories.service';
import { CreateWordListCategoryDto } from './dto/create-word-list-category.dto';
import { UpdateWordListCategoryDto } from './dto/update-word-list-category.dto';
import { AuthGuard } from '../../common/guard/jwt-auth.guard';
import { RolesGuard } from '../../common/guard/roles.guard';
import { AccessRoles } from '../../common/decorator/roles.decorator';
import { Roles } from '../../common/enum';

interface AuthenticatedRequest extends Request {
  user: { sub: number };
}

@UseGuards(AuthGuard, RolesGuard)
@AccessRoles(Roles.USER, Roles.SUPERADMIN)
@Controller('word-list-categories')
export class WordListCategoriesController {
  constructor(
    private readonly wordListCategoriesService: WordListCategoriesService,
  ) {}

  @Post()
  create(
    @Req() req: AuthenticatedRequest,
    @Body() createDto: CreateWordListCategoryDto,
  ) {
    return this.wordListCategoriesService.create({
      ...createDto,
      user_id: req.user.sub,
    });
  }

  @Get()
  findAll(@Req() req: AuthenticatedRequest) {
    return this.wordListCategoriesService.findAll(req.user.sub);
  }

  @Get(':id')
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.wordListCategoriesService.findOne(id, req.user.sub);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest,
    @Body() updateDto: UpdateWordListCategoryDto,
  ) {
    return this.wordListCategoriesService.update(id, req.user.sub, updateDto);
  }

  @Delete(':id')
  remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.wordListCategoriesService.remove(id, req.user.sub);
  }
}
