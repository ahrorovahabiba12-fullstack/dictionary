import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard } from '../../common/guard/jwt-auth.guard';
import { RolesGuard } from '../../common/guard/roles.guard';
import { AccessRoles } from '../../common/decorator/roles.decorator';
import { Roles } from '../../common/enum';
import { ReadingService } from './reading.service';

type AuthedRequest = Request & { user: { sub: number } };

@UseGuards(AuthGuard, RolesGuard)
@AccessRoles(Roles.USER, Roles.SUPERADMIN)
@Controller('reading')
export class ReadingController {
  constructor(private readonly reading: ReadingService) {}

  @Get('library') library() { return this.reading.library(); }
  @Get('admin/library') @AccessRoles(Roles.SUPERADMIN) adminLibrary() { return this.reading.adminLibrary(); }
  @Get('mine') mine(@Req() req: AuthedRequest) { return this.reading.mine(req.user.sub); }
  @Get('collections') collections(@Req() req: AuthedRequest) { return this.reading.collections(req.user.sub); }
  @Post('collections') createCollection(@Req() req: AuthedRequest, @Body() body: any) { return this.reading.createCollection(req.user.sub, body); }
  @Patch('collections/:id') updateCollection(@Req() req: AuthedRequest, @Param('id') id: string, @Body() body: any) { return this.reading.updateCollection(req.user.sub, id, body); }
  @Delete('collections/:id') deleteCollection(@Req() req: AuthedRequest, @Param('id') id: string) { return this.reading.deleteCollection(req.user.sub, id); }

  @Get('marker-annotations/summary') markerAnnotationSummary(@Req() req: AuthedRequest) { return this.reading.markerAnnotationSummary(req.user.sub); }
  @Get('marker-annotations') markerAnnotationPage(@Req() req: AuthedRequest, @Query() query: any) { return this.reading.markerAnnotationPage(req.user.sub, query); }

  @Get('markers') markers(@Req() req: AuthedRequest) { return this.reading.markers(req.user.sub); }
  @Post('markers') createMarker(@Req() req: AuthedRequest, @Body() body: any) { return this.reading.createMarker(req.user.sub, body); }
  @Patch('markers/:id') updateMarker(@Req() req: AuthedRequest, @Param('id') id: string, @Body() body: any) { return this.reading.updateMarker(req.user.sub, id, body); }
  @Delete('markers/:id') deleteMarker(@Req() req: AuthedRequest, @Param('id') id: string) { return this.reading.deleteMarker(req.user.sub, id); }

  @Delete('mine/:id') deleteMine(@Req() req: AuthedRequest, @Param('id') id: string) { return this.reading.deleteMine(req.user.sub, id); }
  @Post('mine') createMine(@Req() req: AuthedRequest, @Body() body: any) { return this.reading.createDocument(req.user.sub, body, false); }
  @Post('admin') @AccessRoles(Roles.SUPERADMIN) createAdmin(@Body() body: any) { return this.reading.createDocument(null, body, true); }
  @Patch('admin/:id') @AccessRoles(Roles.SUPERADMIN) updateAdmin(@Param('id') id: string, @Body() body: any) { return this.reading.updateAdminDocument(id, body); }
  @Delete('admin/:id') @AccessRoles(Roles.SUPERADMIN) deleteAdmin(@Param('id') id: string) { return this.reading.deleteAdminDocument(id); }

  @Get('admin/:id') @AccessRoles(Roles.SUPERADMIN) adminGetDocument(@Req() req: AuthedRequest, @Param('id') id: string) { return this.reading.adminGetDocument(req.user.sub, id); }
  @Post(':id/comprehension/submit') submitComprehension(@Req() req: AuthedRequest, @Param('id') id: string, @Body() body: any) { return this.reading.submitComprehension(req.user.sub, id, body); }

  @Get(':id') getDocument(@Req() req: AuthedRequest, @Param('id') id: string) { return this.reading.getDocument(req.user.sub, id); }
  @Post(':id/annotations') annotate(@Req() req: AuthedRequest, @Param('id') id: string, @Body() body: any) { return this.reading.createAnnotation(req.user.sub, id, body); }
  @Patch(':id/annotations/:annotationId') updateAnnotation(@Req() req: AuthedRequest, @Param('id') id: string, @Param('annotationId') annotationId: string, @Body() body: any) { return this.reading.updateAnnotation(req.user.sub, id, annotationId, body); }
  @Delete(':id/annotations/:annotationId') deleteAnnotation(@Req() req: AuthedRequest, @Param('id') id: string, @Param('annotationId') annotationId: string) { return this.reading.deleteAnnotation(req.user.sub, id, annotationId); }
  @Post(':id/progress') saveProgress(@Req() req: AuthedRequest, @Param('id') id: string, @Body() body: any) { return this.reading.saveProgress(req.user.sub, id, body); }
}
