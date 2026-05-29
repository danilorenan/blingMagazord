import { AppConfigService } from '../../src/config/app-config.service';
import { RetryPolicyService } from '../../src/domain/sync/retry-policy.service';
import { ExternalHttpClientFactory } from '../../src/http/external-http-client.factory';
import { ExternalHttpClientMetrics } from '../../src/http/external-http-client.metrics';
import { InMemoryRateLimitStore } from '../../src/http/rate-limit/in-memory-rate-limit-store';
import { RateLimitService } from '../../src/http/rate-limit/rate-limit.service';
import { FetchExternalHttpTransport } from '../../src/http/transports/fetch-external-http.transport';
import { SecretRedactionService } from '../../src/security/secret-redaction.service';

describe('ExternalHttpClientFactory', () => {
  function createFactory(): ExternalHttpClientFactory {
    return new ExternalHttpClientFactory(
      {
        version: '0.1.0',
        environment: 'test',
      } as AppConfigService,
      new SecretRedactionService(),
      new RetryPolicyService(),
      new RateLimitService(new InMemoryRateLimitStore(), async () => undefined),
      new ExternalHttpClientMetrics(),
      new FetchExternalHttpTransport(),
      { setContext: jest.fn() } as never,
    );
  }

  it('creates client with defaults', () => {
    expect(() =>
      createFactory().createForProvider({
        providerName: 'INTERNAL_TEST',
        baseUrl: 'https://api.example.com',
      }),
    ).not.toThrow();
  });

  it('rejects invalid baseUrl', () => {
    expect(() =>
      createFactory().createForProvider({
        providerName: 'INTERNAL_TEST',
        baseUrl: 'invalid',
      }),
    ).toThrow('Invalid external HTTP baseUrl');
  });

  it('applies default timeout validation', () => {
    expect(() =>
      createFactory().createForProvider({
        providerName: 'INTERNAL_TEST',
        baseUrl: 'https://api.example.com',
        timeoutMs: 999,
      }),
    ).toThrow('timeoutMs must be an integer between 1000 and 120000');
  });
});
