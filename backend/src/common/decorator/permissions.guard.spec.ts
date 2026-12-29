import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionsGuard } from '../guard/permissions.guard';
import { PrismaService } from '../../config/database/prisma.service';
import { Actions, Resources } from '../enum';
import { PERMISSIONS_KEY } from '../decorator/access-permissions.decorator';

describe('PermissionsGuard', () => {
    let guard: PermissionsGuard;

    let mockReflector: {
        getAllAndOverride: jest.Mock;
    };

    let mockPrisma: {
        rolePermissions: {
            findFirst: jest.Mock;
        };
    };

    let mockContext: any;
    let mockRequest: any;

    const requiredPermission = {
        resource: Resources.WORD,
        action: Actions.CREATE,
    };

    beforeEach(() => {
        jest.clearAllMocks();

        mockReflector = {
            getAllAndOverride: jest.fn(),
        };

        mockPrisma = {
            rolePermissions: {
                findFirst: jest.fn(),
            },
        };

        mockRequest = {
            user: {
                id: 1,
                role: 'USER',
            },
        };

        mockContext = {
            getHandler: jest.fn().mockReturnValue({}),
            getClass: jest.fn().mockReturnValue({}),
            switchToHttp: jest.fn().mockReturnValue({
                getRequest: jest.fn().mockReturnValue(mockRequest),
            }),
        };

        guard = new PermissionsGuard(
            mockReflector as unknown as Reflector,
            mockPrisma as unknown as PrismaService,
        );
    });

    describe('canActivate', () => {
        it('should return true when no permission is required', async () => {
            mockReflector.getAllAndOverride.mockReturnValue(undefined);

            const result = await guard.canActivate(mockContext);

            expect(result).toBe(true);
            expect(mockPrisma.rolePermissions.findFirst).not.toHaveBeenCalled();
        });

        it('should get permission metadata from handler and class', async () => {
            mockReflector.getAllAndOverride.mockReturnValue(undefined);

            await guard.canActivate(mockContext);

            expect(mockReflector.getAllAndOverride).toHaveBeenCalledWith(
                PERMISSIONS_KEY,
                [{}, {}],
            );
        });

        it('should throw ForbiddenException when user is missing', async () => {
            mockReflector.getAllAndOverride.mockReturnValue(requiredPermission);
            mockRequest.user = undefined;

            await expect(
                guard.canActivate(mockContext),
            ).rejects.toThrow(
                new ForbiddenException('Foydalanuvchi topilmadi'),
            );

            expect(mockPrisma.rolePermissions.findFirst).not.toHaveBeenCalled();
        });

        it('should check permission using user role, resource and action', async () => {
            mockReflector.getAllAndOverride.mockReturnValue(requiredPermission);
            mockPrisma.rolePermissions.findFirst.mockResolvedValue({
                id: 1,
            });

            const result = await guard.canActivate(mockContext);

            expect(result).toBe(true);

            expect(mockPrisma.rolePermissions.findFirst).toHaveBeenCalledWith({
                where: {
                    role: {
                        title: 'USER',
                    },
                    permission: {
                        resource: Resources.WORD,
                        action: Actions.CREATE,
                    },
                },
            });
        });

        it('should return true when permission exists', async () => {
            mockReflector.getAllAndOverride.mockReturnValue(requiredPermission);
            mockPrisma.rolePermissions.findFirst.mockResolvedValue({
                id: 1,
                roleId: 1,
            });

            const result = await guard.canActivate(mockContext);

            expect(result).toBe(true);
        });

        it('should throw ForbiddenException when permission does not exist', async () => {
            mockReflector.getAllAndOverride.mockReturnValue(requiredPermission);
            mockPrisma.rolePermissions.findFirst.mockResolvedValue(null);

            await expect(
                guard.canActivate(mockContext),
            ).rejects.toThrow(
                new ForbiddenException('Ruxsat etilmagan foydalanuvchi'),
            );
        });

        it('should propagate Prisma errors', async () => {
            mockReflector.getAllAndOverride.mockReturnValue(requiredPermission);

            const error = new Error('Database connection failed');

            mockPrisma.rolePermissions.findFirst.mockRejectedValue(error);

            await expect(
                guard.canActivate(mockContext),
            ).rejects.toThrow(error);
        });

        it('should support different resource and action combinations', async () => {
            const permission = {
                resource: Resources.DICTIONARY,
                action: Actions.DELETE,
            };

            mockReflector.getAllAndOverride.mockReturnValue(permission);
            mockPrisma.rolePermissions.findFirst.mockResolvedValue({
                id: 2,
            });

            const result = await guard.canActivate(mockContext);

            expect(result).toBe(true);

            expect(mockPrisma.rolePermissions.findFirst).toHaveBeenCalledWith({
                where: {
                    role: {
                        title: 'USER',
                    },
                    permission: {
                        resource: Resources.DICTIONARY,
                        action: Actions.DELETE,
                    },
                },
            });
        });
    });
});
