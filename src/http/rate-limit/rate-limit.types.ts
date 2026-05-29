export interface RateLimitAcquireOptions {
  maxRequests: number;
  windowMs: number;
  wait?: boolean;
}

export interface RateLimitState {
  key: string;
  count: number;
  remaining: number;
  resetAt: Date;
}
