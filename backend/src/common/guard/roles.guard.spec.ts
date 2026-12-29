
import {
    ForbiddenException,
    UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { RolesGuard } from './roles.guard';
import { PrismaService } from '../../config/database/prisma.service';

describe('RolesGuard', () => {
    let guard: RolesGuard;

    let mockReflector: {
        getAllAndOverride: jest.Mock;
    };

    let mockPrisma: {
        users: {
            findUnique: jest.Mock;
        };
    };

    let mockContext: any;
    let mockRequest: any;

    const userWithRoles = {
        id: 1,
        userRoles: [
            {
                role: {
                    title: 'USER',
                },
            },
        ],
    };

    beforeEach(() => {
        jest.clearAllMocks();

        mockReflector = {
            getAllAndOverride: jest.fn(),
        };

        mockPrisma = {
            users: {
                findUnique: jest.fn(),
            },
        };

        mockRequest = {
            user: {
                sub: 1,
            },
        };

        mockContext = {
            getHandler: jest.fn().mockReturnValue({}),
            getClass: jest.fn().mockReturnValue({}),
            switchToHttp: jest.fn().mockReturnValue({
                getRequest: jest.fn().mockReturnValue(mockRequest),
            }),
        };

        guard = new RolesGuard(
            mockReflector as unknown as Reflector,
            mockPrisma as unknown as PrismaService,
        );
    });

    describe('canActivate', () => {
        it('should return true when no roles are required', async () => {
            mockReflector.getAllAndOverride.mockReturnValue(undefined);

            const result = await guard.canActivate(mockContext);

            expect(result).toBe(true);
            expect(mockPrisma.users.findUnique).not.toHaveBeenCalled();
        });

        it('should return true when required roles array is empty', async () => {
            mockReflector.getAllAndOverride.mockReturnValue([]);

            const result = await guard.canActivate(mockContext);

            expect(result).toBe(true);
            expect(mockPrisma.users.findUnique).not.toHaveBeenCalled();
        });

        it('should get required roles from handler and class metadata', async () => {
            mockReflector.getAllAndOverride.mockReturnValue(undefined);

            await guard.canActivate(mockContext);

            expect(
                mockReflector.getAllAndOverride,
            ).toHaveBeenCalledWith(
                expect.any(String),
                [{}, {}],
            );
        });

        it('should throw UnauthorizedException when user ID is missing', async () => {
            mockReflector.getAllAndOverride.mockReturnValue(['USER']);
            mockRequest.user = undefined;

            await expect(
                guard.canActivate(mockContext),
            ).rejects.toThrow(UnauthorizedException);

            expect(mockPrisma.users.findUnique).not.toHaveBeenCalled();
        });

        it('should throw UnauthorizedException when user ID is invalid', async () => {
            mockReflector.getAllAndOverride.mockReturnValue(['USER']);
            mockRequest.user = { sub: 'invalid-id' };

            await expect(
                guard.canActivate(mockContext),
            ).rejects.toThrow(UnauthorizedException);

            expect(mockPrisma.users.findUnique).not.toHaveBeenCalled();
        });

        it('should throw UnauthorizedException when user ID is zero', async () => {
            mockReflector.getAllAndOverride.mockReturnValue(['USER']);
            mockRequest.user = { sub: 0 };

            await expect(
                guard.canActivate(mockContext),
            ).rejects.toThrow(UnauthorizedException);

            expect(mockPrisma.users.findUnique).not.toHaveBeenCalled();
        });

        it('should throw UnauthorizedException when user ID is negative', async () => {
            mockReflector.getAllAndOverride.mockReturnValue(['USER']);
            mockRequest.user = { sub: -1 };

            await expect(
                guard.canActivate(mockContext),
            ).rejects.toThrow(UnauthorizedException);

            expect(mockPrisma.users.findUnique).not.toHaveBeenCalled();
        });

        it('should use user.id when user.sub is unavailable', async () => {
            mockReflector.getAllAndOverride.mockReturnValue(['USER']);
            mockRequest.user = { id: 5 };

            mockPrisma.users.findUnique.mockResolvedValue({
                ...userWithRoles,
                id: 5,
            });

            const result = await guard.canActivate(mockContext);

            expect(result).toBe(true);
            expect(mockPrisma.users.findUnique).toHaveBeenCalledWith({
                where: { id: 5 },
                include: {
                    userRoles: {
                        include: {
                            role: true,
                        },
                    },
                },
            });
        });

        it('should convert string user ID to number', async () => {
            mockReflector.getAllAndOverride.mockReturnValue(['USER']);
            mockRequest.user = { sub: '10' };

            mockPrisma.users.findUnique.mockResolvedValue(userWithRoles);

            const result = await guard.canActivate(mockContext);

            expect(result).toBe(true);
            expect(mockPrisma.users.findUnique).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: { id: 10 },
                }),
            );
        });

        it('should throw UnauthorizedException when user is not found', async () => {
            mockReflector.getAllAndOverride.mockReturnValue(['USER']);
            mockPrisma.users.findUnique.mockResolvedValue(null);

            await expect(
                guard.canActivate(mockContext),
            ).rejects.toThrow(
                new UnauthorizedException('User not found'),
            );
        });

        it('should return true when user has required role', async () => {
            mockReflector.getAllAndOverride.mockReturnValue(['USER']);
            mockPrisma.users.findUnique.mockResolvedValue(userWithRoles);

            const result = await guard.canActivate(mockContext);

            expect(result).toBe(true);
        });

        it('should return true when one of multiple required roles matches', async () => {
            mockReflector.getAllAndOverride.mockReturnValue([
                'ADMIN',
                'USER',
                'MODERATOR',
            ]);

            mockPrisma.users.findUnique.mockResolvedValue(userWithRoles);

            const result = await guard.canActivate(mockContext);

            expect(result).toBe(true);
        });

        it('should throw ForbiddenException when user does not have required role', async () => {
            mockReflector.getAllAndOverride.mockReturnValue(['ADMIN']);
            mockPrisma.users.findUnique.mockResolvedValue(userWithRoles);

            await expect(
                guard.canActivate(mockContext),
            ).rejects.toThrow(
                new ForbiddenException('Ruxsat etilmagan foydalanuvchi'),
            );
        });

        it('should return true when user has multiple roles including required role', async () => {
            mockReflector.getAllAndOverride.mockReturnValue(['ADMIN']);

            mockPrisma.users.findUnique.mockResolvedValue({
                id: 1,
                userRoles: [
                    { role: { title: 'USER' } },
                    { role: { title: 'ADMIN' } },
                ],
            });

            const result = await guard.canActivate(mockContext);

            expect(result).toBe(true);
        });

        it('should throw ForbiddenException when user has no roles', async () => {
            mockReflector.getAllAndOverride.mockReturnValue(['ADMIN']);

            mockPrisma.users.findUnique.mockResolvedValue({
                id: 1,
                userRoles: [],
            });

            await expect(
                guard.canActivate(mockContext),
            ).rejects.toThrow(ForbiddenException);
        });

        it('should propagate Prisma errors', async () => {
            mockReflector.getAllAndOverride.mockReturnValue(['USER']);

            const error = new Error('Database connection failed');

            mockPrisma.users.findUnique.mockRejectedValue(error);

            await expect(
                guard.canActivate(mockContext),
            ).rejects.toThrow(error);
        });
    });
});
