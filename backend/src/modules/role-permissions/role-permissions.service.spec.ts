import { NotFoundException, ConflictException } from '@nestjs/common';
import { RolePermissionsService } from './role-permissions.service';
import { PrismaService } from '../../config/database/prisma.service';

describe('RolePermissionsService', () => {
    let service: RolePermissionsService;

    const mockPrisma = {
        roles: {
            findMany: jest.fn(),
            findUnique: jest.fn(),
        },
        permissions: {
            findMany: jest.fn(),
            findUnique: jest.fn(),
        },
        rolePermissions: {
            findUnique: jest.fn(),
            create: jest.fn(),
            delete: jest.fn(),
        },
    };

    beforeEach(() => {
        jest.clearAllMocks();

        service = new RolePermissionsService(
            mockPrisma as unknown as PrismaService,
        );
    });

    describe('findAllRoles', () => {
        it('should return all roles with permissions', async () => {
            const roles = [
                {
                    id: 1,
                    name: 'ADMIN',
                    rolePermissions: [
                        {
                            role_id: 1,
                            permission_id: 1,
                            permission: { id: 1, name: 'CREATE_USER' },
                        },
                    ],
                },
            ];

            mockPrisma.roles.findMany.mockResolvedValue(roles);

            await expect(service.findAllRoles()).resolves.toEqual(roles);

            expect(mockPrisma.roles.findMany).toHaveBeenCalledWith({
                include: {
                    rolePermissions: {
                        include: {
                            permission: true,
                        },
                    },
                },
            });
        });

        it('should return an empty array when no roles exist', async () => {
            mockPrisma.roles.findMany.mockResolvedValue([]);

            await expect(service.findAllRoles()).resolves.toEqual([]);
        });

        it('should propagate Prisma error', async () => {
            const error = new Error('Database error');

            mockPrisma.roles.findMany.mockRejectedValue(error);

            await expect(service.findAllRoles()).rejects.toBe(error);
        });
    });

    describe('findAllPermissions', () => {
        it('should return all permissions', async () => {
            const permissions = [
                { id: 1, name: 'CREATE_USER' },
                { id: 2, name: 'DELETE_USER' },
            ];

            mockPrisma.permissions.findMany.mockResolvedValue(permissions);

            await expect(service.findAllPermissions()).resolves.toEqual(permissions);
            expect(mockPrisma.permissions.findMany).toHaveBeenCalledWith();
        });

        it('should return an empty array when no permissions exist', async () => {
            mockPrisma.permissions.findMany.mockResolvedValue([]);

            await expect(service.findAllPermissions()).resolves.toEqual([]);
        });

        it('should propagate Prisma error', async () => {
            const error = new Error('Database error');

            mockPrisma.permissions.findMany.mockRejectedValue(error);

            await expect(service.findAllPermissions()).rejects.toBe(error);
        });
    });

    describe('findOneRole', () => {
        const roleId = 1;

        it('should return a role with permissions', async () => {
            const role = {
                id: roleId,
                name: 'ADMIN',
                rolePermissions: [
                    {
                        role_id: roleId,
                        permission_id: 1,
                        permission: { id: 1, name: 'CREATE_USER' },
                    },
                ],
            };

            mockPrisma.roles.findUnique.mockResolvedValue(role);

            await expect(service.findOneRole(roleId)).resolves.toEqual(role);

            expect(mockPrisma.roles.findUnique).toHaveBeenCalledWith({
                where: { id: roleId },
                include: {
                    rolePermissions: {
                        include: {
                            permission: true,
                        },
                    },
                },
            });
        });

        it('should throw NotFoundException when role does not exist', async () => {
            mockPrisma.roles.findUnique.mockResolvedValue(null);

            await expect(service.findOneRole(roleId)).rejects.toThrow(
                new NotFoundException('Role not found'),
            );
        });

        it('should propagate Prisma error', async () => {
            const error = new Error('Database error');

            mockPrisma.roles.findUnique.mockRejectedValue(error);

            await expect(service.findOneRole(roleId)).rejects.toBe(error);
        });
    });

    describe('addPermission', () => {
        const roleId = 1;
        const permissionId = 2;

        const role = { id: roleId, name: 'ADMIN' };
        const permission = { id: permissionId, name: 'CREATE_USER' };

        const createdRolePermission = {
            role_id: roleId,
            permission_id: permissionId,
            role,
            permission,
        };

        it('should add permission to role successfully', async () => {
            mockPrisma.roles.findUnique.mockResolvedValue(role);
            mockPrisma.permissions.findUnique.mockResolvedValue(permission);
            mockPrisma.rolePermissions.findUnique.mockResolvedValue(null);
            mockPrisma.rolePermissions.create.mockResolvedValue(createdRolePermission);

            await expect(
                service.addPermission(roleId, permissionId),
            ).resolves.toEqual(createdRolePermission);

            expect(mockPrisma.roles.findUnique).toHaveBeenCalledWith({
                where: { id: roleId },
            });

            expect(mockPrisma.permissions.findUnique).toHaveBeenCalledWith({
                where: { id: permissionId },
            });

            expect(mockPrisma.rolePermissions.findUnique).toHaveBeenCalledWith({
                where: {
                    role_id_permission_id: {
                        role_id: roleId,
                        permission_id: permissionId,
                    },
                },
            });

            expect(mockPrisma.rolePermissions.create).toHaveBeenCalledWith({
                data: {
                    role_id: roleId,
                    permission_id: permissionId,
                },
                include: {
                    role: true,
                    permission: true,
                },
            });
        });

        it('should throw NotFoundException when role does not exist', async () => {
            mockPrisma.roles.findUnique.mockResolvedValue(null);

            await expect(
                service.addPermission(roleId, permissionId),
            ).rejects.toThrow(new NotFoundException('Role not found'));

            expect(mockPrisma.permissions.findUnique).not.toHaveBeenCalled();
            expect(mockPrisma.rolePermissions.create).not.toHaveBeenCalled();
        });

        it('should throw NotFoundException when permission does not exist', async () => {
            mockPrisma.roles.findUnique.mockResolvedValue(role);
            mockPrisma.permissions.findUnique.mockResolvedValue(null);

            await expect(
                service.addPermission(roleId, permissionId),
            ).rejects.toThrow(new NotFoundException('Permission not found'));

            expect(mockPrisma.rolePermissions.findUnique).not.toHaveBeenCalled();
            expect(mockPrisma.rolePermissions.create).not.toHaveBeenCalled();
        });

        it('should throw ConflictException when permission is already assigned', async () => {
            mockPrisma.roles.findUnique.mockResolvedValue(role);
            mockPrisma.permissions.findUnique.mockResolvedValue(permission);
            mockPrisma.rolePermissions.findUnique.mockResolvedValue({
                role_id: roleId,
                permission_id: permissionId,
            });

            await expect(
                service.addPermission(roleId, permissionId),
            ).rejects.toThrow(
                new ConflictException('Bu permission role ga oldin biriktirilgan'),
            );

            expect(mockPrisma.rolePermissions.create).not.toHaveBeenCalled();
        });

        it('should propagate error when role lookup fails', async () => {
            const error = new Error('Role lookup failed');

            mockPrisma.roles.findUnique.mockRejectedValue(error);

            await expect(
                service.addPermission(roleId, permissionId),
            ).rejects.toBe(error);

            expect(mockPrisma.permissions.findUnique).not.toHaveBeenCalled();
        });

        it('should propagate error when permission lookup fails', async () => {
            const error = new Error('Permission lookup failed');

            mockPrisma.roles.findUnique.mockResolvedValue(role);
            mockPrisma.permissions.findUnique.mockRejectedValue(error);

            await expect(
                service.addPermission(roleId, permissionId),
            ).rejects.toBe(error);

            expect(mockPrisma.rolePermissions.findUnique).not.toHaveBeenCalled();
        });

        it('should propagate error when existing permission lookup fails', async () => {
            const error = new Error('Role permission lookup failed');

            mockPrisma.roles.findUnique.mockResolvedValue(role);
            mockPrisma.permissions.findUnique.mockResolvedValue(permission);
            mockPrisma.rolePermissions.findUnique.mockRejectedValue(error);

            await expect(
                service.addPermission(roleId, permissionId),
            ).rejects.toBe(error);

            expect(mockPrisma.rolePermissions.create).not.toHaveBeenCalled();
        });

        it('should propagate error when creating role permission fails', async () => {
            const error = new Error('Create failed');

            mockPrisma.roles.findUnique.mockResolvedValue(role);
            mockPrisma.permissions.findUnique.mockResolvedValue(permission);
            mockPrisma.rolePermissions.findUnique.mockResolvedValue(null);
            mockPrisma.rolePermissions.create.mockRejectedValue(error);

            await expect(
                service.addPermission(roleId, permissionId),
            ).rejects.toBe(error);
        });
    });

    describe('removePermission', () => {
        const roleId = 1;
        const permissionId = 2;

        const existing = {
            role_id: roleId,
            permission_id: permissionId,
        };

        it('should remove role permission successfully', async () => {
            mockPrisma.rolePermissions.findUnique.mockResolvedValue(existing);
            mockPrisma.rolePermissions.delete.mockResolvedValue(existing);

            await expect(
                service.removePermission(roleId, permissionId),
            ).resolves.toEqual(existing);

            expect(mockPrisma.rolePermissions.findUnique).toHaveBeenCalledWith({
                where: {
                    role_id_permission_id: {
                        role_id: roleId,
                        permission_id: permissionId,
                    },
                },
            });

            expect(mockPrisma.rolePermissions.delete).toHaveBeenCalledWith({
                where: {
                    role_id_permission_id: {
                        role_id: roleId,
                        permission_id: permissionId,
                    },
                },
            });
        });

        it('should throw NotFoundException when role permission does not exist', async () => {
            mockPrisma.rolePermissions.findUnique.mockResolvedValue(null);

            await expect(
                service.removePermission(roleId, permissionId),
            ).rejects.toThrow(
                new NotFoundException('Role permission not found'),
            );

            expect(mockPrisma.rolePermissions.delete).not.toHaveBeenCalled();
        });

        it('should propagate error when lookup fails', async () => {
            const error = new Error('Lookup failed');

            mockPrisma.rolePermissions.findUnique.mockRejectedValue(error);

            await expect(
                service.removePermission(roleId, permissionId),
            ).rejects.toBe(error);

            expect(mockPrisma.rolePermissions.delete).not.toHaveBeenCalled();
        });

        it('should propagate error when delete fails', async () => {
            const error = new Error('Delete failed');

            mockPrisma.rolePermissions.findUnique.mockResolvedValue(existing);
            mockPrisma.rolePermissions.delete.mockRejectedValue(error);

            await expect(
                service.removePermission(roleId, permissionId),
            ).rejects.toBe(error);
        });
    });
});
