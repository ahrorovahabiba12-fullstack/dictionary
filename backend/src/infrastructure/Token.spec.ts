
import { JwtService } from '@nestjs/jwt';
import { UnauthorizedException } from '@nestjs/common';
import type { Response } from 'express';

import { Token } from './Token';
import { env } from '../config/index';
import type { IPayload } from '../common/interface/IPayload.interface';

describe('Token', () => {
    let res: {
        cookie: jest.Mock;
        clearCookie: jest.Mock;
    };

    const payload: IPayload = {
        sub: 1,
        role: 'ADMIN',
    };

    beforeEach(() => {
        res = {
            cookie: jest.fn(),
            clearCookie: jest.fn(),
        };
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    // GET TOKEN
    describe('getToken', () => {
        it('should generate access and refresh tokens', async () => {
            const signAsyncSpy = jest.spyOn(
                JwtService.prototype,
                'signAsync',
            ) as jest.Mock;

            signAsyncSpy
                .mockResolvedValueOnce('access-token')
                .mockResolvedValueOnce('refresh-token');

            const result = await Token.getToken(payload);

            expect(signAsyncSpy).toHaveBeenCalledTimes(2);

            expect(signAsyncSpy).toHaveBeenNthCalledWith(
                1,
                payload,
                {
                    secret: env.TOKEN.ACCESS_KEY,
                    expiresIn: env.TOKEN.ACCESS_TIME,
                },
            );

            expect(signAsyncSpy).toHaveBeenNthCalledWith(
                2,
                payload,
                {
                    secret: env.TOKEN.REFRESH_KEY,
                    expiresIn: env.TOKEN.REFRESH_TIME,
                },
            );

            expect(result).toEqual({
                accessToken: 'access-token',
                refreshToken: 'refresh-token',
            });
        });

        it('should throw if token generation fails', async () => {
            const signAsyncSpy = jest.spyOn(
                JwtService.prototype,
                'signAsync',
            ) as jest.Mock;

            signAsyncSpy.mockRejectedValue(
                new Error('Token generation failed'),
            );

            await expect(
                Token.getToken(payload),
            ).rejects.toThrow('Token generation failed');
        });
    });

    // VERIFY TOKEN
    describe('verifyToken', () => {
        it('should verify access token successfully', async () => {
            const verifiedData = {
                sub: 1,
                role: 'ADMIN',
            };

            const verifyAsyncSpy = jest.spyOn(
                JwtService.prototype,
                'verifyAsync',
            ) as jest.Mock;

            verifyAsyncSpy.mockResolvedValue(verifiedData);

            const result = await Token.verifyToken(
                'access-token',
                'access',
            );

            expect(verifyAsyncSpy).toHaveBeenCalledWith(
                'access-token',
                {
                    secret: env.TOKEN.ACCESS_KEY,
                },
            );

            expect(result).toEqual(verifiedData);
        });

        it('should verify refresh token successfully', async () => {
            const verifiedData = {
                sub: 1,
                role: 'ADMIN',
            };

            const verifyAsyncSpy = jest.spyOn(
                JwtService.prototype,
                'verifyAsync',
            ) as jest.Mock;

            verifyAsyncSpy.mockResolvedValue(verifiedData);

            const result = await Token.verifyToken(
                'refresh-token',
                'refresh',
            );

            expect(verifyAsyncSpy).toHaveBeenCalledWith(
                'refresh-token',
                {
                    secret: env.TOKEN.REFRESH_KEY,
                },
            );

            expect(result).toEqual(verifiedData);
        });

        it('should throw UnauthorizedException if token verification fails', async () => {
            const verifyAsyncSpy = jest.spyOn(
                JwtService.prototype,
                'verifyAsync',
            ) as jest.Mock;

            verifyAsyncSpy.mockRejectedValue(
                new Error('Invalid token'),
            );

            await expect(
                Token.verifyToken('invalid-token', 'access'),
            ).rejects.toThrow(UnauthorizedException);
        });
    });

    // SET COOKIE
    describe('setCookie', () => {
        it('should set access and refresh cookies', () => {
            Token.setCookie(
                res as unknown as Response,
                'access-token',
                'refresh-token',
            );

            expect(res.cookie).toHaveBeenCalledTimes(2);

            expect(res.cookie).toHaveBeenNthCalledWith(
                1,
                'accessToken',
                'access-token',
                {
                    httpOnly: true,
                    secure: false,
                    maxAge:
                        parseInt(env.TOKEN.ACCESS_TIME) * 60 * 1000,
                },
            );

            expect(res.cookie).toHaveBeenNthCalledWith(
                2,
                'refreshToken',
                'refresh-token',
                {
                    httpOnly: true,
                    secure: false,
                    maxAge:
                        parseInt(env.TOKEN.REFRESH_TIME) *
                        24 *
                        60 *
                        60 *
                        1000,
                },
            );
        });

        it('should set only access cookie if refresh token is not provided', () => {
            Token.setCookie(
                res as unknown as Response,
                'access-token',
            );

            expect(res.cookie).toHaveBeenCalledTimes(1);

            expect(res.cookie).toHaveBeenCalledWith(
                'accessToken',
                'access-token',
                {
                    httpOnly: true,
                    secure: false,
                    maxAge:
                        parseInt(env.TOKEN.ACCESS_TIME) * 60 * 1000,
                },
            );
        });
    });

    // CLEAR COOKIE
    describe('clearCookie', () => {
        it('should clear access and refresh cookies', () => {
            Token.clearCookie(res as unknown as Response);

            expect(res.clearCookie).toHaveBeenCalledTimes(2);

            expect(res.clearCookie).toHaveBeenNthCalledWith(
                1,
                'refreshToken',
            );

            expect(res.clearCookie).toHaveBeenNthCalledWith(
                2,
                'accessToken',
            );
        });
    });
});
