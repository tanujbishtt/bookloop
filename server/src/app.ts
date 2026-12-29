import fs from 'node:fs';
import path from 'node:path';
import express, { type Express } from 'express';
import compression from 'compression';
import cors from 'cors';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import type { Logger } from 'pino';
import type { ApiSuccess } from '@bookloop/shared';
import type { AppEnv } from './config/env.js';
import { AppError } from './lib/errors.js';
import { requestIdMiddleware } from './middleware/request-id.js';
import { rejectUnsafeKeys } from './middleware/sanitize.js';
import { createErrorHandler } from './middleware/error-handler.js';
import { createHealthRouter, type ReadinessChecks } from './routes/health.js';

export interface CreateAppOptions {
  env: AppEnv;
  logger: Logger;
  readinessChecks: ReadinessChecks;
  clientDistPath?: string;
}

export function createApp(options: CreateAppOptions): Express {
  const { env, logger, readinessChecks, clientDistPath } = options;
  const app = express();

  app.disable('x-powered-by');
  if (env.isProduction) {
    app.set('trust proxy', 1);
  }

  app.use(requestIdMiddleware);

  app.use(
    pinoHttp({
      logger,
      genReqId: (req) => (typeof req.id === 'string' ? req.id : 'unknown'),
      customLogLevel: (_req, res, err) => {
        if (err || res.statusCode >= 500) return 'error';
        if (res.statusCode >= 400) return 'warn';
        return 'info';
      },
    }),
  );

  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https://res.cloudinary.com'],
          fontSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          ...(env.isProduction ? { upgradeInsecureRequests: [] } : {}),
        },
      },
      crossOriginEmbedderPolicy: false,
    }),
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow same-origin / server-to-server requests with no Origin header
        if (!origin) {
          callback(null, true);
          return;
        }
        if (origin === env.clientUrl) {
          callback(null, true);
          return;
        }
        callback(new AppError(403, 'CORS_DENIED', 'Origin is not allowed'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id', 'Idempotency-Key'],
    }),
  );

  app.use(compression());

  // Enforce a hard request timeout so slow handlers never hang indefinitely
  app.use((_req, res, next) => {
    const timer = setTimeout(() => {
      if (!res.headersSent) {
        next(new AppError(504, 'REQUEST_TIMEOUT', 'Request timed out'));
      }
    }, env.requestTimeoutMs);
    res.on('finish', () => clearTimeout(timer));
    res.on('close', () => clearTimeout(timer));
    next();
  });

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));
  app.use(rejectUnsafeKeys);

  // Health & readiness probes
  app.use(createHealthRouter(readinessChecks));

  // API v1 root status (feature routers mounted in Phases 2–7)
  app.get('/api/v1', (req, res) => {
    const requestId = typeof req.id === 'string' ? req.id : 'unknown';
    const payload: ApiSuccess<{ service: string; version: string; phase: number }> = {
      ok: true,
      data: {
        service: 'bookloop-api',
        version: '0.1.0',
        phase: 1,
      },
      requestId,
    };
    res.status(200).json(payload);
  });

  // Unknown API route -> JSON 404
  app.use('/api', (_req, _res, next) => {
    next(new AppError(404, 'NOT_FOUND', 'API endpoint not found'));
  });

  // Serve built client in production (first-party cookies)
  if (clientDistPath && fs.existsSync(clientDistPath)) {
    app.use(express.static(clientDistPath, { index: false, maxAge: '1d' }));
    const indexHtmlPath = path.join(clientDistPath, 'index.html');
    app.get(/^(?!\/api(?:\/|$)).*/, (_req, res, next) => {
      res.sendFile(indexHtmlPath, (err) => {
        if (err) next(err);
      });
    });
  }

  app.use(createErrorHandler(logger, env.isProduction));

  return app;
}
