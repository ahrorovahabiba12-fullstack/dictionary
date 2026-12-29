
import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { PrismaService } from '../../config/database/prisma.service';
import { Crypt } from '../../infrastructure/Crypt';
import { Token } from '../../infrastructure/Token';
import { successRes } from '../../common/helper/success-response';
import type { Response } from 'express';

describe('AuthService', () => {
    let authService: AuthService;

    let prisma: {
        users: {
            findUnique: jest.Mock;
        };
    };

    let res: {
        cookie: jest.Mock;
        clearCookie: jest.Mock;
    };

    const mockUser = {
        id: 1,
        username: 'testuser',
        password: 'hashed-password',
        userRoles: [
            {
                role: {
                    title: 'ADMIN',
                },
            },
        ],
    };

    beforeEach(() => {
        prisma = {
            users: {
                findUnique: jest.fn(),
            },
        };

        res = {
            cookie: jest.fn(),
            clearCookie: jest.fn(),
        };

        authService = new AuthService(
            prisma as unknown as PrismaService,
        );

        jest.spyOn(Crypt, 'compare').mockResolvedValue(true);

        jest.spyOn(Token, 'getToken').mockResolvedValue({
            accessToken: 'access-token',
            refreshToken: 'refresh-token',
        });

        jest.spyOn(Token, 'verifyToken').mockResolvedValue({
            sub: 1,
            role: 'ADMIN',
        });

        jest.spyOn(Token, 'setCookie').mockImplementation(() => undefined);

        jest.spyOn(Token, 'clearCookie').mockImplementation(() => undefined);
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    // SIGNIN
    describe('signin', () => {
        it('should signin successfully', async () => {
            prisma.users.findUnique.mockResolvedValue(mockUser);

            const result = await authService.signin(
                'testuser',
                'password123',
                res as unknown as Response,
            );

            expect(prisma.users.findUnique).toHaveBeenCalledWith({
                where: { username: 'testuser' },
                include: {
                    userRoles: {
                        include: {
                            role: true,
                        },
                    },
                },
            });

            expect(Crypt.compare).toHaveBeenCalledWith(
                'password123',
                'hashed-password',
            );

            expect(Token.getToken).toHaveBeenCalledWith({
                sub: 1,
                role: 'ADMIN',
            });

            expect(Token.setCookie).toHaveBeenCalledWith(
                res,
                'access-token',
                'refresh-token',
            );

            expect(result).toEqual(
                await successRes({
                    user: {
                        id: 1,
                        username: 'testuser',
                        userRoles: mockUser.userRoles,
                    },
                    accessToken: 'access-token',
                }, 200),
            );
        });

        it('should throw UnauthorizedException if user does not exist', async () => {
            prisma.users.findUnique.mockResolvedValue(null);

            await expect(
                authService.signin(
                    'unknown',
                    'password123',
                    res as unknown as Response,
                ),
            ).rejects.toThrow(UnauthorizedException);

            expect(Crypt.compare).not.toHaveBeenCalled();
            expect(Token.getToken).not.toHaveBeenCalled();
        });

        it('should throw UnauthorizedException if password is invalid', async () => {
            prisma.users.findUnique.mockResolvedValue(mockUser);

            jest.mocked(Crypt.compare).mockResolvedValue(false);

            await expect(
                authService.signin(
                    'testuser',
                    'wrong-password',
                    res as unknown as Response,
                ),
            ).rejects.toThrow(UnauthorizedException);

            expect(Crypt.compare).toHaveBeenCalledWith(
                'wrong-password',
                'hashed-password',
            );

            expect(Token.getToken).not.toHaveBeenCalled();
        });

        it('should throw UnauthorizedException if user has no role', async () => {
            prisma.users.findUnique.mockResolvedValue({
                ...mockUser,
                userRoles: [],
            });

            await expect(
                authService.signin(
                    'testuser',
                    'password123',
                    res as unknown as Response,
                ),
            ).rejects.toThrow(UnauthorizedException);

            expect(Crypt.compare).toHaveBeenCalled();
            expect(Token.getToken).not.toHaveBeenCalled();
        });
    });

    // GET ME
    describe('getMe', () => {
        it('should return user successfully', async () => {
            const userWithoutPassword = {
                id: 1,
                username: 'testuser',
                userRoles: mockUser.userRoles,
            };

            prisma.users.findUnique.mockResolvedValue(
                userWithoutPassword,
            );

            const result = await authService.getMe(1);

            expect(prisma.users.findUnique).toHaveBeenCalledWith({
                where: { id: 1 },
                omit: { password: true },
                include: {
                    userRoles: {
                        include: {
                            role: true,
                        },
                    },
                },
            });

            expect(result).toEqual(
                await successRes({
                    user: userWithoutPassword,
                }),
            );
        });

        it('should throw UnauthorizedException if user does not exist', async () => {
            prisma.users.findUnique.mockResolvedValue(null);

            await expect(
                authService.getMe(999),
            ).rejects.toThrow(UnauthorizedException);
        });
    });

    // REFRESH TOKEN
    describe('refreshToken', () => {
        it('should refresh token successfully', async () => {
            prisma.users.findUnique.mockResolvedValue(mockUser);

            jest.mocked(Token.getToken).mockResolvedValue({
                accessToken: 'new-access-token',
                refreshToken: 'new-refresh-token',
            });

            const result = await authService.refreshToken(
                'refresh-token',
                res as unknown as Response,
            );

            expect(Token.verifyToken).toHaveBeenCalledWith(
                'refresh-token',
                'refresh',
            );

            expect(prisma.users.findUnique).toHaveBeenCalledWith({
                where: { id: 1 },
                include: {
                    userRoles: {
                        include: {
                            role: true,
                        },
                    },
                },
            });

            expect(Token.getToken).toHaveBeenCalledWith({
                sub: 1,
                role: 'ADMIN',
            });

            expect(Token.setCookie).toHaveBeenCalledWith(
                res,
                'new-access-token',
            );

            expect(result).toEqual(
                await successRes({
                    user: {
                        id: 1,
                        username: 'testuser',
                        userRoles: mockUser.userRoles,
                    },
                }, 200),
            );
        });

        it('should throw UnauthorizedException if user does not exist', async () => {
            jest.mocked(Token.verifyToken).mockResolvedValue({
                sub: 999,
            });

            prisma.users.findUnique.mockResolvedValue(null);

            await expect(
                authService.refreshToken(
                    'refresh-token',
                    res as unknown as Response,
                ),
            ).rejects.toThrow(UnauthorizedException);

            expect(Token.getToken).not.toHaveBeenCalled();
        });

        it('should throw UnauthorizedException if user has no role', async () => {
            prisma.users.findUnique.mockResolvedValue({
                ...mockUser,
                userRoles: [],
            });

            await expect(
                authService.refreshToken(
                    'refresh-token',
                    res as unknown as Response,
                ),
            ).rejects.toThrow(UnauthorizedException);

            expect(Token.getToken).not.toHaveBeenCalled();
        });

        it('should throw if refresh token verification fails', async () => {
            jest.mocked(Token.verifyToken).mockRejectedValue(
                new UnauthorizedException(),
            );

            await expect(
                authService.refreshToken(
                    'invalid-refresh-token',
                    res as unknown as Response,
                ),
            ).rejects.toThrow(UnauthorizedException);

            expect(prisma.users.findUnique).not.toHaveBeenCalled();
        });
    });

    // SIGN OUT
    describe('signOut', () => {
        it('should sign out successfully', async () => {
            const result = await authService.signOut(
                res as unknown as Response,
            );

            expect(Token.clearCookie).toHaveBeenCalledWith(res);

            expect(result).toEqual(
                await successRes({
                    message: 'Tizimdan muvaffaqiyatli chiqildi',
                }),
            );
        });
    });
});
