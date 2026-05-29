export type ExternalProviderName = 'BLING' | 'MAGAZORD' | 'INTERNAL_TEST';
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface RateLimitOptions {
  maxRequests: number;
  windowMs: number;
  wait?: boolean;
}

export interface ExternalHttpClientOptions {
  providerName: ExternalProviderName;
  baseUrl: string;
  defaultHeaders?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  retryEnabled?: boolean;
  rateLimitEnabled?: boolean;
  rateLimit?: RateLimitOptions;
  sensitiveHeaders?: string[];
  sensitiveQueryParams?: string[];
  allowInsecureHttp?: boolean;
  userAgent?: string;
}

export interface ExternalHttpRequestOptions {
  method?: HttpMethod;
  url?: string;
  path?: string;
  query?: Record<string, string | number | boolean | null | undefined>;
  headers?: Record<string, string>;
  body?: unknown;
  timeoutMs?: number;
  requestId?: string;
  idempotencyKey?: string;
  retryEnabled?: boolean;
  maxRetries?: number;
  rateLimitKey?: string;
  metadata?: Record<string, unknown>;
}

export interface NormalizedExternalHttpRequest {
  providerName: ExternalProviderName;
  method: HttpMethod;
  url: string;
  path: string;
  headers: Record<string, string>;
  body?: unknown;
  timeoutMs: number;
  requestId: string;
  attempt: number;
}

export interface ExternalHttpTransportResponse<T> {
  status: number;
  statusText: string;
  headers: Record<string, string>;
  data: T;
}

export interface ExternalHttpResponse<T> extends ExternalHttpTransportResponse<T> {
  requestId: string;
  providerName: ExternalProviderName;
  durationMs: number;
  attempt: number;
  raw?: unknown;
}

export interface ExternalHttpErrorDetails {
  providerName: ExternalProviderName;
  method: HttpMethod;
  url: string;
  status?: number;
  code: ExternalHttpErrorCode;
  message: string;
  retryable: boolean;
  requestId: string;
  durationMs: number;
  attempt: number;
  responseBodyMasked?: unknown;
  requestBodyMasked?: unknown;
  headersMasked?: unknown;
  cause?: unknown;
}

export type ExternalHttpErrorCode =
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'RATE_LIMIT'
  | 'AUTH_ERROR'
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'SERVER_ERROR'
  | 'BAD_GATEWAY'
  | 'SERVICE_UNAVAILABLE'
  | 'GATEWAY_TIMEOUT'
  | 'UNKNOWN_ERROR';

export interface ExternalHttpTransport {
  request<T>(request: NormalizedExternalHttpRequest): Promise<ExternalHttpTransportResponse<T>>;
}

export type SleepFunction = (delayMs: number) => Promise<void>;
