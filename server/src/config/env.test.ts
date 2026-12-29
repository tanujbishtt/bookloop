import { describe, expect, it } from 'vitest';
import { parseEnv } from './env.js';

const baseEnv = {
  NODE_ENV: 'development',
  PORT: '4000',
  CLIENT_URL: 'http://localhost:5173',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/bookloop',
  REDIS_URL: 'redis://127.0.0.1:6379',
  ALLOWED_EMAIL_DOMAINS: '',
};

const validProdEnv = {
  ...baseEnv,
  NODE_ENV: 'production',
  ALLOWED_EMAIL_DOMAINS: 'GEU.ac.in, student.geu.ac.in',
  SEARCH_BACKEND: 'atlas',
  BREVO_API_KEY: 'xkeysib-test-placeholder-not-real',
  BETTER_AUTH_SECRET: '0123456789abcdef0123456789abcdef0123456789abcdef',
  BETTER_AUTH_URL: 'https://bookloop.example',
  CLOUDINARY_CLOUD_NAME: 'bookloop-test',
  CLOUDINARY_API_KEY: 'test-key',
  CLOUDINARY_API_SECRET: 'test-secret',
};

describe('parseEnv', () => {
  it('allows empty ALLOWED_EMAIL_DOMAINS in development', () => {
    const env = parseEnv(baseEnv);
    expect(env.allowedEmailDomains).toEqual([]);
    expect(env.searchBackend).toBe('fallback');
  });

  it('fails startup in production when ALLOWED_EMAIL_DOMAINS is empty', () => {
    expect(() =>
      parseEnv({
        ...validProdEnv,
        ALLOWED_EMAIL_DOMAINS: '   ',
      }),
    ).toThrow(/ALLOWED_EMAIL_DOMAINS/);
  });

  it('blocks SEARCH_BACKEND=fallback in production', () => {
    expect(() =>
      parseEnv({
        ...validProdEnv,
        SEARCH_BACKEND: 'fallback',
      }),
    ).toThrow(/SEARCH_BACKEND/);
  });

  it('requires BREVO_API_KEY, real secret, and https URL in production', () => {
    expect(() => parseEnv({ ...validProdEnv, BREVO_API_KEY: '' })).toThrow(/BREVO_API_KEY/);
    expect(() =>
      parseEnv({
        ...validProdEnv,
        BETTER_AUTH_SECRET: 'dev-only-change-me-in-env-32-chars-minimum!',
      }),
    ).toThrow(/BETTER_AUTH_SECRET/);
    expect(() => parseEnv({ ...validProdEnv, BETTER_AUTH_URL: 'http://bookloop.example' })).toThrow(
      /https/,
    );
  });

  it('accepts valid production configuration and parses domains', () => {
    const env = parseEnv(validProdEnv);
    expect(env.isProduction).toBe(true);
    expect(env.allowedEmailDomains).toEqual(['geu.ac.in', 'student.geu.ac.in']);
    expect(env.searchBackend).toBe('atlas');
  });

  it('rejects invalid MONGODB_URI and REDIS_URL', () => {
    expect(() => parseEnv({ ...baseEnv, MONGODB_URI: 'postgres://localhost/db' })).toThrow(
      /MONGODB_URI/,
    );
    expect(() => parseEnv({ ...baseEnv, REDIS_URL: 'http://localhost:6379' })).toThrow(/REDIS_URL/);
  });
});
