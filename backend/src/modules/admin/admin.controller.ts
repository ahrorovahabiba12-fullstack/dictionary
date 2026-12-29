import { Controller, Get, Query, Param, UseGuards } from '@nestjs/common';
import { AdminService } from './admin.service';
import { AuthGuard } from '../../common/guard/jwt-auth.guard';
import { RolesGuard } from '../../common/guard/roles.guard';
import { AccessRoles } from '../../common/decorator/roles.decorator';
import { Roles } from '../../common/enum';

@UseGuards(AuthGuard, RolesGuard)
@AccessRoles(Roles.SUPERADMIN)
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}
  @Get('dashboard') dashboard() { return this.adminService.dashboard(); }
  @Get('search') search(@Query('q') q = '') { return this.adminService.search(q); }
  @Get('resources/:resource') list(@Param('resource') resource: string, @Query() query: Record<string, string>) { return this.adminService.listResource(resource, query); }
}
