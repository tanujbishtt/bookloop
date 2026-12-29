import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { Queue, Worker } from 'bullmq';
import { parseEnv } from './config/env.js';
import { createLogger } from './lib/logger.js';
import { createRedisClient } from './db/redis.js';
import { BrevoEmailProvider } from './services/email/brevo.js';
import { EMAIL_DLQ_NAME, EMAIL_QUEUE_NAME } from './services/email/queue.js';
import type { EmailJobPayload } from './services/email/templates.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const env = parseEnv(process.env);
const logger = createLogger(env.logLevel);

const workerConnection = createRedisClient(env.redisUrl, { forBullMQ: true });
const dlqConnection = createRedisClient(env.redisUrl, { forBullMQ: true });
const dlq = new Queue(EMAIL_DLQ_NAME, { connection: dlqConnection });

const emailProvider = new BrevoEmailProvider({
  apiKey: env.brevoApiKey,
  from: env.emailFrom,
  timeoutMs: env.emailTimeoutMs,
  logger,
  isProduction: env.isProduction,
});

const worker = new Worker<EmailJobPayload>(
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
    connection: workerConnection,
    concurrency: 5,
  },
);

worker.on('failed', async (job, err) => {
  if (!job) return;
  const maxAttempts = job.opts.attempts ?? 1;
  logger.error(
    { jobId: job.id, emailType: job.data.type, attemptsMade: job.attemptsMade, err: err.message },
    'Email job failed',
  );

  // Move exhausted jobs into the dead-letter queue without logging recipient PII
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

logger.info({ queue: EMAIL_QUEUE_NAME }, 'BookLoop BullMQ email worker started');

async function shutdown(signal: string): Promise<void> {
  logger.info({ signal }, 'Shutting down worker');
  await worker.close();
  await dlq.close();
  workerConnection.disconnect();
  dlqConnection.disconnect();
  process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
