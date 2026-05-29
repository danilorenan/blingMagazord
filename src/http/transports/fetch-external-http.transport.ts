import { Injectable } from '@nestjs/common';
import {
  ExternalHttpTransport,
  ExternalHttpTransportResponse,
  NormalizedExternalHttpRequest,
} from '../external-http-client.types';
import {
  ExternalHttpStatusError,
  ExternalHttpTransportError,
} from '../external-http-client.errors';

@Injectable()
export class FetchExternalHttpTransport implements ExternalHttpTransport {
  async request<T>(
    request: NormalizedExternalHttpRequest,
  ): Promise<ExternalHttpTransportResponse<T>> {
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      controller.abort();
    }, request.timeoutMs);

    try {
      const response = await fetch(request.url, {
        method: request.method,
        headers: request.headers,
        body:
          request.body === undefined
            ? undefined
            : typeof request.body === 'string'
              ? request.body
              : JSON.stringify(request.body),
        signal: controller.signal,
      });
      const data = (await parseResponseBody(response)) as T;
      const headers = Object.fromEntries(response.headers.entries());

      if (!response.ok) {
        throw new ExternalHttpStatusError(response.status, response.statusText, data, headers);
      }

      return {
        status: response.status,
        statusText: response.statusText,
        headers,
        data,
      };
    } catch (error) {
      if (error instanceof ExternalHttpStatusError) {
        throw error;
      }

      if (isAbortError(error)) {
        throw new ExternalHttpTransportError('External HTTP request timed out', 'TIMEOUT', error);
      }

      throw new ExternalHttpTransportError('External HTTP network error', 'NETWORK_ERROR', error);
    } finally {
      clearTimeout(timeout);
    }
  }
}

async function parseResponseBody(response: Response): Promise<unknown> {
  const contentType = response.headers.get('content-type') ?? '';

  if (contentType.includes('application/json')) {
    return response.json();
  }

  return response.text();
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}
