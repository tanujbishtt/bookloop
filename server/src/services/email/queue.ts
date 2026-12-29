import { Queue } from 'bullmq';
import type { Redis } from 'ioredis';
import type { EmailJobPayload } from './templates.js';

export const EMAIL_QUEUE_NAME = 'email';
export const EMAIL_DLQ_NAME = 'email-dlq';

export interface EmailDispatcher {
  enqueue(payload: EmailJobPayload): Promise<void>;
  close(): Promise<void>;
}

/**
 * BullMQ-backed email queue with retries, exponential backoff,
 * idempotency keys (BullMQ jobId deduplication), and DLQ handled by worker.ts.
 */
export function createEmailQueueDispatcher(connection: Redis): EmailDispatcher {
  const queue = new Queue<EmailJobPayload>(EMAIL_QUEUE_NAME, {
    connection,
    defaultJobOptions: {
      attempts: 4,
      backoff: {
        type: 'exponential',
        delay: 2000,
      },
      removeOnComplete: { age: 86_400, count: 1000 },
      removeOnFail: { age: 604_800, count: 2000 },
    },
  });

  return {
    async enqueue(payload: EmailJobPayload): Promise<void> {
      // BullMQ deduplicates jobs with the same jobId while active/waiting/completed
      await queue.add(payload.type, payload, {
        jobId: `email-${payload.type}-${payload.idempotencyKey}`.replaceAll(':', '-'),
      });
    },
    async close(): Promise<void> {
      await queue.close();
    },
  };
}
