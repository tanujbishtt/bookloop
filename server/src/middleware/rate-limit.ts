import type { NextFunction, Request, Response } from 'express';
import type { Redis } from 'ioredis';
import {
  RateLimiterMemory,
  RateLimiterRedis,
  type RateLimiterAbstract,
  type RateLimiterRes,
} from 'rate-limiter-flexible';
import { AppError } from '../lib/errors.js';

export interface RateLimitPolicy {
  keyPrefix: string;
  points: number;
  durationSeconds: number;
}

export function createRateLimiter(policy: RateLimitPolicy, redis?: Redis): RateLimiterAbstract {
  if (redis) {
    return new RateLimiterRedis({
      storeClient: redis,
      keyPrefix: `rl:${policy.keyPrefix}`,
      points: policy.points,
      duration: policy.durationSeconds,
      insuranceLimiter: new RateLimiterMemory({
        keyPrefix: `rl-fallback:${policy.keyPrefix}`,
        points: policy.points,
        duration: policy.durationSeconds,
      }),
    });
  }

  return new RateLimiterMemory({
    keyPrefix: `rl-mem:${policy.keyPrefix}`,
    points: policy.points,
    duration: policy.durationSeconds,
  });
}

export function rateLimitMiddleware(
  limiter: RateLimiterAbstract,
  keyFn?: (req: Request) => string,
) {
  return async function enforceRateLimit(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const key = keyFn ? keyFn(req) : (req.ip ?? 'unknown');
    try {
      await limiter.consume(key);
      next();
    } catch (err) {
      if (err && typeof err === 'object' && 'msBeforeNext' in err) {
        const retrySecs = Math.max(1, Math.ceil((err as RateLimiterRes).msBeforeNext / 1000));
        res.setHeader('Retry-After', String(retrySecs));
        next(new AppError(429, 'RATE_LIMITED', 'Too many requests. Please wait and try again.'));
        return;
      }
      next(err);
    }
  };
}
