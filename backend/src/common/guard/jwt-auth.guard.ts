import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Token } from '../../infrastructure/Token';
import { PrismaService } from '../../config/database/prisma.service';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly prisma?: PrismaService) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const token = request.cookies?.accessToken;
    if (!token) throw new UnauthorizedException('Access token not found');
    let payload: any;
    try { payload = await Token.verifyToken(token, 'access'); }
    catch { throw new UnauthorizedException('Invalid or expired token'); }
    request.user = payload;
    if (this.prisma && Number.isInteger(Number(payload?.sub))) {
      const account = await this.prisma.users.findUnique({ where: { id: Number(payload.sub) }, select: { is_active: true, deleted_at: true } });
      if (!account || !account.is_active || account.deleted_at) throw new UnauthorizedException('Account is inactive');
    }
    return true;
  }
}
