import { describe, expect, it } from 'vitest';
import { parseEnv } from './env.js';

const baseEnv = {
  NODE_ENV: 'development',
  PORT: '4000',
  CLIENT_URL: 'http://localhost:5173',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/bookloop',
  ALLOWED_EMAIL_DOMAINS: '',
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
        ...baseEnv,
        NODE_ENV: 'production',
        ALLOWED_EMAIL_DOMAINS: '   ',
      }),
    ).toThrow(/ALLOWED_EMAIL_DOMAINS/);
  });

  it('blocks SEARCH_BACKEND=fallback in production', () => {
    expect(() =>
      parseEnv({
        ...baseEnv,
        NODE_ENV: 'production',
        ALLOWED_EMAIL_DOMAINS: 'geu.ac.in',
        SEARCH_BACKEND: 'fallback',
      }),
    ).toThrow(/SEARCH_BACKEND/);
  });

  it('accepts valid production configuration and parses domains', () => {
    const env = parseEnv({
      ...baseEnv,
      NODE_ENV: 'production',
      ALLOWED_EMAIL_DOMAINS: 'GEU.ac.in, student.geu.ac.in',
      SEARCH_BACKEND: 'atlas',
    });
    expect(env.isProduction).toBe(true);
    expect(env.allowedEmailDomains).toEqual(['geu.ac.in', 'student.geu.ac.in']);
    expect(env.searchBackend).toBe('atlas');
  });

  it('rejects invalid MONGODB_URI', () => {
    expect(() =>
      parseEnv({
        ...baseEnv,
        MONGODB_URI: 'postgres://localhost/db',
      }),
    ).toThrow(/MONGODB_URI/);
  });
});
