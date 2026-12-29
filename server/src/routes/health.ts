import { Router } from 'express';
import type { ApiError, ApiSuccess } from '@bookloop/shared';

export interface ReadinessChecks {
  checkMongo: () => Promise<boolean>;
  // Phase 2 adds Redis readiness check here.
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
    const mongoOk = await checks.checkMongo();

    if (!mongoOk) {
      const payload: ApiError = {
        ok: false,
        error: {
          code: 'NOT_READY',
          message: 'Database is not ready',
          details: { mongo: 'down' },
        },
        requestId,
      };
      res.status(503).json(payload);
      return;
    }

    const payload: ApiSuccess<{ status: 'ready'; checks: { mongo: 'up' } }> = {
      ok: true,
      data: {
        status: 'ready',
        checks: { mongo: 'up' },
      },
      requestId,
    };
    res.status(200).json(payload);
  });

  return router;
}
