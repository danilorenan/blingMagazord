import { Inject, Injectable, Optional } from '@nestjs/common';
import { RateLimitExceededError } from '../external-http-client.errors';
import { SleepFunction } from '../external-http-client.types';
import { InMemoryRateLimitStore } from './in-memory-rate-limit-store';
import { RateLimitAcquireOptions, RateLimitState } from './rate-limit.types';

const defaultSleep: SleepFunction = (delayMs) =>
  new Promise((resolve) => {
    setTimeout(resolve, delayMs);
  });

@Injectable()
export class RateLimitService {
  constructor(
    private readonly store: InMemoryRateLimitStore,
    @Optional()
    @Inject('RATE_LIMIT_SLEEP')
    private readonly sleep: SleepFunction = defaultSleep,
  ) {}

  async acquire(key: string, options: RateLimitAcquireOptions): Promise<RateLimitState> {
    const now = Date.now();
    const current = this.store.get(key);
    const active =
      current && current.resetAtMs > now
        ? current
        : { count: 0, resetAtMs: now + options.windowMs };

    if (active.count >= options.maxRequests) {
      const retryAfterMs = Math.max(active.resetAtMs - now, 0);

      if (!options.wait) {
        throw new RateLimitExceededError(key, retryAfterMs);
      }

      await this.sleep(retryAfterMs);
      return this.acquire(key, { ...options, wait: false });
    }

    active.count += 1;
    this.store.set(key, active);

    return {
      key,
      count: active.count,
      remaining: Math.max(options.maxRequests - active.count, 0),
      resetAt: new Date(active.resetAtMs),
    };
  }

  getState(key: string, maxRequests = Number.MAX_SAFE_INTEGER): RateLimitState | undefined {
    return this.store.toPublicState(key, maxRequests);
  }

  reset(key: string): void {
    this.store.reset(key);
  }
}
