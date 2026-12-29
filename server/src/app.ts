import fs from 'node:fs';
import path from 'node:path';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import compression from 'compression';
import cors from 'cors';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import type { Logger } from 'pino';
import { toNodeHandler } from 'better-auth/node';
import { Types } from 'mongoose';
import type { Db } from 'mongodb';
import type { Redis } from 'ioredis';
import type { ApiSuccess } from '@bookloop/shared';
import type { AppEnv } from './config/env.js';
import type { BookLoopAuth } from './auth/better-auth.js';
import type { ImageStorageProvider } from './services/uploads/cloudinary.js';
import type { ListingSearchRepository } from './services/search/listing-search.js';
import type { ListingCache } from './services/cache/listing-cache.js';
import { ListingModel } from './models/listing.js';
import { toPublicListingDTO } from './services/listings/dto.js';
import { injectListingMetaTags } from './lib/og-inject.js';
import { AppError } from './lib/errors.js';
import { requestIdMiddleware } from './middleware/request-id.js';
import { rejectUnsafeKeys } from './middleware/sanitize.js';
import { createCsrfGuard } from './middleware/csrf.js';
import { createRateLimiter, rateLimitMiddleware } from './middleware/rate-limit.js';
import { createAuthMiddleware } from './middleware/auth.js';
import { createErrorHandler } from './middleware/error-handler.js';
import { createHealthRouter, type ReadinessChecks } from './routes/health.js';
import { createUsersRouter } from './routes/users.js';
import { createUploadsRouter } from './routes/uploads.js';
import { createListingsRouter } from './routes/listings.js';

export interface CreateAppOptions {
  env: AppEnv;
  logger: Logger;
  readinessChecks: ReadinessChecks;
  auth?: BookLoopAuth;
  db?: Db;
  redis?: Redis;
  storage?: ImageStorageProvider;
  searchRepo?: ListingSearchRepository;
  listingCache?: ListingCache;
  clientDistPath?: string;
}

export function createApp(options: CreateAppOptions): Express {
  const {
    env,
    logger,
    readinessChecks,
    auth,
    db,
    redis,
    storage,
    searchRepo,
    listingCache,
    clientDistPath,
  } = options;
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
          connectSrc: ["'self'", 'https://api.cloudinary.com'],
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

  const allowedOrigins = [env.clientUrl, env.betterAuthUrl];

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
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

  // Hard request timeout so slow handlers never hang indefinitely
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

  // CSRF check for all state-changing API requests (must run before auth handler too)
  app.use('/api', createCsrfGuard(allowedOrigins));

  // Rate limiters (Redis-backed in prod/dev, in-memory fallback when Redis is absent in unit tests)
  const authLimiter = createRateLimiter(
    { keyPrefix: 'auth', points: 30, durationSeconds: 60 },
    redis,
  );
  const emailTriggerLimiter = createRateLimiter(
    { keyPrefix: 'auth-email', points: 5, durationSeconds: 600 },
    redis,
  );
  const profileLimiter = createRateLimiter(
    { keyPrefix: 'users', points: 60, durationSeconds: 60 },
    redis,
  );
  const uploadsLimiter = createRateLimiter(
    { keyPrefix: 'uploads', points: 20, durationSeconds: 60 },
    redis,
  );
  const searchLimiter = createRateLimiter(
    { keyPrefix: 'search', points: 60, durationSeconds: 60 },
    redis,
  );

  // Mount Better Auth BEFORE express.json() so it reads the raw request stream cleanly
  if (auth) {
    const authHandler = toNodeHandler(auth);
    const enforceAuthLimit = rateLimitMiddleware(authLimiter);
    const enforceEmailLimit = rateLimitMiddleware(emailTriggerLimiter);

    app.use('/api/auth', (req: Request, res: Response, next: NextFunction) => {
      void enforceAuthLimit(req, res, (err) => {
        if (err) {
          next(err);
          return;
        }
        const isEmailTrigger =
          req.method === 'POST' &&
          (req.path.includes('send-verification-email') ||
            req.path.includes('request-password-reset') ||
            req.path.includes('forget-password'));
        if (isEmailTrigger) {
          void enforceEmailLimit(req, res, next);
          return;
        }
        next();
      });
    });

    app.all('/api/auth/{*splat}', authHandler);
  }

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));
  app.use(rejectUnsafeKeys);

  // Health & readiness probes (/readyz checks MongoDB + Redis in Phase 2+)
  app.use(createHealthRouter(readinessChecks));

  app.get('/api/v1', (req, res) => {
    const requestId = typeof req.id === 'string' ? req.id : 'unknown';
    const payload: ApiSuccess<{ service: string; version: string; phase: number }> = {
      ok: true,
      data: {
        service: 'bookloop-api',
        version: '0.3.0',
        phase: 3,
      },
      requestId,
    };
    res.status(200).json(payload);
  });

  if (auth && db) {
    const { requireAuth, optionalAuth } = createAuthMiddleware(auth, db);

    app.use(
      '/api/v1/users',
      createUsersRouter({
        db,
        requireAuth,
        rateLimitMiddleware: rateLimitMiddleware(profileLimiter),
      }),
    );

    if (storage) {
      app.use(
        '/api/v1/uploads',
        createUploadsRouter({
          storage,
          requireAuth,
          rateLimitMiddleware: rateLimitMiddleware(uploadsLimiter),
        }),
      );
    }

    if (searchRepo && listingCache) {
      app.use(
        '/api/v1/listings',
        createListingsRouter({
          db,
          searchRepo,
          cache: listingCache,
          requireAuth,
          optionalAuth,
          searchRateLimit: rateLimitMiddleware(searchLimiter),
        }),
      );
    }
  }

  app.use('/api', (_req, _res, next) => {
    next(new AppError(404, 'NOT_FOUND', 'API endpoint not found'));
  });

  // Serve built client in production (first-party cookies + OG tag injection for /books/:id)
  if (clientDistPath && fs.existsSync(clientDistPath)) {
    const indexHtmlPath = path.join(clientDistPath, 'index.html');
    const cachedIndexHtml = fs.existsSync(indexHtmlPath)
      ? fs.readFileSync(indexHtmlPath, 'utf8')
      : '';

    app.get('/books/:id', async (req, res, next) => {
      try {
        const id = String(req.params.id ?? '');
        if (cachedIndexHtml && Types.ObjectId.isValid(id)) {
          const doc = await ListingModel.findOne({ _id: id, deletedAt: null }).exec();
          if (doc) {
            const pageUrl = `${env.clientUrl}/books/${id}`;
            const html = injectListingMetaTags(cachedIndexHtml, toPublicListingDTO(doc), pageUrl);
            res.status(200).type('html').send(html);
            return;
          }
        }
        res.sendFile(indexHtmlPath, (err) => {
          if (err) next(err);
        });
      } catch (err) {
        next(err);
      }
    });

    app.use(express.static(clientDistPath, { index: false, maxAge: '1d' }));
    app.get(/^(?!\/api(?:\/|$)).*/, (_req, res, next) => {
      res.sendFile(indexHtmlPath, (err) => {
        if (err) next(err);
      });
    });
  }

  app.use(createErrorHandler(logger, env.isProduction));

  return app;
}
