import { Injectable, ConflictException, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { Crypt } from '../../infrastructure/Crypt';
import { Roles } from '../../common/enum';
import { successRes } from '../../common/helper/success-response';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}
  async create(dto: CreateUserDto) {
    if (await this.prisma.users.findUnique({ where: { username: dto.username } })) throw new ConflictException('Username already exists');
    const role = await this.prisma.roles.findUnique({ where: { title: Roles.USER } });
    if (!role) throw new NotFoundException('USER role not found');
    const password = await Crypt.hash(dto.password);
    const user = await this.prisma.users.create({ data: { username: dto.username, first_name: dto.first_name, last_name: dto.last_name, profile_image: dto.profile_image, gender: dto.gender, birth_date: new Date(dto.birth_date), password, phone_number: dto.phone_number, userRoles: { create: { role_id: role.id } } }, omit: { password: true } });
    return successRes(user, 201);
  }
  async findAll(query: { page?: string; limit?: string; search?: string; status?: string; role_id?: string; registered_from?: string; registered_to?: string; sortBy?: string; sortOrder?: string }) {
    const page = Math.max(1, Number(query.page) || 1); const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const where: any = { deleted_at: null };
    if (query.search?.trim()) where.OR = ['username', 'first_name', 'last_name', 'phone_number'].map(field => ({ [field]: { contains: query.search!.trim(), mode: 'insensitive' } }));
    if (query.status === 'active') where.is_active = true;
    if (query.status === 'blocked') where.is_active = false;
    if (query.role_id && Number.isInteger(Number(query.role_id))) where.userRoles = { some: { role_id: Number(query.role_id) } };
    if (query.registered_from || query.registered_to) where.created_at = { ...(query.registered_from ? { gte: new Date(query.registered_from) } : {}), ...(query.registered_to ? { lte: new Date(`${query.registered_to}T23:59:59.999Z`) } : {}) };
    const allowedSort = ['id', 'username', 'first_name', 'last_name', 'created_at', 'last_login'];
    const sortBy = allowedSort.includes(query.sortBy || '') ? query.sortBy! : 'created_at';
    const order = query.sortOrder === 'asc' ? 'asc' : 'desc';
    const [data, total] = await this.prisma.$transaction([
      this.prisma.users.findMany({ where, skip: (page - 1) * limit, take: limit, orderBy: { [sortBy]: order }, omit: { password: true }, include: { userRoles: { include: { role: true } } } }),
      this.prisma.users.count({ where }),
    ]);
    return { data, meta: { total, page, limit, totalPages: Math.ceil(total / limit), hasNextPage: page * limit < total, hasPreviousPage: page > 1 } };
  }
  async findOne(id: number) {
    const user = await this.prisma.users.findFirst({ where: { id, deleted_at: null }, omit: { password: true }, include: { userRoles: { include: { role: true } }, userPermissions: { include: { permission: true } } } });
    if (!user) throw new NotFoundException('User not found');
    return successRes(user);
  }
  async update(id: number, dto: UpdateUserDto) {
    await this.findOne(id); const { birth_date, password, ...rest } = dto;
    const user = await this.prisma.users.update({ where: { id }, data: { ...rest, ...(birth_date ? { birth_date: new Date(`${birth_date}T00:00:00.000Z`) } : {}), ...(password ? { password: await Crypt.hash(password) } : {}) }, omit: { password: true } });
    return successRes(user);
  }
  async setStatus(id: number, isActive: boolean, actorId?: number) {
    const user = await this.prisma.users.findFirst({ where: { id, deleted_at: null }, include: { userRoles: { include: { role: true } } } });
    if (!user) throw new NotFoundException('User not found');
    if (actorId === id && !isActive) throw new BadRequestException('You cannot suspend your own account');
    if (user.userRoles.some(x => x.role.title === 'SUPERADMIN')) {
      const count = await this.prisma.userRoles.count({ where: { role: { title: 'SUPERADMIN' }, user: { is_active: true, deleted_at: null } } });
      if (!isActive && count <= 1) throw new BadRequestException('The last active SUPERADMIN cannot be suspended');
    }
    return this.prisma.users.update({ where: { id }, data: { is_active: isActive }, omit: { password: true } });
  }
  async assignRoles(id: number, roleIds: number[], actorId?: number) {
    if (!roleIds.length) throw new BadRequestException('A user must have at least one role');
    const user = await this.prisma.users.findFirst({ where: { id, deleted_at: null }, include: { userRoles: { include: { role: true } } } });
    if (!user) throw new NotFoundException('User not found');
    const roles = await this.prisma.roles.findMany({ where: { id: { in: [...new Set(roleIds)] } } });
    if (roles.length !== new Set(roleIds).size) throw new BadRequestException('One or more roles do not exist');
    const currentlySuper = user.userRoles.some(x => x.role.title === 'SUPERADMIN');
    const willBeSuper = roles.some(x => x.title === 'SUPERADMIN');
    if (currentlySuper && !willBeSuper) {
      const count = await this.prisma.userRoles.count({ where: { role: { title: 'SUPERADMIN' }, user: { is_active: true, deleted_at: null } } });
      if (count <= 1) throw new BadRequestException('The last SUPERADMIN role cannot be removed');
    }
    if (actorId === id && currentlySuper && !willBeSuper) throw new BadRequestException('You cannot remove your own SUPERADMIN role');
    return this.prisma.$transaction(async tx => {
      await tx.userRoles.deleteMany({ where: { user_id: id } });
      if (roleIds.length) await tx.userRoles.createMany({ data: [...new Set(roleIds)].map(role_id => ({ user_id: id, role_id })) });
      return tx.users.findUnique({ where: { id }, omit: { password: true }, include: { userRoles: { include: { role: true } } } });
    });
  }
  async remove(id: number, actorId?: number) {
    if (actorId === id) throw new BadRequestException('You cannot archive your own account');
    const user = await this.prisma.users.findFirst({ where: { id, deleted_at: null }, include: { userRoles: { include: { role: true } } } });
    if (!user) throw new NotFoundException('User not found');
    if (user.userRoles.some(x => x.role.title === 'SUPERADMIN')) {
      const count = await this.prisma.userRoles.count({ where: { role: { title: 'SUPERADMIN' }, user: { is_active: true, deleted_at: null } } });
      if (count <= 1) throw new BadRequestException('The last SUPERADMIN cannot be deleted');
    }
    await this.prisma.users.update({ where: { id }, data: { deleted_at: new Date(), is_active: false } });
    return successRes({ deleted: true });
  }
}
