export type CircuitState = 'closed' | 'open' | 'half_open';

export interface CircuitBreakerOptions {
  name: string;
  failureThreshold?: number;
  resetTimeoutMs?: number;
  timeoutMs?: number;
  /** Return false for caller/user errors (e.g. 400, 404) so they never trip the breaker. */
  shouldCountFailure?: (err: unknown) => boolean;
}

export class CircuitOpenError extends Error {
  public readonly breakerName: string;

  constructor(breakerName: string) {
    super(`Circuit breaker "${breakerName}" is open`);
    this.name = 'CircuitOpenError';
    this.breakerName = breakerName;
  }
}

/**
 * Lightweight typed circuit breaker for external services (Brevo, Cloudinary, Gemini).
 */
export class CircuitBreaker {
  public readonly name: string;
  private readonly failureThreshold: number;
  private readonly resetTimeoutMs: number;
  private readonly timeoutMs: number;
  private readonly shouldCountFailure: (err: unknown) => boolean;

  private state: CircuitState = 'closed';
  private consecutiveFailures = 0;
  private openedAt = 0;

  constructor(options: CircuitBreakerOptions) {
    this.name = options.name;
    this.failureThreshold = options.failureThreshold ?? 5;
    this.resetTimeoutMs = options.resetTimeoutMs ?? 30_000;
    this.timeoutMs = options.timeoutMs ?? 8_000;
    this.shouldCountFailure = options.shouldCountFailure ?? (() => true);
  }

  public getState(): CircuitState {
    if (this.state === 'open' && Date.now() - this.openedAt >= this.resetTimeoutMs) {
      return 'half_open';
    }
    return this.state;
  }

  public async execute<T>(fn: (signal: AbortSignal) => Promise<T>): Promise<T> {
    const current = this.getState();
    if (current === 'open') {
      throw new CircuitOpenError(this.name);
    }

    if (current === 'half_open') {
      this.state = 'half_open';
    }

    const controller = new AbortController();
    let timer: NodeJS.Timeout | undefined;
    try {
      const result = await Promise.race([
        fn(controller.signal),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            controller.abort();
            reject(new Error(`Circuit breaker "${this.name}" timed out after ${this.timeoutMs}ms`));
          }, this.timeoutMs);
        }),
      ]);

      this.consecutiveFailures = 0;
      this.state = 'closed';
      return result;
    } catch (err) {
      if (this.shouldCountFailure(err)) {
        this.consecutiveFailures += 1;
        if (this.state === 'half_open' || this.consecutiveFailures >= this.failureThreshold) {
          this.state = 'open';
          this.openedAt = Date.now();
        }
      }
      throw err;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
}
