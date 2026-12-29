import { Redis } from 'ioredis';

export function createRedisClient(redisUrl: string, options?: { forBullMQ?: boolean }): Redis {
  const isTls = redisUrl.startsWith('rediss://');
  return new Redis(redisUrl, {
    ...(isTls ? { tls: {} } : {}),
    // BullMQ requires maxRetriesPerRequest: null on worker/queue connections
    maxRetriesPerRequest: options?.forBullMQ ? null : 2,
    enableReadyCheck: true,
    lazyConnect: false,
    connectTimeout: 5000,
  });
}

export async function pingRedis(client: Redis, timeoutMs = 3000): Promise<boolean> {
  if (client.status !== 'ready') {
    return false;
  }

  let timer: NodeJS.Timeout | undefined;
  try {
    const result = await Promise.race([
      client.ping(),
      new Promise<string>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Redis ping timed out')), timeoutMs);
      }),
    ]);
    return result === 'PONG';
  } catch {
    return false;
  } finally {
    if (timer) clearTimeout(timer);
  }
}
