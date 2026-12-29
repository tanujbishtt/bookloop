import { createHash } from 'node:crypto';
import type { Redis } from 'ioredis';

const VERSION_KEY = 'bookloop:listings:cache_ver';
const DEFAULT_TTL_SECONDS = 60;

/**
 * Versioned Redis cache for popular listings and unauthenticated search pages.
 * Invalidates in O(1) by incrementing VERSION_KEY (no KEYS * scan).
 */
export class ListingCache {
  private readonly redis: Redis | undefined;

  constructor(redis?: Redis) {
    this.redis = redis;
  }

  private async getVersion(): Promise<string> {
    if (!this.redis || this.redis.status !== 'ready') return '0';
    try {
      return (await this.redis.get(VERSION_KEY)) ?? '0';
    } catch {
      return '0';
    }
  }

  private buildKey(version: string, namespace: string, payload: unknown): string {
    const hash = createHash('sha256').update(JSON.stringify(payload)).digest('hex').slice(0, 20);
    return `bookloop:listings:v${version}:${namespace}:${hash}`;
  }

  public async get<T>(namespace: string, payload: unknown): Promise<T | null> {
    if (!this.redis || this.redis.status !== 'ready') return null;
    try {
      const ver = await this.getVersion();
      const raw = await this.redis.get(this.buildKey(ver, namespace, payload));
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }

  public async set<T>(
    namespace: string,
    payload: unknown,
    value: T,
    ttlSeconds = DEFAULT_TTL_SECONDS,
  ): Promise<void> {
    if (!this.redis || this.redis.status !== 'ready') return;
    try {
      const ver = await this.getVersion();
      await this.redis.set(
        this.buildKey(ver, namespace, payload),
        JSON.stringify(value),
        'EX',
        ttlSeconds,
      );
    } catch {
      // Cache failures never break requests
    }
  }

  public async invalidateAll(): Promise<void> {
    if (!this.redis || this.redis.status !== 'ready') return;
    try {
      await this.redis.incr(VERSION_KEY);
    } catch {
      // Safe to ignore transient cache errors
    }
  }
}
