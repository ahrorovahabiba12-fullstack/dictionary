
import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';
import { Crypt } from '../../infrastructure/Crypt';
import { Roles } from '../../common/enum';
import { successRes } from '../../common/helper/success-response';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UsersService } from './users.service';

describe('UsersService', () => {
    let service: UsersService;

    const mockPrisma = {
        users: {
            findUnique: jest.fn(),
            findMany: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
        },
        roles: {
            findUnique: jest.fn(),
        },
        userRoles: {
            deleteMany: jest.fn(),
        },
    };

    const createUserDto = {
        username: 'testuser',
        first_name: 'Test',
        last_name: 'User',
        profile_image: 'profile.png',
        gender: 'male',
        birth_date: '2005-01-15',
        password: 'password123',
        phone_number: '+998901234567',
    } as CreateUserDto;

    const updateUserDto = {
        first_name: 'Updated',
        last_name: 'User',
    } as UpdateUserDto;

    const mockUser = {
        id: 1,
        username: 'testuser',
        first_name: 'Test',
        last_name: 'User',
        profile_image: 'profile.png',
        gender: 'MALE',
        birth_date: new Date('2005-01-15'),
        phone_number: '+998901234567',
    };

    beforeEach(() => {
        jest.clearAllMocks();
        service = new UsersService(
            mockPrisma as unknown as PrismaService,
        );
    });

    afterAll(() => {
        jest.restoreAllMocks();
    });

    describe('create', () => {
        it('should create a user successfully', async () => {
            mockPrisma.users.findUnique.mockResolvedValue(null);

            mockPrisma.roles.findUnique.mockResolvedValue({
                id: 2,
                title: Roles.USER,
            });

            jest.spyOn(Crypt, 'hash').mockResolvedValue('hashed_password');

            mockPrisma.users.create.mockResolvedValue(mockUser);

            const result = await service.create(createUserDto);

            expect(mockPrisma.users.findUnique).toHaveBeenCalledWith({
                where: { username: createUserDto.username },
            });

            expect(mockPrisma.roles.findUnique).toHaveBeenCalledWith({
                where: { title: Roles.USER },
            });

            expect(Crypt.hash).toHaveBeenCalledWith(createUserDto.password);

            expect(mockPrisma.users.create).toHaveBeenCalledWith({
                data: {
                    username: createUserDto.username,
                    first_name: createUserDto.first_name,
                    last_name: createUserDto.last_name,
                    profile_image: createUserDto.profile_image,
                    gender: createUserDto.gender,
                    birth_date: new Date(createUserDto.birth_date),
                    password: 'hashed_password',
                    phone_number: createUserDto.phone_number,
                    userRoles: {
                        create: {
                            role_id: 2,
                        },
                    },
                },
                omit: {
                    password: true,
                },
            });

            expect(result).toEqual(await successRes(mockUser, 201));
        });

        it('should throw ConflictException if username already exists', async () => {
            mockPrisma.users.findUnique.mockResolvedValue(mockUser);

            await expect(
                service.create(createUserDto),
            ).rejects.toThrow(
                new ConflictException('Username already exists'),
            );

            expect(mockPrisma.roles.findUnique).not.toHaveBeenCalled();
            expect(Crypt.hash).not.toHaveBeenCalled();
            expect(mockPrisma.users.create).not.toHaveBeenCalled();
        });

        it('should throw NotFoundException if USER role does not exist', async () => {
            mockPrisma.users.findUnique.mockResolvedValue(null);
            mockPrisma.roles.findUnique.mockResolvedValue(null);

            await expect(
                service.create(createUserDto),
            ).rejects.toThrow(
                new NotFoundException('USER role not found'),
            );

            expect(Crypt.hash).not.toHaveBeenCalled();
            expect(mockPrisma.users.create).not.toHaveBeenCalled();
        });

        it('should propagate error if password hashing fails', async () => {
            mockPrisma.users.findUnique.mockResolvedValue(null);
            mockPrisma.roles.findUnique.mockResolvedValue({
                id: 2,
                title: Roles.USER,
            });

            jest.spyOn(Crypt, 'hash').mockRejectedValue(
                new Error('Hashing failed'),
            );

            await expect(
                service.create(createUserDto),
            ).rejects.toThrow('Hashing failed');

            expect(mockPrisma.users.create).not.toHaveBeenCalled();
        });

        it('should propagate error if user creation fails', async () => {
            mockPrisma.users.findUnique.mockResolvedValue(null);
            mockPrisma.roles.findUnique.mockResolvedValue({
                id: 2,
                title: Roles.USER,
            });

            jest.spyOn(Crypt, 'hash').mockResolvedValue('hashed_password');

            mockPrisma.users.create.mockRejectedValue(
                new Error('Database error'),
            );

            await expect(
                service.create(createUserDto),
            ).rejects.toThrow('Database error');
        });
    });

    describe('findAll', () => {
        it('should return all users', async () => {
            const users = [mockUser, { ...mockUser, id: 2 }];

            mockPrisma.users.findMany.mockResolvedValue(users);

            const result = await service.findAll();

            expect(mockPrisma.users.findMany).toHaveBeenCalledWith({
                omit: {
                    password: true,
                },
            });

            expect(result).toEqual(await successRes(users));
        });

        it('should return an empty list if no users exist', async () => {
            mockPrisma.users.findMany.mockResolvedValue([]);

            const result = await service.findAll();

            expect(result).toEqual(await successRes([]));
        });

        it('should propagate error if fetching users fails', async () => {
            mockPrisma.users.findMany.mockRejectedValue(
                new Error('Database error'),
            );

            await expect(service.findAll()).rejects.toThrow(
                'Database error',
            );
        });
    });

    describe('findOne', () => {
        it('should return a user by ID', async () => {
            mockPrisma.users.findUnique.mockResolvedValue(mockUser);

            const result = await service.findOne(1);

            expect(mockPrisma.users.findUnique).toHaveBeenCalledWith({
                where: { id: 1 },
                omit: {
                    password: true,
                },
            });

            expect(result).toEqual(await successRes(mockUser));
        });

        it('should throw NotFoundException if user does not exist', async () => {
            mockPrisma.users.findUnique.mockResolvedValue(null);

            await expect(
                service.findOne(999),
            ).rejects.toThrow(
                new NotFoundException('User not found'),
            );
        });

        it('should propagate error if database query fails', async () => {
            mockPrisma.users.findUnique.mockRejectedValue(
                new Error('Database error'),
            );

            await expect(service.findOne(1)).rejects.toThrow(
                'Database error',
            );
        });
    });

    describe('update', () => {
        it('should update a user successfully', async () => {
            const updatedUser = {
                ...mockUser,
                ...updateUserDto,
            };

            mockPrisma.users.findUnique.mockResolvedValue(mockUser);
            mockPrisma.users.update.mockResolvedValue(updatedUser);

            const result = await service.update(1, updateUserDto);

            expect(mockPrisma.users.findUnique).toHaveBeenCalledWith({
                where: { id: 1 },
                omit: {
                    password: true,
                },
            });

            expect(mockPrisma.users.update).toHaveBeenCalledWith({
                where: { id: 1 },
                data: { ...updateUserDto },
                omit: { password: true },
            });

            expect(result).toEqual(await successRes(updatedUser));
        });

        it('should throw NotFoundException if user does not exist', async () => {
            mockPrisma.users.findUnique.mockResolvedValue(null);

            await expect(
                service.update(999, updateUserDto),
            ).rejects.toThrow(
                new NotFoundException('User not found'),
            );

            expect(mockPrisma.users.update).not.toHaveBeenCalled();
        });

        it('should propagate error if updating user fails', async () => {
            mockPrisma.users.findUnique.mockResolvedValue(mockUser);

            mockPrisma.users.update.mockRejectedValue(
                new Error('Update failed'),
            );

            await expect(
                service.update(1, updateUserDto),
            ).rejects.toThrow('Update failed');
        });
    });

    describe('remove', () => {
        it('should remove a user and their role relations', async () => {
            mockPrisma.users.findUnique.mockResolvedValue(mockUser);
            mockPrisma.userRoles.deleteMany.mockResolvedValue({ count: 1 });
            mockPrisma.users.delete.mockResolvedValue(mockUser);

            const result = await service.remove(1);

            expect(mockPrisma.users.findUnique).toHaveBeenCalledWith({
                where: { id: 1 },
                omit: {
                    password: true,
                },
            });

            expect(mockPrisma.userRoles.deleteMany).toHaveBeenCalledWith({
                where: { user_id: 1 },
            });

            expect(mockPrisma.users.delete).toHaveBeenCalledWith({
                where: { id: 1 },
            });

            expect(result).toEqual(await successRes({}));
        });

        it('should throw NotFoundException if user does not exist', async () => {
            mockPrisma.users.findUnique.mockResolvedValue(null);

            await expect(
                service.remove(999),
            ).rejects.toThrow(
                new NotFoundException('User not found'),
            );

            expect(mockPrisma.userRoles.deleteMany).not.toHaveBeenCalled();
            expect(mockPrisma.users.delete).not.toHaveBeenCalled();
        });

        it('should propagate error if deleting role relations fails', async () => {
            mockPrisma.users.findUnique.mockResolvedValue(mockUser);

            mockPrisma.userRoles.deleteMany.mockRejectedValue(
                new Error('Delete relations failed'),
            );

            await expect(service.remove(1)).rejects.toThrow(
                'Delete relations failed',
            );

            expect(mockPrisma.users.delete).not.toHaveBeenCalled();
        });

        it('should propagate error if deleting user fails', async () => {
            mockPrisma.users.findUnique.mockResolvedValue(mockUser);

            mockPrisma.userRoles.deleteMany.mockResolvedValue({ count: 1 });

            mockPrisma.users.delete.mockRejectedValue(
                new Error('Delete user failed'),
            );

            await expect(service.remove(1)).rejects.toThrow(
                'Delete user failed',
            );
        });
    });
});
