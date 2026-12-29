import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../lib/errors.js';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function containsUnsafeKey(value: unknown, depth = 0): string | null {
  if (depth > 16 || value === null || typeof value !== 'object') {
    return null;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const found = containsUnsafeKey(item, depth + 1);
      if (found) return found;
    }
    return null;
  }

  for (const key of Object.keys(value as Record<string, unknown>)) {
    if (key.includes('$') || key.includes('.') || FORBIDDEN_KEYS.has(key)) {
      return key;
    }
    const found = containsUnsafeKey((value as Record<string, unknown>)[key], depth + 1);
    if (found) return found;
  }

  return null;
}

/**
 * Rejects NoSQL operator keys ($, .) and prototype pollution keys rather than silently mutating input.
 */
export function rejectUnsafeKeys(req: Request, _res: Response, next: NextFunction): void {
  const badKey =
    containsUnsafeKey(req.body) ?? containsUnsafeKey(req.query) ?? containsUnsafeKey(req.params);

  if (badKey) {
    next(new AppError(400, 'INVALID_INPUT', 'Request contains a disallowed field name'));
    return;
  }

  next();
}
