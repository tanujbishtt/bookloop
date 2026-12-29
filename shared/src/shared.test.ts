import { describe, expect, it } from 'vitest';
import {
  cursorQuerySchema,
  deleteAccountSchema,
  formatInr,
  isEmailDomainAllowed,
  parseAllowedDomains,
  roundPaiseToNearest10Rupees,
  rupeesToPaise,
  signupFormSchema,
  updateProfileSchema,
} from './index.js';

describe('currency helpers', () => {
  it('formats whole and fractional INR amounts using Indian numbering', () => {
    expect(formatInr(35000)).toBe('₹350');
    expect(formatInr(12500000)).toBe('₹1,25,000');
    expect(formatInr(35050)).toBe('₹350.50');
  });

  it('converts rupees to integer paise safely', () => {
    expect(rupeesToPaise(249.99)).toBe(24999);
    expect(rupeesToPaise(0)).toBe(0);
    expect(() => rupeesToPaise(-1)).toThrow(RangeError);
  });

  it('rounds paise to the nearest 10 INR', () => {
    expect(roundPaiseToNearest10Rupees(24400)).toBe(24000);
    expect(roundPaiseToNearest10Rupees(24500)).toBe(25000);
  });
});

describe('email domain allowlist', () => {
  it('parses, trims, lowercases, and deduplicates domains', () => {
    expect(parseAllowedDomains(' GEU.ac.in, @student.geu.ac.in, geu.ac.in,  ')).toEqual([
      'geu.ac.in',
      'student.geu.ac.in',
    ]);
  });

  it('enforces exact domain matching', () => {
    const allowed = ['geu.ac.in'];
    expect(isEmailDomainAllowed('Student@GEU.ac.in', allowed)).toBe(true);
    expect(isEmailDomainAllowed('student@sub.geu.ac.in', allowed)).toBe(false);
    expect(isEmailDomainAllowed('student@gmail.com', allowed)).toBe(false);
    expect(isEmailDomainAllowed('not-an-email', allowed)).toBe(false);
  });

  it('allows empty allowlist only when explicitly opted in', () => {
    expect(isEmailDomainAllowed('user@gmail.com', [], false)).toBe(false);
    expect(isEmailDomainAllowed('user@gmail.com', [], true)).toBe(true);
  });
});

describe('cursor pagination schema', () => {
  it('applies defaults and clamps invalid limits', () => {
    expect(cursorQuerySchema.parse({})).toEqual({ limit: 20 });
    expect(cursorQuerySchema.parse({ cursor: 'abc', limit: '10' })).toEqual({
      cursor: 'abc',
      limit: 10,
    });
    expect(() => cursorQuerySchema.parse({ limit: 51 })).toThrow();
    expect(() => cursorQuerySchema.parse({ limit: 0 })).toThrow();
  });
});

describe('user and auth schemas', () => {
  it('enforces minimum password length on signup', () => {
    expect(() =>
      signupFormSchema.parse({ name: 'Asha', email: 'asha@geu.ac.in', password: 'short' }),
    ).toThrow(/at least 10/);
    expect(
      signupFormSchema.parse({
        name: 'Asha',
        email: 'asha@geu.ac.in',
        password: 'a-strong-passphrase',
      }),
    ).toEqual({
      name: 'Asha',
      email: 'asha@geu.ac.in',
      password: 'a-strong-passphrase',
    });
  });

  it('rejects privileged or unknown fields in updateProfileSchema', () => {
    expect(() => updateProfileSchema.parse({ name: 'Asha', role: 'admin' })).toThrow();
    expect(() => updateProfileSchema.parse({ isBanned: false })).toThrow();
    expect(() => updateProfileSchema.parse({ email: 'other@geu.ac.in' })).toThrow();
    expect(
      updateProfileSchema.parse({
        campus: 'Main Campus',
        notificationPrefs: { emailOnRequest: false },
      }),
    ).toEqual({
      campus: 'Main Campus',
      notificationPrefs: { emailOnRequest: false },
    });
  });

  it('requires DELETE confirmation text for account deletion', () => {
    expect(() => deleteAccountSchema.parse({ password: 'pw', confirmText: 'delete' })).toThrow();
    expect(deleteAccountSchema.parse({ password: 'pw', confirmText: 'DELETE' })).toEqual({
      password: 'pw',
      confirmText: 'DELETE',
    });
  });
});
