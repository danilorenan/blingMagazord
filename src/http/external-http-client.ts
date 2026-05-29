import { randomUUID } from 'node:crypto';
import { PinoLogger } from 'nestjs-pino';
import { SecretRedactionService } from '../security/secret-redaction.service';
import { RetryPolicyService } from '../domain/sync/retry-policy.service';
import { RateLimitExceededError } from './external-http-client.errors';
import { classifyExternalHttpError } from './external-http-error-classifier';
import { ExternalHttpClientMetrics } from './external-http-client.metrics';
import {
  ExternalHttpClientOptions,
  ExternalHttpRequestOptions,
  ExternalHttpResponse,
  ExternalHttpTransport,
  NormalizedExternalHttpRequest,
  SleepFunction,
} from './external-http-client.types';
import { buildExternalUrl, normalizeBaseUrl } from './external-http-url';
import { RateLimitService } from './rate-limit/rate-limit.service';
import { ExternalHttpError } from './external-http-client.errors';

const DEFAULT_TIMEOUT_MS = 30_000;
const MIN_TIMEOUT_MS = 1_000;
const MAX_TIMEOUT_MS = 120_000;
const DEFAULT_MAX_RETRIES = 3;
const defaultSleep: SleepFunction = (delayMs) =>
  new Promise((resolve) => {
    setTimeout(resolve, delayMs);
  });

export class ExternalHttpClient {
  private readonly options: Required<
    Pick<
      ExternalHttpClientOptions,
      | 'providerName'
      | 'baseUrl'
      | 'timeoutMs'
      | 'maxRetries'
      | 'retryEnabled'
      | 'rateLimitEnabled'
      | 'allowInsecureHttp'
      | 'userAgent'
    >
  > &
    ExternalHttpClientOptions;

  constructor(
    options: ExternalHttpClientOptions,
    private readonly transport: ExternalHttpTransport,
    private readonly redaction: SecretRedactionService,
    private readonly retryPolicy: RetryPolicyService,
    private readonly rateLimit: RateLimitService,
    private readonly metrics: ExternalHttpClientMetrics,
    private readonly environment: string,
    private readonly logger?: PinoLogger,
    private readonly sleep: SleepFunction = defaultSleep,
  ) {
    this.options = normalizeOptions(options, environment);
  }

  get<T>(path: string, options: ExternalHttpRequestOptions = {}): Promise<ExternalHttpResponse<T>> {
    return this.request<T>({ ...options, method: 'GET', path });
  }

  post<T>(
    path: string,
    body?: unknown,
    options: ExternalHttpRequestOptions = {},
  ): Promise<ExternalHttpResponse<T>> {
    return this.request<T>({ ...options, method: 'POST', path, body });
  }

  put<T>(
    path: string,
    body?: unknown,
    options: ExternalHttpRequestOptions = {},
  ): Promise<ExternalHttpResponse<T>> {
    return this.request<T>({ ...options, method: 'PUT', path, body });
  }

  patch<T>(
    path: string,
    body?: unknown,
    options: ExternalHttpRequestOptions = {},
  ): Promise<ExternalHttpResponse<T>> {
    return this.request<T>({ ...options, method: 'PATCH', path, body });
  }

  delete<T>(
    path: string,
    options: ExternalHttpRequestOptions = {},
  ): Promise<ExternalHttpResponse<T>> {
    return this.request<T>({ ...options, method: 'DELETE', path });
  }

  async request<T>(requestOptions: ExternalHttpRequestOptions): Promise<ExternalHttpResponse<T>> {
    const startedAt = Date.now();
    const method = requestOptions.method ?? 'GET';
    const timeoutMs = normalizeTimeout(requestOptions.timeoutMs ?? this.options.timeoutMs);
    const requestId = requestOptions.requestId ?? randomUUID();
    const maxRetries = requestOptions.maxRetries ?? this.options.maxRetries;
    const retryEnabled = requestOptions.retryEnabled ?? this.options.retryEnabled;
    const url = buildExternalUrl({
      baseUrl: this.options.baseUrl,
      path: requestOptions.path ?? requestOptions.url ?? '',
      query: requestOptions.query,
      allowInsecureHttp: this.options.allowInsecureHttp,
      environment: this.environment,
    });
    const headers = this.buildHeaders(
      requestOptions.headers,
      requestId,
      requestOptions.idempotencyKey,
      requestOptions.body,
    );

    await this.acquireRateLimit(requestOptions.rateLimitKey);

    let lastError: ExternalHttpError | undefined;

    for (let attempt = 1; attempt <= maxRetries + 1; attempt += 1) {
      const normalizedRequest: NormalizedExternalHttpRequest = {
        providerName: this.options.providerName,
        method,
        url,
        path: requestOptions.path ?? requestOptions.url ?? '',
        headers,
        body: requestOptions.body,
        timeoutMs,
        requestId,
        attempt,
      };

      this.metrics.recordRequest(this.options.providerName);
      this.logger?.info(
        this.redaction.redact({
          event: 'external_http_request_started',
          providerName: this.options.providerName,
          method,
          url,
          requestId,
          attempt,
        }),
      );

      try {
        const response = await this.transport.request<T>(normalizedRequest);
        const durationMs = Date.now() - startedAt;
        this.metrics.recordSuccess(this.options.providerName, durationMs);
        this.logger?.info({
          event: 'external_http_request_succeeded',
          providerName: this.options.providerName,
          method,
          status: response.status,
          durationMs,
          requestId,
          attempt,
        });

        return {
          ...response,
          requestId,
          providerName: this.options.providerName,
          durationMs,
          attempt,
        };
      } catch (error) {
        const durationMs = Date.now() - startedAt;
        const externalError = this.toExternalHttpError(error, normalizedRequest, durationMs);
        lastError = externalError;
        this.metrics.recordFailure(this.options.providerName, durationMs);

        if (!retryEnabled || !externalError.retryable || attempt > maxRetries) {
          this.logger?.error(
            this.redaction.redact({
              event: 'external_http_request_failed',
              providerName: this.options.providerName,
              method,
              status: externalError.status,
              durationMs,
              requestId,
              attempt,
              retryable: externalError.retryable,
              errorCode: externalError.code,
            }),
          );
          throw externalError;
        }

        this.metrics.recordRetry(this.options.providerName);
        this.logger?.warn({
          event: 'external_http_request_retried',
          providerName: this.options.providerName,
          method,
          requestId,
          attempt,
          retryable: externalError.retryable,
          errorCode: externalError.code,
        });
        await this.sleep(this.resolveRetryDelay(attempt));
      }
    }

    throw lastError ?? new Error('External HTTP request failed');
  }

