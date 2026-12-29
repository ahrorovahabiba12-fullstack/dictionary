import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Delete,
  ParseIntPipe,
  UseGuards,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { WordListItemsService } from './word-list-items.service';
import { CreateWordListItemDto } from './dto/create-word-list-item.dto';
import { AuthGuard } from '../../common/guard/jwt-auth.guard';
import { RolesGuard } from '../../common/guard/roles.guard';
import { AccessRoles } from '../../common/decorator/roles.decorator';
import { Roles } from '../../common/enum';

interface AuthenticatedRequest extends Request {
  user: { sub: number };
}

@UseGuards(AuthGuard, RolesGuard)
@AccessRoles(Roles.USER, Roles.SUPERADMIN)
@Controller('word-list-items')
export class WordListItemsController {
  constructor(
    private readonly wordListItemsService: WordListItemsService,
  ) {}

  @Post()
  create(
    @Req() req: AuthenticatedRequest,
    @Body() createDto: CreateWordListItemDto,
  ) {
    return this.wordListItemsService.create(createDto, req.user.sub);
  }

  @Get()
  findAll(@Req() req: AuthenticatedRequest) {
    return this.wordListItemsService.findAll(req.user.sub);
  }

  @Get(':word_list_id/:word_id')
  findOne(
    @Param('word_list_id', ParseIntPipe) word_list_id: number,
    @Param('word_id', ParseIntPipe) word_id: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.wordListItemsService.findOne(
      word_list_id,
      word_id,
      req.user.sub,
    );
  }

  @Delete(':word_list_id/:word_id')
  remove(
    @Param('word_list_id', ParseIntPipe) word_list_id: number,
    @Param('word_id', ParseIntPipe) word_id: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.wordListItemsService.remove(
      word_list_id,
      word_id,
      req.user.sub,
    );
  }
}
