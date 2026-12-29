import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../config/database/prisma.service';
import { PERMISSIONS_KEY } from '../decorator/access-permissions.decorator';
import { Resources, Actions } from '../enum';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly prisma: PrismaService) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<{ resource: Resources; action: Actions }>(PERMISSIONS_KEY, [context.getHandler(), context.getClass()]);
    if (!required) return true;
    const req = context.switchToHttp().getRequest();
    const userId = Number(req.user?.sub);
    if (!userId) throw new ForbiddenException('Foydalanuvchi topilmadi');
    const account = await this.prisma.users.findUnique({ where: { id: userId }, select: { is_active: true, deleted_at: true } });
    if (!account || !account.is_active || account.deleted_at) throw new ForbiddenException('Hisob faol emas');
    const permission = await this.prisma.permissions.findUnique({ where: { resource_action: { resource: required.resource, action: required.action } } });
    if (!permission) throw new ForbiddenException('Permission konfiguratsiyasi topilmadi');
    const [userRoles, direct] = await Promise.all([
      this.prisma.userRoles.findMany({ where: { user_id: userId }, include: { role: true } }),
      this.prisma.userPermissions.findUnique({ where: { user_id_permission_id: { user_id: userId, permission_id: permission.id } } }),
    ]);
    if (userRoles.some(x => x.role.title === 'SUPERADMIN')) return true;
    if (direct) {
      if (direct.is_allowed) return true;
      throw new ForbiddenException('Ushbu amal uchun individual ruxsat taqiqlangan');
    }
    const roleIds = userRoles.map(x => x.role_id);
    const granted = roleIds.length ? await this.prisma.rolePermissions.findFirst({ where: { role_id: { in: roleIds }, permission_id: permission.id } }) : null;
    if (!granted) throw new ForbiddenException('Ruxsat etilmagan foydalanuvchi');
    return true;
  }
}
