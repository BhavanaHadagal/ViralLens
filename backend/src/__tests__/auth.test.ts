import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { clearTestDatabase, setupTestDatabase, teardownTestDatabase } from './testHelper.js';

const app = createApp();

describe('Authentication API (/api/auth)', () => {
  beforeAll(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  it('registers a new user successfully and excludes password hash', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Alice Vance',
      email: 'alice@example.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeTypeOf('string');
    expect(res.body.data.user).toMatchObject({
      name: 'Alice Vance',
      email: 'alice@example.com',
    });
    expect(res.body.data.user.password).toBeUndefined();
    expect(res.headers['set-cookie']).toBeDefined();
  });

  it('prevents duplicate email registration (case-insensitive)', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Alice Vance',
      email: 'alice@example.com',
      password: 'Password123!',
    });

    const dupRes = await request(app).post('/api/auth/register').send({
      name: 'Alice Duplicate',
      email: 'ALICE@example.com',
      password: 'Password456!',
    });

    expect(dupRes.status).toBe(409);
    expect(dupRes.body.success).toBe(false);
    expect(dupRes.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
  });

  it('rejects invalid email and short password on registration', async () => {
    const invalidEmail = await request(app).post('/api/auth/register').send({
      name: 'Bob',
      email: 'not-an-email',
      password: 'Password123!',
    });
    expect(invalidEmail.status).toBe(400);
    expect(invalidEmail.body.success).toBe(false);

    const shortPassword = await request(app).post('/api/auth/register').send({
      name: 'Bob',
      email: 'bob@example.com',
      password: '123',
    });
    expect(shortPassword.status).toBe(400);
    expect(shortPassword.body.success).toBe(false);
  });

  it('logs in with valid credentials and rejects incorrect password', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Carol Danvers',
      email: 'carol@example.com',
      password: 'StrongPassword99!',
    });

    const badLogin = await request(app).post('/api/auth/login').send({
      email: 'carol@example.com',
      password: 'WrongPassword!',
    });
    expect(badLogin.status).toBe(401);
    expect(badLogin.body.error.code).toBe('INVALID_CREDENTIALS');

    const goodLogin = await request(app).post('/api/auth/login').send({
      email: 'carol@example.com',
      password: 'StrongPassword99!',
    });
    expect(goodLogin.status).toBe(200);
    expect(goodLogin.body.success).toBe(true);
    expect(goodLogin.body.data.token).toBeTypeOf('string');
    expect(goodLogin.body.data.user.password).toBeUndefined();
  });

  it('rejects unauthenticated access to /api/auth/me and accepts valid Bearer token or cookie', async () => {
    const unauth = await request(app).get('/api/auth/me');
    expect(unauth.status).toBe(401);

    const reg = await request(app).post('/api/auth/register').send({
      name: 'David Kim',
      email: 'david@example.com',
      password: 'Password123!',
    });
    const token = reg.body.data.token;
    const cookies = reg.headers['set-cookie'];

    const withBearer = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(withBearer.status).toBe(200);
    expect(withBearer.body.data.user.email).toBe('david@example.com');

    const withCookie = await request(app).get('/api/auth/me').set('Cookie', cookies);
    expect(withCookie.status).toBe(200);
    expect(withCookie.body.data.user.email).toBe('david@example.com');
  });
});

