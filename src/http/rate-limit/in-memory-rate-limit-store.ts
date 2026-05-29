import { Injectable } from '@nestjs/common';
import { RateLimitState } from './rate-limit.types';

interface InternalRateLimitState {
  count: number;
  resetAtMs: number;
}

@Injectable()
export class InMemoryRateLimitStore {
  private readonly states = new Map<string, InternalRateLimitState>();

  get(key: string): InternalRateLimitState | undefined {
    return this.states.get(key);
  }

  set(key: string, state: InternalRateLimitState): void {
    this.states.set(key, state);
  }

  reset(key: string): void {
    this.states.delete(key);
  }

  toPublicState(key: string, maxRequests: number): RateLimitState | undefined {
    const state = this.states.get(key);

    if (!state) {
      return undefined;
    }

    return {
      key,
      count: state.count,
      remaining: Math.max(maxRequests - state.count, 0),
      resetAt: new Date(state.resetAtMs),
    };
  }
}