  private async acquireRateLimit(rateLimitKey?: string): Promise<void> {
    if (!this.options.rateLimitEnabled || !this.options.rateLimit) {
      return;
    }

    const key = rateLimitKey ?? this.options.providerName;

    try {
      await this.rateLimit.acquire(key, this.options.rateLimit);
    } catch (error) {
      if (error instanceof RateLimitExceededError) {
        this.metrics.recordRateLimited(this.options.providerName);
        this.logger?.warn({
          event: 'external_http_rate_limited',
          providerName: this.options.providerName,
          rateLimitKey: key,
          retryAfterMs: error.retryAfterMs,
        });
      }

      throw error instanceof Error ? error : new Error('Rate limit failed');
    }
  }

  private buildHeaders(
    headers: Record<string, string> | undefined,
    requestId: string,
    idempotencyKey?: string,
    body?: unknown,
  ): Record<string, string> {
    return {
      'user-agent': this.options.userAgent,
      ...(shouldSendJsonBody(body, headers) ? { 'content-type': 'application/json' } : {}),
      ...this.options.defaultHeaders,
      ...headers,
      'x-request-id': requestId,
      ...(idempotencyKey ? { 'idempotency-key': idempotencyKey } : {}),
    };
  }

  private toExternalHttpError(
    error: unknown,
    request: NormalizedExternalHttpRequest,
    durationMs: number,
  ): ExternalHttpError {
    const classified = classifyExternalHttpError({
      error,
      providerName: this.options.providerName,
      method: request.method,
      url: request.url,
    });

    return new ExternalHttpError({
      providerName: this.options.providerName,
      method: request.method,
      url: request.url,
      status: classified.status,
      code: classified.code,
      message: classified.message,
      retryable: classified.retryable,
      requestId: request.requestId,
      durationMs,
      attempt: request.attempt,
      responseBodyMasked: this.redaction.redact(classified.responseBody),
      requestBodyMasked: this.redaction.redact(request.body),
      headersMasked: this.redaction.redact(request.headers),
      cause: classified.cause,
    });
  }

  private resolveRetryDelay(attempt: number): number {
    return this.retryPolicy.getNextDelayMs(attempt) ?? 0;
  }
}

export function normalizeOptions(
  options: ExternalHttpClientOptions,
  environment: string,
): ExternalHttpClient['options'] {
  if (options.providerName.length === 0) {
    throw new Error('providerName is required');
  }

  const timeoutMs = normalizeTimeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;

  if (maxRetries < 0 || maxRetries > 10) {
    throw new Error('maxRetries must be between 0 and 10');
  }

  return {
    ...options,
    baseUrl: normalizeBaseUrl(options.baseUrl, Boolean(options.allowInsecureHttp), environment),
    timeoutMs,
    maxRetries,
    retryEnabled: options.retryEnabled ?? true,
    rateLimitEnabled: options.rateLimitEnabled ?? false,
    allowInsecureHttp: options.allowInsecureHttp ?? false,
    userAgent: options.userAgent ?? 'bling-magazord-middleware/0.1.0',
  };
}

function normalizeTimeout(timeoutMs: number): number {
  if (!Number.isInteger(timeoutMs) || timeoutMs < MIN_TIMEOUT_MS || timeoutMs > MAX_TIMEOUT_MS) {
    throw new Error('timeoutMs must be an integer between 1000 and 120000');
  }

  return timeoutMs;
}

function shouldSendJsonBody(body: unknown, headers?: Record<string, string>): boolean {
  if (body === undefined || typeof body === 'string') return false;
  return !Object.keys(headers ?? {}).some((key) => key.toLowerCase() === 'content-type');
}
