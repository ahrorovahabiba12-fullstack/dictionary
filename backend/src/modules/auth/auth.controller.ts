import {
    Body,
    Controller,
    Post,
    Get,
    Res,
    Req,
    UnauthorizedException,
    UseGuards,
} from '@nestjs/common';

import type { Response, Request } from 'express';

import { AuthService } from './auth.service';
import { SignInDto } from './dto/sign-in.dto';
import { AuthGuard } from '../../common/guard/jwt-auth.guard';
import {
    UploadedFile,
    UseInterceptors,
    BadRequestException,
} from '@nestjs/common';

import { FileInterceptor } from '@nestjs/platform-express';
import { mkdir, writeFile } from 'fs/promises';
import { join } from 'path';
import { randomBytes } from 'crypto';

@Controller('auth')
export class AuthController {
    constructor(private readonly authService: AuthService) { }

    @Post('signin')
    async signin(
        @Body() signInDto: SignInDto,
        @Res({ passthrough: true }) res: Response,
    ) {
        return this.authService.signin(
            signInDto.username,
            signInDto.password,
            res,
        );
    }


    @UseGuards(AuthGuard)
    @Get('me')
    getMe(@Req() req: Request & { user: { sub: number } }) {
        return this.authService.getMe(req.user.sub);
    }

    @Post('refresh')
    async refreshToken(
        @Req() req: Request,
        @Res({ passthrough: true }) res: Response,
    ) {
        const refreshToken = req.cookies?.refreshToken;

        if (!refreshToken) {
            throw new UnauthorizedException('Refresh token topilmadi');
        }

        return this.authService.refreshToken(refreshToken, res);
    }

    @Post('signout')
    async signOut(@Res({ passthrough: true }) res: Response) {
        return this.authService.signOut(res);
    }
    @UseGuards(AuthGuard)
@Post('profile/image')
@UseInterceptors(
    FileInterceptor('image', {
        limits: {
            fileSize: 2 * 1024 * 1024,
        },
    }),
)
async uploadProfileImage(
    @Req() req: Request & { user: { sub: number } },
    @UploadedFile()
    file?: {
        mimetype: string;
        buffer: Buffer;
        size: number;
    },
) {
    if (!file) {
        throw new BadRequestException('Rasm yuklanmagan');
    }

    const extensions: Record<string, string> = {
        'image/jpeg': '.jpg',
        'image/png': '.png',
        'image/webp': '.webp',
    };

    const extension = extensions[file.mimetype];

    if (!extension) {
        throw new BadRequestException(
            'Faqat JPG, PNG yoki WEBP rasm yuklang',
        );
    }

    const dir = join(process.cwd(), 'uploads', 'avatars');

    const name = `${Date.now()}-${randomBytes(4).toString('hex')}${extension}`;

    await mkdir(dir, { recursive: true });

    await writeFile(join(dir, name), file.buffer);

    const imagePath = `uploads/avatars/${name}`;

    return this.authService.updateProfileImage(
        req.user.sub,
        imagePath,
    );
}
}