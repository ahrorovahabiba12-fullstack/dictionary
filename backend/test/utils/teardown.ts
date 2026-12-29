import { INestApplication } from '@nestjs/common';

export async function teardownTestApp(app: INestApplication) {
    await app.close();
}