import { Injectable } from '@nestjs/common';

export type ClassifiedErrorCode =
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'RATE_LIMIT'
  | 'AUTH_ERROR'
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'INTERNAL_ERROR'
  | 'UNKNOWN_ERROR';

export interface RetryableErrorShape {
  code?: string;
  statusCode?: number;
  message?: string;
}

const retryDelaysMs = [60_000, 300_000, 900_000, 3_600_000, 10_800_000] as const;

@Injectable()
export class RetryPolicyService {
  getNextDelayMs(attemptNumber: number): number | null {
    return retryDelaysMs[attemptNumber - 1] ?? null;
  }

  shouldRetry(error: RetryableErrorShape, attemptNumber: number, maxAttempts: number): boolean {
    if (attemptNumber >= maxAttempts || this.getNextDelayMs(attemptNumber) === null) {
      return false;
    }

    return this.isRetryable(this.classifyError(error));
  }

  classifyError(error: RetryableErrorShape): ClassifiedErrorCode {
    const code = error.code?.toUpperCase();
    const message = error.message?.toLowerCase() ?? '';

    if (code === 'NETWORK_ERROR' || code === 'ECONNRESET' || code === 'ECONNREFUSED') {
      return 'NETWORK_ERROR';
    }

    if (code === 'TIMEOUT' || code === 'ETIMEDOUT' || message.includes('timeout')) {
      return 'TIMEOUT';
    }

    if (error.statusCode === 429 || code === 'RATE_LIMIT') {
      return 'RATE_LIMIT';
    }

    if (error.statusCode === 401 || error.statusCode === 403 || code === 'AUTH_ERROR') {
      return 'AUTH_ERROR';
    }

    if (error.statusCode === 400 || error.statusCode === 422 || code === 'VALIDATION_ERROR') {
      return 'VALIDATION_ERROR';
    }

    if (error.statusCode === 404 || code === 'NOT_FOUND') {
      return 'NOT_FOUND';
    }

    if (error.statusCode === 409 || code === 'CONFLICT') {
      return 'CONFLICT';
    }

    if ((error.statusCode && error.statusCode >= 500) || code === 'INTERNAL_ERROR') {
      return 'INTERNAL_ERROR';
    }

    return 'UNKNOWN_ERROR';
  }

  private isRetryable(errorCode: ClassifiedErrorCode): boolean {
    return ['NETWORK_ERROR', 'TIMEOUT', 'RATE_LIMIT', 'INTERNAL_ERROR'].includes(errorCode);
  }
}
