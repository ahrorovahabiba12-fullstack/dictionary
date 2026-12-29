import {
    INestApplication,
    ValidationPipe,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/config/database/prisma.service';
import { getTestDatabaseUrl } from './test-database';
import morgan from 'morgan';
import { join } from 'path';
import { NestExpressApplication } from '@nestjs/platform-express';

export interface TestApp {
    app: INestApplication;
    prisma: PrismaService;
}

export async function createTestApp(): Promise<TestApp> {
    getTestDatabaseUrl();

    const moduleFixture: TestingModule = await Test.createTestingModule({
        imports: [AppModule],
    }).compile();

    const app = moduleFixture.createNestApplication<NestExpressApplication>();

    app.useGlobalPipes(
        new ValidationPipe({
            whitelist: true,
            forbidNonWhitelisted: true,
            transform: true,
        }),
    );

    app.use(morgan('dev'));

    app.useStaticAssets(join(__dirname, '..', 'uploads'), {
        prefix: '/uploads/',
    });

    await app.init();

    const prisma = app.get(PrismaService);

    return { app, prisma };
}