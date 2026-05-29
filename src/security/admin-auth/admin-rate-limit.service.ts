import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { AdminRateLimitExceededError } from './admin-auth.errors';
import { AdminRateLimitResult } from './admin-auth.types';

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

@Injectable()
export class AdminRateLimitService {
  private readonly buckets = new Map<string, RateLimitBucket>();

  constructor(private readonly config: AppConfigService) {}

  consume(key: string): AdminRateLimitResult {
    const now = Date.now();
    const windowMs = this.config.adminAuthRateLimitWindowSeconds * 1000;
    const maxRequests = this.config.adminAuthRateLimitMaxRequests;
    const existing = this.buckets.get(key);
    const bucket =
      existing && existing.resetAt > now ? existing : { count: 0, resetAt: now + windowMs };

    bucket.count += 1;
    this.buckets.set(key, bucket);

    const remaining = Math.max(maxRequests - bucket.count, 0);
    const retryAfterSeconds = Math.max(Math.ceil((bucket.resetAt - now) / 1000), 1);
    const result = {
      allowed: bucket.count <= maxRequests,
      remaining,
      resetAt: new Date(bucket.resetAt),
      retryAfterSeconds,
    };

    if (!result.allowed) {
      throw new AdminRateLimitExceededError(retryAfterSeconds);
    }

    return result;
  }

  getStatus(key: string): AdminRateLimitResult | null {
    const bucket = this.buckets.get(key);

    if (!bucket || bucket.resetAt <= Date.now()) {
      return null;
    }

    return {
      allowed: bucket.count <= this.config.adminAuthRateLimitMaxRequests,
      remaining: Math.max(this.config.adminAuthRateLimitMaxRequests - bucket.count, 0),
      resetAt: new Date(bucket.resetAt),
      retryAfterSeconds: Math.max(Math.ceil((bucket.resetAt - Date.now()) / 1000), 1),
    };
  }

  reset(key?: string): void {
    if (key) {
      this.buckets.delete(key);
      return;
    }

    this.buckets.clear();
  }
}
