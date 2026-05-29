import { RateLimitExceededError } from '../../src/http/external-http-client.errors';
import { InMemoryRateLimitStore } from '../../src/http/rate-limit/in-memory-rate-limit-store';
import { RateLimitService } from '../../src/http/rate-limit/rate-limit.service';

describe('RateLimitService', () => {
  function createService(): RateLimitService {
    return new RateLimitService(new InMemoryRateLimitStore(), async () => undefined);
  }

  it('allows requests inside the limit', async () => {
    const service = createService();

    await expect(service.acquire('key', { maxRequests: 2, windowMs: 1000 })).resolves.toMatchObject(
      {
        count: 1,
        remaining: 1,
      },
    );
  });

  it('blocks above the limit', async () => {
    const service = createService();
    await service.acquire('key', { maxRequests: 1, windowMs: 1000 });

    await expect(service.acquire('key', { maxRequests: 1, windowMs: 1000 })).rejects.toBeInstanceOf(
      RateLimitExceededError,
    );
  });

  it('updates state and resets', async () => {
    const service = createService();
    await service.acquire('key', { maxRequests: 2, windowMs: 1000 });
    expect(service.getState('key', 2)).toMatchObject({ count: 1 });
    service.reset('key');
    expect(service.getState('key', 2)).toBeUndefined();
  });

  it('keeps independent limits by key', async () => {
    const service = createService();
    await service.acquire('a', { maxRequests: 1, windowMs: 1000 });

    await expect(service.acquire('b', { maxRequests: 1, windowMs: 1000 })).resolves.toMatchObject({
      key: 'b',
    });
  });
});
