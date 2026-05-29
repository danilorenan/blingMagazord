import { ExternalHttpErrorCode, ExternalHttpErrorDetails } from './external-http-client.types';

export class ExternalHttpError extends Error {
  readonly providerName: ExternalHttpErrorDetails['providerName'];
  readonly method: ExternalHttpErrorDetails['method'];
  readonly url: string;
  readonly status?: number;
  readonly code: ExternalHttpErrorCode;
  readonly retryable: boolean;
  readonly requestId: string;
  readonly durationMs: number;
  readonly attempt: number;
  readonly responseBodyMasked?: unknown;
  readonly requestBodyMasked?: unknown;
  readonly headersMasked?: unknown;
  readonly cause?: unknown;

  constructor(details: ExternalHttpErrorDetails) {
    super(details.message);
    this.providerName = details.providerName;
    this.method = details.method;
    this.url = details.url;
    this.status = details.status;
    this.code = details.code;
    this.retryable = details.retryable;
    this.requestId = details.requestId;
    this.durationMs = details.durationMs;
    this.attempt = details.attempt;
    this.responseBodyMasked = details.responseBodyMasked;
    this.requestBodyMasked = details.requestBodyMasked;
    this.headersMasked = details.headersMasked;
    this.cause = details.cause;
  }
}

export class ExternalHttpTransportError extends Error {
  constructor(
    message: string,
    public readonly code: 'NETWORK_ERROR' | 'TIMEOUT' | 'UNKNOWN_ERROR',
    public readonly cause?: unknown,
  ) {
    super(message);
  }
}

export class ExternalHttpStatusError extends Error {
  constructor(
    public readonly status: number,
    public readonly statusText: string,
    public readonly responseBody: unknown,
    public readonly responseHeaders: Record<string, string> = {},
  ) {
    super(`External HTTP status ${String(status)}`);
  }
}

export class RateLimitExceededError extends Error {
  constructor(
    public readonly key: string,
    public readonly retryAfterMs: number,
  ) {
    super('External HTTP rate limit exceeded');
  }
}
