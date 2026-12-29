import 'dotenv/config';
import { INestApplication } from '@nestjs/common';
import request = require('supertest');
import { createTestApp } from './utils/test-app';
import { teardownTestApp } from './utils/teardown';
import { env } from '../src/config';

describe('AuthController (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    ({ app } = await createTestApp());
  });

  afterAll(async () => {
    if (app) {
      await teardownTestApp(app);
    }
  });

  it('POST /auth/signin -> should respond with a JWT token and 201', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/signin')
      .send({
        username: env.SUPERADMIN.USERNAME,
        password: env.SUPERADMIN.PASSWORD,
      })
      .expect(201);

    expect(res.body.data.accessToken).toBeDefined();
    expect(res.body.data.user).toBeDefined();
  });
});