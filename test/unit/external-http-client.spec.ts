import { RetryPolicyService } from '../../src/domain/sync/retry-policy.service';
import { ExternalHttpClient } from '../../src/http/external-http-client';
import {
  ExternalHttpStatusError,
  ExternalHttpTransportError,
} from '../../src/http/external-http-client.errors';
import { ExternalHttpClientMetrics } from '../../src/http/external-http-client.metrics';
import {
  ExternalHttpTransport,
  ExternalHttpTransportResponse,
  NormalizedExternalHttpRequest,
} from '../../src/http/external-http-client.types';
import { InMemoryRateLimitStore } from '../../src/http/rate-limit/in-memory-rate-limit-store';
import { RateLimitService } from '../../src/http/rate-limit/rate-limit.service';
import { SecretRedactionService } from '../../src/security/secret-redaction.service';
import { FetchExternalHttpTransport } from '../../src/http/transports/fetch-external-http.transport';

class FakeTransport implements ExternalHttpTransport {
  readonly requests: NormalizedExternalHttpRequest[] = [];
  private readonly queue: (ExternalHttpTransportResponse<unknown> | Error)[] = [];

  enqueueResponse<T>(response: ExternalHttpTransportResponse<T>): void {
    this.queue.push(response);
  }

  enqueueError(error: Error): void {
    this.queue.push(error);
  }

  async request<T>(
    request: NormalizedExternalHttpRequest,
  ): Promise<ExternalHttpTransportResponse<T>> {
    this.requests.push(request);
    const next = this.queue.shift();

    if (next instanceof Error) {
      throw next;
    }

    if (!next) {
      throw new Error('No fake response queued');
    }

    return next as ExternalHttpTransportResponse<T>;
  }
}

function createClient(
  transport: FakeTransport,
  options: Partial<ConstructorParameters<typeof ExternalHttpClient>[0]> = {},
) {
  const redaction = new SecretRedactionService();
  const retryPolicy = new RetryPolicyService();
  const rateLimit = new RateLimitService(new InMemoryRateLimitStore(), async () => undefined);
  const metrics = new ExternalHttpClientMetrics();

  return {
    client: new ExternalHttpClient(
      {
        providerName: 'INTERNAL_TEST',
        baseUrl: 'https://api.example.com',
        retryEnabled: false,
        ...options,
      },
      transport,
      redaction,
      retryPolicy,
      rateLimit,
      metrics,
      'test',
      undefined,
      async () => undefined,
    ),
    metrics,
  };
}

describe('ExternalHttpClient success', () => {
  it('GET returns data and metadata', async () => {
    const transport = new FakeTransport();
    transport.enqueueResponse({ status: 200, statusText: 'OK', headers: {}, data: { ok: true } });
    const { client } = createClient(transport);

    const response = await client.get<{ ok: boolean }>('/health');

    expect(response.data).toEqual({ ok: true });
    expect(response.providerName).toBe('INTERNAL_TEST');
    expect(response.durationMs).toEqual(expect.any(Number));
    expect(response.requestId).toEqual(expect.any(String));
    expect(transport.requests[0]?.headers['x-request-id']).toBe(response.requestId);
  });

  it('POST sends body and applies default headers', async () => {
    const transport = new FakeTransport();
    transport.enqueueResponse({ status: 201, statusText: 'Created', headers: {}, data: { id: 1 } });
    const { client } = createClient(transport, {
      defaultHeaders: { authorization: 'Bearer token', 'x-custom': 'yes' },
    });

    await client.post('/items', { name: 'Item' }, { requestId: 'req-1' });

    expect(transport.requests[0]).toMatchObject({
      body: { name: 'Item' },
      headers: expect.objectContaining({
        authorization: 'Bearer token',
        'content-type': 'application/json',
        'x-custom': 'yes',
        'x-request-id': 'req-1',
      }),
    });
  });

  it('does not replace an explicit content-type header', async () => {
    const transport = new FakeTransport();
    transport.enqueueResponse({ status: 201, statusText: 'Created', headers: {}, data: { id: 1 } });
    const { client } = createClient(transport);

    await client.post('/items', { name: 'Item' }, { headers: { 'content-type': 'custom/type' } });

    expect(transport.requests[0]?.headers['content-type']).toBe('custom/type');
  });
});

