import {
    Injectable,
    UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';
import { Crypt } from '../../infrastructure/Crypt';
import { Token } from '../../infrastructure/Token';
import { IPayload } from '../../common/interface/IPayload.interface';
import { successRes } from '../../common/helper/success-response';
import type { Response } from 'express';

@Injectable()
export class AuthService {
    constructor(private readonly prisma: PrismaService) { }

    async signin(username: string, password: string, res: Response,) {
        const user = await this.prisma.users.findUnique({
            where: { username },
            include: {
                userRoles: {
                    include: {
                        role: true,
                    },
                },
            },
        });

        if (!user || !user.is_active || user.deleted_at) {
            throw new UnauthorizedException('Username yoki parol noto‘g‘ri yoki hisob faol emas');
        }

        const isPasswordValid = await Crypt.compare(password, user.password);

        if (!isPasswordValid) {
            throw new UnauthorizedException('Username yoki parol noto‘g‘ri');
        }

        await this.prisma.users.update({ where: { id: user.id }, data: { last_login: new Date() } });

        const role = user.userRoles[0]?.role.title;

        if (!role) {
            throw new UnauthorizedException('Foydalanuvchiga rol biriktirilmagan');
        }

        const payload: IPayload = {
            sub: user.id,
            role,
        };

        const { accessToken, refreshToken } = await Token.getToken(payload);

        Token.setCookie(res, accessToken, refreshToken);

        const { password: _, ...data } = user;

        return successRes({ user: data, accessToken }, 200);
    }


    async getMe(userId: number) {
        const user = await this.prisma.users.findUnique({
            where: { id: userId },
            omit: { password: true },
            include: {
                userRoles: {
                    include: {
                        role: true,
                    },
                },
            },
        });

        if (!user) {
            throw new UnauthorizedException('Foydalanuvchi topilmadi');
        }

        return successRes({ user });
    }

    async refreshToken(refreshToken: string, res: Response) {
        const verifiedData = await Token.verifyToken(refreshToken, 'refresh');

        const user = await this.prisma.users.findUnique({
            where: {
                id: verifiedData.sub,
            },
            include: {
                userRoles: {
                    include: {
                        role: true,
                    },
                },
            },
        });

        if (!user || !user.is_active || user.deleted_at) {
            throw new UnauthorizedException('Foydalanuvchi topilmadi yoki hisob faol emas');
        }

        const role = user.userRoles[0]?.role.title;

        if (!role) {
            throw new UnauthorizedException('Foydalanuvchiga rol biriktirilmagan');
        }

        const payload: IPayload = {
            sub: user.id,
            role,
        };

        const { accessToken } = await Token.getToken(payload);

        Token.setCookie(res, accessToken);

        const { password: _, ...data } = user;

        return successRes({ user: data }, 200);
    }

    async signOut(res: Response) {
        Token.clearCookie(res);
        return successRes({ message: 'Tizimdan muvaffaqiyatli chiqildi' });
    }

    async updateProfileImage(userId: number, imagePath: string) {
        return this.prisma.users.update({
            where: {
                id: userId,
            },
            data: {
                profile_image: imagePath,
            },
            select: {
                id: true,
                username: true,
                profile_image: true,
            },
        });
    }
}