import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../lib/errors.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * CSRF protection for cookie-authenticated state-changing requests.
 * Rejects cross-site requests using Sec-Fetch-Site and Origin/Referer allowlist checks.
 */
export function createCsrfGuard(allowedOrigins: readonly string[]) {
  const allowedSet = new Set(allowedOrigins.map((origin) => origin.replace(/\/+$/, '')));

  return function csrfGuard(req: Request, _res: Response, next: NextFunction): void {
    if (!STATE_CHANGING_METHODS.has(req.method)) {
      next();
      return;
    }

    const fetchSite = req.headers['sec-fetch-site'];
    if (fetchSite === 'cross-site') {
      next(new AppError(403, 'CSRF_DENIED', 'Cross-site state-changing request rejected'));
      return;
    }

    const origin = req.headers.origin;
    if (typeof origin === 'string') {
      const normalized = origin.replace(/\/+$/, '');
      if (!allowedSet.has(normalized)) {
        next(new AppError(403, 'CSRF_DENIED', 'Request origin is not allowed'));
        return;
      }
      next();
      return;
    }

    const referer = req.headers.referer;
    if (typeof referer === 'string') {
      try {
        const refOrigin = new URL(referer).origin;
        if (!allowedSet.has(refOrigin)) {
          next(new AppError(403, 'CSRF_DENIED', 'Request referer is not allowed'));
          return;
        }
      } catch {
        next(new AppError(403, 'CSRF_DENIED', 'Invalid request referer'));
        return;
      }
    }

    next();
  };
}
