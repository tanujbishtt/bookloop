import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { Queue, Worker } from 'bullmq';
import { parseEnv } from './config/env.js';
import { createLogger } from './lib/logger.js';
import { connectMongo, disconnectMongo } from './db/mongo.js';
import { createRedisClient } from './db/redis.js';
import { BrevoEmailProvider } from './services/email/brevo.js';
import { EMAIL_DLQ_NAME, EMAIL_QUEUE_NAME } from './services/email/queue.js';
import type { EmailJobPayload } from './services/email/templates.js';
import { CloudinaryStorageProvider } from './services/uploads/cloudinary.js';
import { runUploadCleanup, UPLOAD_CLEANUP_QUEUE_NAME } from './services/uploads/cleanup.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const env = parseEnv(process.env);
const logger = createLogger(env.logLevel);

async function startWorker(): Promise<void> {
  await connectMongo(env.mongodbUri);
  logger.info('Worker connected to MongoDB');

  const emailWorkerConnection = createRedisClient(env.redisUrl, { forBullMQ: true });
  const cleanupWorkerConnection = createRedisClient(env.redisUrl, { forBullMQ: true });
  const cleanupQueueConnection = createRedisClient(env.redisUrl, { forBullMQ: true });
  const dlqConnection = createRedisClient(env.redisUrl, { forBullMQ: true });

  const dlq = new Queue(EMAIL_DLQ_NAME, { connection: dlqConnection });
  const cleanupQueue = new Queue(UPLOAD_CLEANUP_QUEUE_NAME, {
    connection: cleanupQueueConnection,
  });

  const emailProvider = new BrevoEmailProvider({
    apiKey: env.brevoApiKey,
    from: env.emailFrom,
    timeoutMs: env.emailTimeoutMs,
    logger,
    isProduction: env.isProduction,
  });

  const storage = new CloudinaryStorageProvider({
    cloudName: env.cloudinaryCloudName,
    apiKey: env.cloudinaryApiKey,
    apiSecret: env.cloudinaryApiSecret,
  });

  const emailWorker = new Worker<EmailJobPayload>(
    EMAIL_QUEUE_NAME,
    async (job) => {
      const result = await emailProvider.send(job.data);
      logger.info(
        { jobId: job.id, emailType: job.data.type, messageId: result.messageId },
        'Email job delivered',
      );
      return result;
    },
    {
      connection: emailWorkerConnection,
      concurrency: 5,
    },
  );

  emailWorker.on('failed', async (job, err) => {
    if (!job) return;
    const maxAttempts = job.opts.attempts ?? 1;
    logger.error(
      { jobId: job.id, emailType: job.data.type, attemptsMade: job.attemptsMade, err: err.message },
      'Email job failed',
    );

    if (job.attemptsMade >= maxAttempts) {
      await dlq.add(
        'dead-letter',
        {
          originalJobId: job.id,
          emailType: job.data.type,
          idempotencyKey: job.data.idempotencyKey,
          failedReason: err.message,
          failedAt: new Date().toISOString(),
        },
        { removeOnComplete: false },
      );
      logger.error({ jobId: job.id, emailType: job.data.type }, 'Email job moved to DLQ');
    }
  });

  const cleanupWorker = new Worker(
    UPLOAD_CLEANUP_QUEUE_NAME,
    async () => {
      if (!storage.isConfigured()) {
        logger.info('Cloudinary unset — skipping upload cleanup sweep');
        return { skipped: true };
      }
      const summary = await runUploadCleanup(storage, logger);
      logger.info(summary, 'Completed upload cleanup sweep');
      return summary;
    },
    {
      connection: cleanupWorkerConnection,
      concurrency: 1,
    },
  );

  cleanupWorker.on('failed', (job, err) => {
    logger.error({ jobId: job?.id, err: err.message }, 'Upload cleanup sweep failed');
  });

  // Schedule hourly cleanup sweep for expired pending & unpurged deleted uploads
  await cleanupQueue.upsertJobScheduler(
    'hourly-upload-cleanup',
    { every: 60 * 60 * 1000 },
    { name: 'sweep-uploads', data: {} },
  );

  logger.info(
    { queues: [EMAIL_QUEUE_NAME, UPLOAD_CLEANUP_QUEUE_NAME] },
    'BookLoop BullMQ worker started',
  );

  async function shutdown(signal: string): Promise<void> {
    logger.info({ signal }, 'Shutting down worker');
    await emailWorker.close();
    await cleanupWorker.close();
    await cleanupQueue.close();
    await dlq.close();
    emailWorkerConnection.disconnect();
    cleanupWorkerConnection.disconnect();
    cleanupQueueConnection.disconnect();
    dlqConnection.disconnect();
    await disconnectMongo();
    process.exit(0);
  }

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

void startWorker();
