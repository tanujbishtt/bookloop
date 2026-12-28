import type { NextFunction, Request, Response } from 'express';
import type { Logger } from 'pino';
import type { ApiError } from '@bookloop/shared';
import { ZodError } from 'zod';
import { AppError } from '../lib/errors.js';

export function createErrorHandler(logger: Logger, isProduction: boolean) {
  return function errorHandler(
    err: unknown,
    req: Request,
    res: Response,
    _next: NextFunction,
  ): void {
    const requestId = typeof req.id === 'string' ? req.id : 'unknown';

    if (res.headersSent) {
      logger.error({ err, requestId }, 'Error occurred after headers were already sent');
      return;
    }

    if (err instanceof AppError) {
      if (err.statusCode >= 500) {
        logger.error({ err, requestId, code: err.code }, 'Operational server error');
      } else {
        logger.warn({ requestId, code: err.code, statusCode: err.statusCode }, err.message);
      }

      const payload: ApiError = {
        ok: false,
        error: {
          code: err.code,
          message: err.message,
          ...(err.details !== undefined && !isProduction ? { details: err.details } : {}),
        },
        requestId,
      };
      res.status(err.statusCode).json(payload);
      return;
    }

    if (err instanceof ZodError) {
      const payload: ApiError = {
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid request data',
          details: err.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        },
        requestId,
      };
      res.status(400).json(payload);
      return;
    }

    // Handle invalid JSON bodies from express.json()
    if (
      err instanceof SyntaxError &&
      'status' in err &&
      (err as { status?: number }).status === 400
    ) {
      const payload: ApiError = {
        ok: false,
        error: { code: 'INVALID_JSON', message: 'Malformed JSON request body' },
        requestId,
      };
      res.status(400).json(payload);
      return;
    }

    logger.error({ err, requestId }, 'Unhandled error');
    const payload: ApiError = {
      ok: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Something went wrong. Please try again.',
      },
      requestId,
    };
    res.status(500).json(payload);
  };
}
