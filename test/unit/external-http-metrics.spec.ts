import { ExternalHttpClientMetrics } from '../../src/http/external-http-client.metrics';

describe('ExternalHttpClientMetrics', () => {
  it('records counters by provider', () => {
    const metrics = new ExternalHttpClientMetrics();

    metrics.recordRequest('BLING');
    metrics.recordSuccess('BLING', 20);
    metrics.recordRequest('BLING');
    metrics.recordFailure('BLING', 40);
    metrics.recordRetry('BLING');
    metrics.recordRateLimited('BLING');
    metrics.recordRequest('MAGAZORD');

    expect(metrics.getSnapshot().BLING).toMatchObject({
      totalRequests: 2,
      successfulRequests: 1,
      failedRequests: 1,
      retriedRequests: 1,
      rateLimitedRequests: 1,
      averageDurationMs: 30,
      lastRequestAt: expect.any(Date),
    });
    expect(metrics.getSnapshot().MAGAZORD).toMatchObject({ totalRequests: 1 });
  });
});
