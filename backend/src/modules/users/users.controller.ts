import {
  Controller, Get, Post, Body, Patch, Param, Delete,
  ParseIntPipe, UseInterceptors, UploadedFile, BadRequestException, Query, Req,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { mkdir, writeFile } from 'fs/promises';
import { randomBytes } from 'crypto';
import { join } from 'path';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UseGuards } from '@nestjs/common';
import { AuthGuard } from '../../common/guard/jwt-auth.guard';
import { AccessRoles } from '../../common/decorator/roles.decorator';
import { RolesGuard } from '../../common/guard/roles.guard';
import { Roles } from '../../common/enum';
import { ApiCookieAuth } from '@nestjs/swagger';
import type { Request } from 'express';
import { IsArray, IsBoolean, IsInt } from 'class-validator';

class UserStatusDto { @IsBoolean() is_active!: boolean; }
class UserRolesDto { @IsArray() @IsInt({ each: true }) roleIds!: number[]; }

@ApiCookieAuth('accessToken')
@UseGuards(AuthGuard, RolesGuard)
@AccessRoles(Roles.SUPERADMIN)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) { }

  // Rasm avval yuklanadi, so'ng yo'li profile_image sifatida saqlanadi
  @Post('profile/image')
  @UseInterceptors(
    FileInterceptor('image', {
      limits: {
        fileSize: 2 * 1024 * 1024,
      },
    }),
  )
  async uploadImage(
    @UploadedFile()
    file?: {
      mimetype: string;
      buffer: Buffer;
      size: number;
    },
  ) {
    console.log('FILE:', file);
    console.log('SIZE:', file?.size);
    console.log('MIMETYPE:', file?.mimetype);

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

    return {
      path: `uploads/avatars/${name}`,
    };
  }


  @Post()
  create(@Body() createUserDto: CreateUserDto) {
    return this.usersService.create(createUserDto);
  }

  @Get()
  findAll(@Query() query: { page?: string; limit?: string; search?: string; status?: string; role_id?: string; registered_from?: string; registered_to?: string; sortBy?: string; sortOrder?: string }) {
    return this.usersService.findAll(query);
  }

  @Patch(':id/status')
  setStatus(@Param('id', ParseIntPipe) id: number, @Body() dto: UserStatusDto, @Req() req: Request & { user?: { sub: number } }) {
    return this.usersService.setStatus(id, dto.is_active, req.user?.sub);
  }

  @Patch(':id/roles')
  assignRoles(@Param('id', ParseIntPipe) id: number, @Body() dto: UserRolesDto, @Req() req: Request & { user?: { sub: number } }) {
    return this.usersService.assignRoles(id, dto.roleIds, req.user?.sub);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.findOne(id);
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() updateUserDto: UpdateUserDto) {
    return this.usersService.update(id, updateUserDto);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number, @Req() req: Request & { user?: { sub: number } }) {
    return this.usersService.remove(id, req.user?.sub);
  }
}
