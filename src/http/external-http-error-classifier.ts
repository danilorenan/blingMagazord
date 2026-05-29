import {
  ExternalHttpErrorCode,
  HttpMethod,
  ExternalProviderName,
} from './external-http-client.types';
import { ExternalHttpStatusError, ExternalHttpTransportError } from './external-http-client.errors';

export interface ClassifiedExternalHttpError {
  providerName: ExternalProviderName;
  method: HttpMethod;
  url: string;
  status?: number;
  code: ExternalHttpErrorCode;
  message: string;
  retryable: boolean;
  responseBody?: unknown;
  responseHeaders?: Record<string, string>;
  cause?: unknown;
}

export function classifyExternalHttpError(params: {
  error: unknown;
  providerName: ExternalProviderName;
  method: HttpMethod;
  url: string;
}): ClassifiedExternalHttpError {
  if (params.error instanceof ExternalHttpStatusError) {
    const code = classifyStatus(params.error.status);

    return {
      providerName: params.providerName,
      method: params.method,
      url: params.url,
      status: params.error.status,
      code,
      message: params.error.message,
      retryable: isRetryable(code),
      responseBody: params.error.responseBody,
      responseHeaders: params.error.responseHeaders,
      cause: params.error,
    };
  }

  if (params.error instanceof ExternalHttpTransportError) {
    return {
      providerName: params.providerName,
      method: params.method,
      url: params.url,
      code: params.error.code,
      message: params.error.message,
      retryable: params.error.code !== 'UNKNOWN_ERROR',
      cause: params.error.cause,
    };
  }

  return {
    providerName: params.providerName,
    method: params.method,
    url: params.url,
    code: 'UNKNOWN_ERROR',
    message: 'Unknown external HTTP error',
    retryable: false,
    cause: params.error,
  };
}

function classifyStatus(status: number): ExternalHttpErrorCode {
  if (status === 400 || status === 422) return 'VALIDATION_ERROR';
  if (status === 401 || status === 403) return 'AUTH_ERROR';
  if (status === 404) return 'NOT_FOUND';
  if (status === 409) return 'CONFLICT';
  if (status === 408) return 'TIMEOUT';
  if (status === 429) return 'RATE_LIMIT';
  if (status === 500) return 'SERVER_ERROR';
  if (status === 502) return 'BAD_GATEWAY';
  if (status === 503) return 'SERVICE_UNAVAILABLE';
  if (status === 504) return 'GATEWAY_TIMEOUT';
  return 'UNKNOWN_ERROR';
}

function isRetryable(code: ExternalHttpErrorCode): boolean {
  return [
    'NETWORK_ERROR',
    'TIMEOUT',
    'RATE_LIMIT',
    'SERVER_ERROR',
    'BAD_GATEWAY',
    'SERVICE_UNAVAILABLE',
    'GATEWAY_TIMEOUT',
  ].includes(code);
}
