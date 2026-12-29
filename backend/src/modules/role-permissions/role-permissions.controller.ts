import { Controller, Get, Post, Delete, Patch, Put, Param, Body, ParseIntPipe, UseGuards } from '@nestjs/common';
import { RolePermissionsService } from './role-permissions.service';
import { CreateRolePermissionDto } from './dto/create-role-permission.dto';
import { AuthGuard } from '../../common/guard/jwt-auth.guard';
import { RolesGuard } from '../../common/guard/roles.guard';
import { AccessRoles } from '../../common/decorator/roles.decorator';
import { Roles } from '../../common/enum';
import { ApiCookieAuth } from '@nestjs/swagger';
import { IsArray, IsInt, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

class RoleDto { @IsString() @MinLength(2) @MaxLength(128) title!: string; @IsOptional() @IsString() description?: string; }
class RolePermissionsDto { @IsArray() @IsInt({ each: true }) permissionIds!: number[]; }

@ApiCookieAuth('accessToken')
@UseGuards(AuthGuard, RolesGuard)
@AccessRoles(Roles.SUPERADMIN)
@Controller('role-permissions')
export class RolePermissionsController {
  constructor(private readonly service: RolePermissionsService) {}
  @Get('roles') findAllRoles() { return this.service.findAllRoles(); }
  @Get('permissions') findAllPermissions() { return this.service.findAllPermissions(); }
  @Get(':role_id') findOneRole(@Param('role_id', ParseIntPipe) id: number) { return this.service.findOneRole(id); }
  @Post('roles') createRole(@Body() dto: RoleDto) { return this.service.createRole(dto.title, dto.description); }
  @Patch('roles/:id') updateRole(@Param('id', ParseIntPipe) id: number, @Body() dto: Partial<RoleDto>) { return this.service.updateRole(id, dto.title, dto.description); }
  @Post('roles/:id/duplicate') duplicateRole(@Param('id', ParseIntPipe) id: number, @Body() dto: RoleDto) { return this.service.duplicateRole(id, dto.title); }
  @Delete('roles/:id') deleteRole(@Param('id', ParseIntPipe) id: number) { return this.service.deleteRole(id); }
  @Put(':role_id/permissions') replacePermissions(@Param('role_id', ParseIntPipe) id: number, @Body() dto: RolePermissionsDto) { return this.service.replacePermissions(id, dto.permissionIds); }
  @Post(':role_id') addPermission(@Param('role_id', ParseIntPipe) id: number, @Body() dto: CreateRolePermissionDto) { return this.service.addPermission(id, dto.permission_id); }
  @Delete(':role_id/:permission_id') removePermission(@Param('role_id', ParseIntPipe) roleId: number, @Param('permission_id', ParseIntPipe) permissionId: number) { return this.service.removePermission(roleId, permissionId); }
}
