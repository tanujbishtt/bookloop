import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import type { Db } from 'mongodb';
import { parseEnv } from './config/env.js';
import { createLogger } from './lib/logger.js';
import { connectMongo, disconnectMongo, pingMongo } from './db/mongo.js';
import { createRedisClient, pingRedis } from './db/redis.js';
import { createEmailQueueDispatcher } from './services/email/queue.js';
import { createAuth } from './auth/better-auth.js';
import { CloudinaryStorageProvider } from './services/uploads/cloudinary.js';
import { createListingSearchRepository } from './services/search/listing-search.js';
import { ListingCache } from './services/cache/listing-cache.js';
import { createApp } from './app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const env = parseEnv(process.env);
const logger = createLogger(env.logLevel);

async function start(): Promise<void> {
  try {
    await connectMongo(env.mongodbUri);
    logger.info('Connected to MongoDB');
  } catch (err) {
    logger.fatal({ err }, 'Failed to connect to MongoDB on startup');
    process.exit(1);
  }

  // Mongoose bundles its own minor version of mongodb types; cast once at boundary
  const db = mongoose.connection.db as unknown as Db | undefined;
  if (!db) {
    logger.fatal('MongoDB database handle unavailable after connect');
    process.exit(1);
  }

  const redis = createRedisClient(env.redisUrl);
  redis.on('error', (err) => {
    logger.warn({ err: err.message }, 'Redis client error');
  });

  const queueRedis = createRedisClient(env.redisUrl, { forBullMQ: true });
  queueRedis.on('error', (err) => {
    logger.warn({ err: err.message }, 'Redis BullMQ queue client error');
  });

  const emailDispatcher = createEmailQueueDispatcher(queueRedis);
  const auth = createAuth({ db, env, emailDispatcher, logger });

  const storage = new CloudinaryStorageProvider({
    cloudName: env.cloudinaryCloudName,
    apiKey: env.cloudinaryApiKey,
    apiSecret: env.cloudinaryApiSecret,
  });
  const searchRepo = createListingSearchRepository(env.searchBackend);
  const listingCache = new ListingCache(redis);

  const clientDistPath = path.resolve(__dirname, '../../client/dist');
  const app = createApp({
    env,
    logger,
    auth,
    db,
    redis,
    storage,
    searchRepo,
    listingCache,
    readinessChecks: {
      checkMongo: () => pingMongo(),
      checkRedis: () => pingRedis(redis),
    },
    ...(env.isProduction ? { clientDistPath } : {}),
  });

  const server = app.listen(env.port, () => {
    logger.info(
      {
        port: env.port,
        nodeEnv: env.nodeEnv,
        searchBackend: env.searchBackend,
        cloudinaryConfigured: storage.isConfigured(),
        allowedDomainCount: env.allowedEmailDomains.length,
      },
      'BookLoop server listening',
    );
  });

  const shutdown = (signal: string) => {
    logger.info({ signal }, 'Shutting down gracefully');
    server.close(async () => {
      await emailDispatcher.close();
      redis.disconnect();
      queueRedis.disconnect();
      await disconnectMongo();
      logger.info('Shutdown complete');
      process.exit(0);
    });
    setTimeout(() => {
      logger.error('Forced shutdown after timeout');
      process.exit(1);
    }, 10000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

void start();
