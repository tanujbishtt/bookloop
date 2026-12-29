import { MongoClient, type Db } from 'mongodb';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parseEnv } from './config/env.js';
import { createLogger } from './lib/logger.js';
import { createAuth } from './auth/better-auth.js';
import { createApp } from './app.js';
import type { EmailJobPayload } from './services/email/templates.js';

let mongod: MongoMemoryServer;
let client: MongoClient;
let db: Db;
const sentEmails: EmailJobPayload[] = [];

function makeApp(requireEmailVerification = false) {
  const env = parseEnv({
    NODE_ENV: 'test',
    PORT: '4000',
    CLIENT_URL: 'http://localhost:5173',
    BETTER_AUTH_URL: 'http://localhost:4000',
    BETTER_AUTH_SECRET: 'test-secret-with-at-least-32-random-chars-1234',
    MONGODB_URI: mongod.getUri('bookloop-auth-test'),
    ALLOWED_EMAIL_DOMAINS: 'geu.ac.in',
    LOG_LEVEL: 'silent',
  });

  const logger = createLogger('silent');
  const auth = createAuth({
    db,
    env,
    logger,
    requireEmailVerification,
    emailDispatcher: {
      async enqueue(payload) {
        sentEmails.push(payload);
      },
      async close() {},
    },
  });

  return createApp({
    env,
    logger,
    auth,
    db,
    readinessChecks: {
      checkMongo: async () => true,
      checkRedis: async () => true,
    },
  });
}

describe('Auth, RBAC, PII protection, and account deletion integration', () => {
  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    client = new MongoClient(mongod.getUri());
    await client.connect();
    db = client.db('bookloop-auth-test');
  });

  afterAll(async () => {
    await client?.close();
    await mongod?.stop();
  });

  it('rejects disallowed email domains on signup', async () => {
    const app = makeApp(false);
    const res = await request(app)
      .post('/api/auth/sign-up/email')
      .set('Origin', 'http://localhost:5173')
      .send({
        name: 'Outsider',
        email: 'outsider@gmail.com',
        password: 'a-strong-passphrase-123',
      });

    expect(res.status).toBe(403);
  });

  it('hashes passwords with Argon2id, enforces privacy & strict updates, and handles deletion', async () => {
    const app = makeApp(false);
    sentEmails.length = 0;

    // 1. Unauthenticated access must fail on all /api/v1/users routes (including public profile!)
    expect((await request(app).get('/api/v1/users/me')).status).toBe(401);
    expect((await request(app).get('/api/v1/users/some-id/public')).status).toBe(401);

    // 2. Sign up User A (allowed domain)
    const agentA = request.agent(app);
    const signupA = await agentA
      .post('/api/auth/sign-up/email')
      .set('Origin', 'http://localhost:5173')
      .send({
        name: 'Asha Verma',
        email: 'asha@geu.ac.in',
        password: 'asha-strong-password-123',
      });
    expect(signupA.status).toBe(200);
    const userAId: string = signupA.body.user.id;

    // Confirm password stored in account collection uses Argon2id (NOT scrypt or plaintext)
    const accountA = await db.collection('account').findOne({ providerId: 'credential' });
    expect(accountA).toBeTruthy();
    expect(String(accountA?.password ?? '')).toMatch(/^\$argon2id\$/);

    // Confirm verification email was enqueued
    expect(sentEmails.some((e) => e.type === 'verify_email' && e.to === 'asha@geu.ac.in')).toBe(
      true,
    );

    // 3. Sign up User B
    const agentB = request.agent(app);
    const signupB = await agentB
      .post('/api/auth/sign-up/email')
      .set('Origin', 'http://localhost:5173')
      .send({
        name: 'Rohan Singh',
        email: 'rohan@geu.ac.in',
        password: 'rohan-strong-password-123',
      });
    expect(signupB.status).toBe(200);
    const userBId: string = signupB.body.user.id;

    // 4. User A reading User B's public profile NEVER sees email, role, or isBanned
    const publicB = await agentA.get(`/api/v1/users/${userBId}/public`);
    expect(publicB.status).toBe(200);
    expect(publicB.body.data.name).toBe('Rohan Singh');
    expect(publicB.body.data.email).toBeUndefined();
    expect(publicB.body.data.role).toBeUndefined();
    expect(publicB.body.data.isBanned).toBeUndefined();

    // 5. User A cannot escalate role via PATCH /api/v1/users/me
    const escalate = await agentA
      .patch('/api/v1/users/me')
      .set('Origin', 'http://localhost:5173')
      .send({ name: 'Asha', role: 'admin' });
    expect(escalate.status).toBe(400);
    expect(escalate.body.error.code).toBe('VALIDATION_ERROR');

    // Valid profile update works
    const patchOk = await agentA
      .patch('/api/v1/users/me')
      .set('Origin', 'http://localhost:5173')
      .send({ campus: 'Main Campus', bio: 'CS final year' });
    expect(patchOk.status).toBe(200);
    expect(patchOk.body.data.campus).toBe('Main Campus');

    // 6. Banned user cannot access /me or log in
    await db
      .collection('user')
      .updateOne({ email: 'rohan@geu.ac.in' }, { $set: { isBanned: true, bannedAt: new Date() } });
    expect((await agentB.get('/api/v1/users/me')).status).toBe(401);
    const bannedLogin = await request(app)
      .post('/api/auth/sign-in/email')
      .set('Origin', 'http://localhost:5173')
      .send({ email: 'rohan@geu.ac.in', password: 'rohan-strong-password-123' });
    expect(bannedLogin.status).toBe(403);

    // 7. Account deletion requires correct password + DELETE literal
    const wrongPw = await agentA
      .delete('/api/v1/users/me')
      .set('Origin', 'http://localhost:5173')
      .send({ password: 'wrong-password', confirmText: 'DELETE' });
    expect(wrongPw.status).toBe(401);
    expect(wrongPw.body.error.code).toBe('INVALID_PASSWORD');

    const delOk = await agentA
      .delete('/api/v1/users/me')
      .set('Origin', 'http://localhost:5173')
      .send({ password: 'asha-strong-password-123', confirmText: 'DELETE' });
    expect(delOk.status).toBe(200);
    expect(delOk.body.data.deleted).toBe(true);

    // Old session immediately invalid & PII anonymized
    expect((await agentA.get('/api/v1/users/me')).status).toBe(401);
    const deletedDoc = await db
      .collection('user')
      .findOne({ email: `deleted+${userAId}@deleted.invalid` });
    expect(deletedDoc?.name).toBe('Deleted User');
    expect(deletedDoc?.deletedAt).toBeTruthy();
  });
});
