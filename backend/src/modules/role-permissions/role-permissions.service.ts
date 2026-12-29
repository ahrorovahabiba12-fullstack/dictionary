import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';

@Injectable()
export class RolePermissionsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllRoles() {
    return this.prisma.roles.findMany({ include: { rolePermissions: { include: { permission: true } }, _count: { select: { userRoles: true } } }, orderBy: { title: 'asc' } });
  }
  async findAllPermissions() { return this.prisma.permissions.findMany({ orderBy: [{ resource: 'asc' }, { action: 'asc' }] }); }
  async findOneRole(role_id: number) {
    const role = await this.prisma.roles.findUnique({ where: { id: role_id }, include: { rolePermissions: { include: { permission: true } } } });
    if (!role) throw new NotFoundException('Role not found');
    return role;
  }
  async createRole(title: string, description?: string) {
    const normalized = title.trim().toUpperCase();
    if (!normalized) throw new BadRequestException('Role title is required');
    if (await this.prisma.roles.findUnique({ where: { title: normalized } })) throw new ConflictException('Role title already exists');
    return this.prisma.roles.create({ data: { title: normalized, description } });
  }
  async updateRole(id: number, title?: string, description?: string) {
    const role = await this.prisma.roles.findUnique({ where: { id } });
    if (!role) throw new NotFoundException('Role not found');
    if (role.title === 'SUPERADMIN' && title && title.trim().toUpperCase() !== 'SUPERADMIN') throw new BadRequestException('SUPERADMIN system role cannot be renamed');
    const normalized = title?.trim().toUpperCase();
    if (normalized) { const duplicate = await this.prisma.roles.findUnique({ where: { title: normalized } }); if (duplicate && duplicate.id !== id) throw new ConflictException('Role title already exists'); }
    return this.prisma.roles.update({ where: { id }, data: { ...(normalized ? { title: normalized } : {}), ...(description !== undefined ? { description } : {}) } });
  }
  async duplicateRole(id: number, title: string) {
    const source = await this.findOneRole(id);
    const newTitle = title.trim().toUpperCase();
    if (!newTitle) throw new BadRequestException('New role title is required');
    if (await this.prisma.roles.findUnique({ where: { title: newTitle } })) throw new ConflictException('Role title already exists');
    const role = await this.prisma.roles.create({ data: { title: newTitle, description: source.description } });
    try {
      const permissions = source.rolePermissions.map(x => ({ role_id: role.id, permission_id: x.permission_id }));
      if (permissions.length) await this.prisma.rolePermissions.createMany({ data: permissions });
      return this.prisma.roles.findUnique({ where: { id: role.id }, include: { rolePermissions: true } });
    } catch (error) {
      await this.prisma.roles.delete({ where: { id: role.id } });
      throw error;
    }
  }
  async deleteRole(id: number) {
    const role = await this.prisma.roles.findUnique({ where: { id }, include: { _count: { select: { userRoles: true } } } });
    if (!role) throw new NotFoundException('Role not found');
    if (['SUPERADMIN', 'ADMIN', 'USER'].includes(role.title)) throw new BadRequestException('System role cannot be deleted');
    if (role._count.userRoles > 0) throw new BadRequestException('Role is assigned to users. Reassign users before deleting it.');
    await this.prisma.$transaction([this.prisma.rolePermissions.deleteMany({ where: { role_id: id } }), this.prisma.roles.delete({ where: { id } })]);
    return { success: true };
  }
  async replacePermissions(role_id: number, permissionIds: number[]) {
    await this.findOneRole(role_id);
    const uniqueIds = [...new Set(permissionIds)];
    const found = await this.prisma.permissions.count({ where: { id: { in: uniqueIds } } });
    if (found !== uniqueIds.length) throw new BadRequestException('One or more permissions do not exist');
    const operations = [this.prisma.rolePermissions.deleteMany({ where: { role_id } })];
    if (uniqueIds.length) operations.push(this.prisma.rolePermissions.createMany({ data: uniqueIds.map(permission_id => ({ role_id, permission_id })) }));
    await this.prisma.$transaction(operations);
    return this.prisma.roles.findUnique({ where: { id: role_id }, include: { rolePermissions: { include: { permission: true } } } });
  }
  async addPermission(role_id: number, permission_id: number) {
    await this.findOneRole(role_id);
    const permission = await this.prisma.permissions.findUnique({ where: { id: permission_id } });
    if (!permission) throw new NotFoundException('Permission not found');
    try { return await this.prisma.rolePermissions.create({ data: { role_id, permission_id }, include: { role: true, permission: true } }); }
    catch { throw new ConflictException('Permission is already assigned to this role'); }
  }
  async removePermission(role_id: number, permission_id: number) {
    const existing = await this.prisma.rolePermissions.findUnique({ where: { role_id_permission_id: { role_id, permission_id } } });
    if (!existing) throw new NotFoundException('Role permission not found');
    return this.prisma.rolePermissions.delete({ where: { role_id_permission_id: { role_id, permission_id } } });
  }
}