describe('FetchExternalHttpTransport', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('serializes POST object body as non-empty JSON and keeps content-type', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ id: 1 }), {
        status: 201,
        statusText: 'Created',
        headers: { 'content-type': 'application/json' },
      }),
    );
    const transport = new FetchExternalHttpTransport();

    await transport.request({
      providerName: 'INTERNAL_TEST',
      method: 'POST',
      url: 'https://api.example.com/items',
      path: '/items',
      headers: { 'content-type': 'application/json', 'x-request-id': 'req-1' },
      body: { name: 'Item', total: 10 },
      timeoutMs: 1000,
      requestId: 'req-1',
      attempt: 1,
    });

    const firstCall = fetchSpy.mock.calls[0];
    if (!firstCall) throw new Error('fetch was not called');
    const init = firstCall[1];
    if (!init) throw new Error('fetch init was not provided');
    const body = init.body;
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({ 'content-type': 'application/json' });
    expect(body).toBe(JSON.stringify({ name: 'Item', total: 10 }));
    expect(typeof body === 'string' ? body.length : 0).toBeGreaterThan(0);
  });
});

describe('ExternalHttpClient errors', () => {
  it.each([
    [400, 'VALIDATION_ERROR', false],
    [422, 'VALIDATION_ERROR', false],
    [401, 'AUTH_ERROR', false],
    [404, 'NOT_FOUND', false],
    [409, 'CONFLICT', false],
    [429, 'RATE_LIMIT', true],
    [500, 'SERVER_ERROR', true],
  ])('maps HTTP %s to %s', async (status, code, retryable) => {
    const transport = new FakeTransport();
    transport.enqueueError(
      new ExternalHttpStatusError(
        status,
        'Error',
        { client_secret: 'raw' },
        { authorization: 'raw' },
      ),
    );
    const { client } = createClient(transport);

    await expect(
      client.get('/items', { headers: { authorization: 'Bearer raw' } }),
    ).rejects.toMatchObject({
      code,
      retryable,
      responseBodyMasked: { client_secret: '[REDACTED]' },
      headersMasked: expect.objectContaining({ authorization: '[REDACTED]' }),
    });
  });

  it('maps network errors', async () => {
    const transport = new FakeTransport();
    transport.enqueueError(new ExternalHttpTransportError('network down', 'NETWORK_ERROR'));
    const { client } = createClient(transport);

    await expect(client.get('/items')).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
      retryable: true,
    });
  });

  it('maps timeout errors', async () => {
    const transport = new FakeTransport();
    transport.enqueueError(new ExternalHttpTransportError('timeout', 'TIMEOUT'));
    const { client } = createClient(transport);

    await expect(client.get('/items')).rejects.toMatchObject({
      code: 'TIMEOUT',
      retryable: true,
    });
  });

  it('masks sensitive request body in final error', async () => {
    const transport = new FakeTransport();
    const body = { client_secret: 'raw-secret', name: 'safe' };
    transport.enqueueError(new ExternalHttpStatusError(400, 'Bad Request', { error: 'bad' }));
    const { client } = createClient(transport);

    await expect(client.post('/items', body)).rejects.toMatchObject({
      requestBodyMasked: { client_secret: '[REDACTED]', name: 'safe' },
    });
    expect(body.client_secret).toBe('raw-secret');
  });
});

describe('ExternalHttpClient retry behavior', () => {
  it.each([
    new ExternalHttpTransportError('network', 'NETWORK_ERROR'),
    new ExternalHttpTransportError('timeout', 'TIMEOUT'),
    new ExternalHttpStatusError(500, 'Server Error', {}),
    new ExternalHttpStatusError(429, 'Rate Limited', {}),
  ])('retries retryable failures', async (error) => {
    const transport = new FakeTransport();
    transport.enqueueError(error);
    transport.enqueueResponse({ status: 200, statusText: 'OK', headers: {}, data: { ok: true } });
    const { client, metrics } = createClient(transport, { retryEnabled: true, maxRetries: 1 });

    const response = await client.get('/items');

    expect(response.attempt).toBe(2);
    expect(transport.requests).toHaveLength(2);
    expect(metrics.getSnapshot().INTERNAL_TEST?.retriedRequests).toBe(1);
  });

  it.each([
    new ExternalHttpStatusError(400, 'Bad Request', {}),
    new ExternalHttpStatusError(401, 'Unauthorized', {}),
    new ExternalHttpStatusError(404, 'Not Found', {}),
  ])('does not retry non-retryable failures', async (error) => {
    const transport = new FakeTransport();
    transport.enqueueError(error);
    const { client } = createClient(transport, { retryEnabled: true, maxRetries: 3 });

    await expect(client.get('/items')).rejects.toBeDefined();
    expect(transport.requests).toHaveLength(1);
  });

  it('respects maxRetries', async () => {
    const transport = new FakeTransport();
    transport.enqueueError(new ExternalHttpStatusError(500, 'Server Error', {}));
    transport.enqueueError(new ExternalHttpStatusError(500, 'Server Error', {}));
    const { client } = createClient(transport, { retryEnabled: true, maxRetries: 1 });

    await expect(client.get('/items')).rejects.toMatchObject({ attempt: 2 });
    expect(transport.requests).toHaveLength(2);
  });
});
