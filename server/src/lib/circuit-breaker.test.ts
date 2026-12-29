import { describe, expect, it, vi } from 'vitest';
import { hashPasswordArgon2id, verifyPasswordArgon2id } from './password.js';
import { CircuitBreaker, CircuitOpenError } from './circuit-breaker.js';
import { AppError } from './errors.js';
import { isCloudinaryProviderFailure } from '../services/uploads/cloudinary.js';
import { renderEmailTemplate } from '../services/email/templates.js';
import { BrevoEmailProvider, parseSender } from '../services/email/brevo.js';
import { createLogger } from './logger.js';

describe('Argon2id password hashing', () => {
  it('hashes with Argon2id and verifies matching/non-matching passwords', async () => {
    const hashed = await hashPasswordArgon2id('correct-horse-battery-staple');
    expect(hashed.startsWith('$argon2id$')).toBe(true);
    expect(hashed).not.toContain('correct-horse');
    expect(
      await verifyPasswordArgon2id({ hash: hashed, password: 'correct-horse-battery-staple' }),
    ).toBe(true);
    expect(await verifyPasswordArgon2id({ hash: hashed, password: 'wrong-password' })).toBe(false);
  });
});

describe('CircuitBreaker', () => {
  it('opens after threshold failures and closes after reset timeout', async () => {
    vi.useFakeTimers();
    try {
      const breaker = new CircuitBreaker({
        name: 'test',
        failureThreshold: 2,
        resetTimeoutMs: 1000,
        timeoutMs: 500,
      });

      await expect(breaker.execute(async () => Promise.reject(new Error('boom')))).rejects.toThrow(
        'boom',
      );
      expect(breaker.getState()).toBe('closed');

      await expect(breaker.execute(async () => Promise.reject(new Error('boom')))).rejects.toThrow(
        'boom',
      );
      expect(breaker.getState()).toBe('open');

      await expect(breaker.execute(async () => 'ok')).rejects.toThrow(CircuitOpenError);

      vi.advanceTimersByTime(1001);
      expect(breaker.getState()).toBe('half_open');
      expect(await breaker.execute(async () => 'recovered')).toBe('recovered');
      expect(breaker.getState()).toBe('closed');
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not trip when shouldCountFailure returns false for user/4xx errors', async () => {
    const breaker = new CircuitBreaker({
      name: 'cloudinary-test',
      failureThreshold: 3,
      resetTimeoutMs: 1000,
      timeoutMs: 500,
      shouldCountFailure: isCloudinaryProviderFailure,
    });

    // 6 consecutive user/4xx errors MUST keep the circuit closed
    for (let i = 0; i < 6; i += 1) {
      await expect(
        breaker.execute(async () => {
          throw new AppError(400, 'INVALID_FILE_TYPE', 'Bad image type');
        }),
      ).rejects.toThrow('Bad image type');
      await expect(
        breaker.execute(async () => {
          throw { http_code: 404, message: 'Not found' };
        }),
      ).rejects.toMatchObject({ http_code: 404 });
    }
    expect(breaker.getState()).toBe('closed');
    expect(await breaker.execute(async () => 'still-healthy')).toBe('still-healthy');

    // Genuine 5xx provider faults DO trip the breaker
    for (let i = 0; i < 3; i += 1) {
      await expect(
        breaker.execute(async () => {
          throw { http_code: 500, message: 'Provider down' };
        }),
      ).rejects.toMatchObject({ http_code: 500 });
    }
    expect(breaker.getState()).toBe('open');
  });
});

describe('Email templates & Brevo provider', () => {
  it('escapes HTML and rejects unsafe action URLs', () => {
    const rendered = renderEmailTemplate({
      type: 'verify_email',
      to: 'a@geu.ac.in',
      name: '<script>alert(1)</script>',
      url: 'https://bookloop.example/verify?token=abc',
      idempotencyKey: 'k1',
    });
    expect(rendered.html).not.toContain('<script>');
    expect(rendered.html).toContain('&lt;script&gt;');

    expect(() =>
      renderEmailTemplate({
        type: 'password_reset',
        to: 'a@geu.ac.in',
        name: 'Asha',
        url: 'javascript:alert(1)',
        idempotencyKey: 'k2',
      }),
    ).toThrow(/http or https/);
  });

  it('parses sender header and skips network call in dev without API key', async () => {
    expect(parseSender('BookLoop Team <hello@bookloop.example>')).toEqual({
      name: 'BookLoop Team',
      email: 'hello@bookloop.example',
    });
    expect(parseSender('hello@bookloop.example')).toEqual({
      name: 'BookLoop',
      email: 'hello@bookloop.example',
    });

    const devProvider = new BrevoEmailProvider({
      apiKey: '',
      from: 'BookLoop <noreply@example.com>',
      timeoutMs: 2000,
      logger: createLogger('silent'),
      isProduction: false,
    });
    const res = await devProvider.send({
      type: 'verify_email',
      to: 'a@geu.ac.in',
      name: 'Asha',
      url: 'https://bookloop.example/verify',
      idempotencyKey: 'dev1',
    });
    expect(res.messageId).toBe('dev-noop:dev1');

    const prodProvider = new BrevoEmailProvider({
      apiKey: '',
      from: 'BookLoop <noreply@example.com>',
      timeoutMs: 2000,
      logger: createLogger('silent'),
      isProduction: true,
    });
    await expect(
      prodProvider.send({
        type: 'verify_email',
        to: 'a@geu.ac.in',
        name: 'Asha',
        url: 'https://bookloop.example/verify',
        idempotencyKey: 'prod1',
      }),
    ).rejects.toThrow(/BREVO_API_KEY/);
  });
});
