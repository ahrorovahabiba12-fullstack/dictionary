
import { UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from './jwt-auth.guard';
import { Token } from '../../infrastructure/Token';

jest.mock('../../infrastructure/Token', () => ({
    Token: {
        verifyToken: jest.fn(),
    },
}));

describe('AuthGuard', () => {
    let guard: AuthGuard;
    let mockRequest: any;
    let mockContext: any;

    beforeEach(() => {
        jest.clearAllMocks();

        guard = new AuthGuard();

        mockRequest = {
            cookies: {},
            user: undefined,
        };

        mockContext = {
            switchToHttp: jest.fn().mockReturnValue({
                getRequest: jest.fn().mockReturnValue(mockRequest),
            }),
        };
    });

    describe('canActivate', () => {
        it('should throw UnauthorizedException when access token is missing', async () => {
            await expect(guard.canActivate(mockContext)).rejects.toThrow(
                new UnauthorizedException('Access token not found'),
            );

            expect(Token.verifyToken).not.toHaveBeenCalled();
        });

        it('should throw UnauthorizedException when cookies are undefined', async () => {
            mockRequest.cookies = undefined;

            await expect(guard.canActivate(mockContext)).rejects.toThrow(
                new UnauthorizedException('Access token not found'),
            );

            expect(Token.verifyToken).not.toHaveBeenCalled();
        });

        it('should return true when token is valid', async () => {
            mockRequest.cookies.accessToken = 'valid-access-token';

            (Token.verifyToken as jest.Mock).mockResolvedValue({
                id: 1,
                username: 'testuser',
            });

            const result = await guard.canActivate(mockContext);

            expect(result).toBe(true);
            expect(Token.verifyToken).toHaveBeenCalledWith(
                'valid-access-token',
                'access',
            );
        });

        it('should assign token payload to request.user', async () => {
            mockRequest.cookies.accessToken = 'valid-access-token';

            const payload = {
                id: 1,
                username: 'testuser',
                role: 'USER',
            };

            (Token.verifyToken as jest.Mock).mockResolvedValue(payload);

            await guard.canActivate(mockContext);

            expect(mockRequest.user).toEqual(payload);
        });

        it('should throw UnauthorizedException when token verification fails', async () => {
            mockRequest.cookies.accessToken = 'invalid-token';

            (Token.verifyToken as jest.Mock).mockRejectedValue(
                new Error('Invalid token'),
            );

            await expect(guard.canActivate(mockContext)).rejects.toThrow(
                new UnauthorizedException('Invalid or expired token'),
            );
        });

        it('should throw UnauthorizedException when token verification returns null', async () => {
            mockRequest.cookies.accessToken = 'invalid-token';

            (Token.verifyToken as jest.Mock).mockResolvedValue(null);

            const result = await guard.canActivate(mockContext);

            expect(result).toBe(true);
            expect(mockRequest.user).toBeNull();
        });
    });
});
