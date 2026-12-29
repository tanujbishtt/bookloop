import { Router } from 'express';
import type { ApiError, ApiSuccess } from '@bookloop/shared';

export interface ReadinessChecks {
  checkMongo: () => Promise<boolean>;
  checkRedis?: () => Promise<boolean>;
}

export function createHealthRouter(checks: ReadinessChecks): Router {
  const router = Router();

  router.get('/healthz', (req, res) => {
    const requestId = typeof req.id === 'string' ? req.id : 'unknown';
    const payload: ApiSuccess<{ status: 'ok'; uptimeSeconds: number }> = {
      ok: true,
      data: {
        status: 'ok',
        uptimeSeconds: Math.floor(process.uptime()),
      },
      requestId,
    };
    res.status(200).json(payload);
  });

  router.get('/readyz', async (req, res) => {
    const requestId = typeof req.id === 'string' ? req.id : 'unknown';
    const [mongoOk, redisOk] = await Promise.all([
      checks.checkMongo(),
      checks.checkRedis ? checks.checkRedis() : Promise.resolve(true),
    ]);

    const statusMap: Record<string, 'up' | 'down'> = {
      mongo: mongoOk ? 'up' : 'down',
      ...(checks.checkRedis ? { redis: redisOk ? 'up' : 'down' } : {}),
    };

    if (!mongoOk || !redisOk) {
      const payload: ApiError = {
        ok: false,
        error: {
          code: 'NOT_READY',
          message: 'One or more required services are not ready',
          details: statusMap,
        },
        requestId,
      };
      res.status(503).json(payload);
      return;
    }

    const payload: ApiSuccess<{ status: 'ready'; checks: Record<string, 'up' | 'down'> }> = {
      ok: true,
      data: {
        status: 'ready',
        checks: statusMap,
      },
      requestId,
    };
    res.status(200).json(payload);
  });

  return router;
}
