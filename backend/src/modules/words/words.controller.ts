import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  ParseIntPipe,
  Query,
  Req,
} from '@nestjs/common';

import type { Request } from 'express';

import { SearchWordsDto } from './search-words.dto';
import { WordsService } from './words.service';
import { CreateWordDto } from './dto/create-word.dto';
import { UpdateWordDto } from './dto/update-word.dto';

import { AuthGuard } from '../../common/guard/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guard/permissions.guard';
import { AccessPermissions } from '../../common/decorator/access-permissions.decorator';
import { Resources, Actions } from '../../common/enum';

import { ApiCookieAuth } from '@nestjs/swagger';

type AuthenticatedRequest = Request & {
  user: {
    sub: number;
  };
};

@ApiCookieAuth('accessToken')
@UseGuards(AuthGuard, PermissionsGuard)
@Controller('words')
export class WordsController {
  constructor(
    private readonly wordsService: WordsService,
  ) { }

  @Post()
  @AccessPermissions(Resources.WORD, Actions.CREATE)
  create(@Body() createWordDto: CreateWordDto) {
    return this.wordsService.create(createWordDto);
  }

  @Post('import')
  @AccessPermissions(Resources.WORD, Actions.CREATE)
  importMany(@Body() body: { rows: Array<Record<string, unknown>> }) {
    return this.wordsService.importMany(body?.rows);
  }

  @Get('parts-of-speech')
  @AccessPermissions(Resources.WORD, Actions.READ)
  partsOfSpeech() {
    return this.wordsService.partsOfSpeech();
  }

  @Get('random')
  @AccessPermissions(Resources.WORD, Actions.READ)
  random() {
    return this.wordsService.random();
  }

  @Get('search')
  @AccessPermissions(Resources.WORD, Actions.READ)
  search(
    @Query() query: SearchWordsDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.wordsService.search(query, req.user.sub);
  }

  @Get()
  @AccessPermissions(Resources.WORD, Actions.READ)
  findAll() {
    return this.wordsService.findAll();
  }


  @Get('recently-searched')
  @AccessPermissions(Resources.WORD, Actions.READ)
  getRecentSearches(@Req() req: AuthenticatedRequest) {
    return this.wordsService.getRecentSearches(req.user.sub);
  }

  @Delete('recently-searched')
  @AccessPermissions(Resources.WORD, Actions.READ)
  clearRecentSearches(@Req() req: AuthenticatedRequest) {
    return this.wordsService.clearRecentSearches(req.user.sub);
  }

  @Post('recently-searched/:wordId')
  @AccessPermissions(Resources.WORD, Actions.READ)
  addRecentSearch(
    @Param('wordId', ParseIntPipe) wordId: number,
    @Body()
    body: {
      is_reverse?: boolean;
      searched_term?: string;
    },
    @Req() req: AuthenticatedRequest,
  ) {
    return this.wordsService.addRecentSearch(
      req.user.sub,
      wordId,
      body?.is_reverse === true,
      body?.searched_term,
    );
  }

  @Get(':id')
  @AccessPermissions(Resources.WORD, Actions.READ)
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.wordsService.findOne(id, req.user.sub);
  }

  @Patch(':id')
  @AccessPermissions(Resources.WORD, Actions.UPDATE)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateWordDto: UpdateWordDto,
  ) {
    return this.wordsService.update(id, updateWordDto);
  }

  @Delete(':id')
  @AccessPermissions(Resources.WORD, Actions.DELETE)
  remove(
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.wordsService.remove(id);
  }
}
