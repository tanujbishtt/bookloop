import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { parseEnv } from './config/env.js';
import { createLogger } from './lib/logger.js';
import { createApp } from './app.js';

function buildTestApp(mongoReady = true) {
  const env = parseEnv({
    NODE_ENV: 'test',
    PORT: '4000',
    CLIENT_URL: 'http://localhost:5173',
    MONGODB_URI: 'mongodb://127.0.0.1:27017/bookloop-test',
    LOG_LEVEL: 'silent',
  });
  return createApp({
    env,
    logger: createLogger('silent'),
    readinessChecks: {
      checkMongo: async () => mongoReady,
    },
  });
}

describe('server foundation', () => {
  it('responds ok on /healthz with security headers and x-request-id', async () => {
    const app = buildTestApp(false);
    const res = await request(app).get('/healthz');

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.headers['x-request-id']).toBeTruthy();
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['content-security-policy']).toContain("font-src 'self'");
  });

  it('checks MongoDB and Redis on /readyz (200 up, 503 if either is down)', async () => {
    const make = (mongoOk: boolean, redisOk: boolean) => {
      const env = parseEnv({
        NODE_ENV: 'test',
        PORT: '4000',
        CLIENT_URL: 'http://localhost:5173',
        MONGODB_URI: 'mongodb://127.0.0.1:27017/bookloop-test',
        LOG_LEVEL: 'silent',
      });
      return createApp({
        env,
        logger: createLogger('silent'),
        readinessChecks: {
          checkMongo: async () => mongoOk,
          checkRedis: async () => redisOk,
        },
      });
    };

    const readyRes = await request(make(true, true)).get('/readyz');
    expect(readyRes.status).toBe(200);
    expect(readyRes.body.data).toEqual({
      status: 'ready',
      checks: { mongo: 'up', redis: 'up' },
    });

    const mongoDownRes = await request(make(false, true)).get('/readyz');
    expect(mongoDownRes.status).toBe(503);
    expect(mongoDownRes.body.error.code).toBe('NOT_READY');

    const redisDownRes = await request(make(true, false)).get('/readyz');
    expect(redisDownRes.status).toBe(503);
    expect(redisDownRes.body.error.details).toEqual({ mongo: 'up', redis: 'down' });
  });

  it('blocks cross-site CSRF requests on state-changing API routes', async () => {
    const app = buildTestApp(true);

    const crossSite = await request(app)
      .post('/api/v1/users/me')
      .set('Sec-Fetch-Site', 'cross-site')
      .send({ name: 'Mallory' });
    expect(crossSite.status).toBe(403);
    expect(crossSite.body.error.code).toBe('CSRF_DENIED');

    const badOrigin = await request(app)
      .post('/api/v1/users/me')
      .set('Origin', 'https://attacker.example')
      .send({ name: 'Mallory' });
    expect(badOrigin.status).toBe(403);
    expect(['CORS_DENIED', 'CSRF_DENIED']).toContain(badOrigin.body.error.code);

    const badReferer = await request(app)
      .post('/api/v1/users/me')
      .set('Referer', 'https://attacker.example/evil')
      .send({ name: 'Mallory' });
    expect(badReferer.status).toBe(403);
    expect(badReferer.body.error.code).toBe('CSRF_DENIED');
  });

  it('allows configured CORS origin and denies unknown origins', async () => {
    const app = buildTestApp(true);

    const allowed = await request(app).get('/healthz').set('Origin', 'http://localhost:5173');
    expect(allowed.status).toBe(200);
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');

    const denied = await request(app).get('/healthz').set('Origin', 'https://evil.example');
    expect(denied.status).toBe(403);
    expect(denied.body.error.code).toBe('CORS_DENIED');
  });

  it('rejects NoSQL operator injection and prototype pollution keys', async () => {
    const app = buildTestApp(true);

    const bodyAttack = await request(app)
      .post('/api/v1/echo')
      .send({ email: { $ne: null } });
    expect(bodyAttack.status).toBe(400);
    expect(bodyAttack.body.error.code).toBe('INVALID_INPUT');

    const queryAttack = await request(app).get('/api/v1?filter[$gt]=1');
    expect(queryAttack.status).toBe(400);
    expect(queryAttack.body.error.code).toBe('INVALID_INPUT');

    const protoAttack = await request(app)
      .post('/api/v1/echo')
      .send('{"__proto__":{"isAdmin":true}}')
      .set('Content-Type', 'application/json');
    expect(protoAttack.status).toBe(400);
    expect(protoAttack.body.error.code).toBe('INVALID_INPUT');
  });

  it('returns structured 404 for unknown API routes', async () => {
    const res = await request(buildTestApp(true)).get('/api/v1/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.ok).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(res.body.requestId).toBeTruthy();
  });
});
