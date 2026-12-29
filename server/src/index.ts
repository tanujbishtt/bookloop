import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { parseEnv } from './config/env.js';
import { createLogger } from './lib/logger.js';
import { connectMongo, disconnectMongo, pingMongo } from './db/mongo.js';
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

  const clientDistPath = path.resolve(__dirname, '../../client/dist');
  const app = createApp({
    env,
    logger,
    readinessChecks: {
      checkMongo: () => pingMongo(),
    },
    ...(env.isProduction ? { clientDistPath } : {}),
  });

  const server = app.listen(env.port, () => {
    logger.info(
      {
        port: env.port,
        nodeEnv: env.nodeEnv,
        searchBackend: env.searchBackend,
        allowedDomainCount: env.allowedEmailDomains.length,
      },
      'BookLoop server listening',
    );
  });

  const shutdown = (signal: string) => {
    logger.info({ signal }, 'Shutting down gracefully');
    server.close(async () => {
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
