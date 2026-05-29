import { RetryPolicyService } from '../../src/domain/sync/retry-policy.service';

describe('RetryPolicyService', () => {
  const service = new RetryPolicyService();

  it.each([
    [1, 60_000],
    [2, 300_000],
    [3, 900_000],
    [4, 3_600_000],
    [5, 10_800_000],
  ])('attempt %s returns %s ms', (attemptNumber, expectedDelay) => {
    expect(service.getNextDelayMs(attemptNumber)).toBe(expectedDelay);
  });

  it('does not retry above the limit', () => {
    expect(service.shouldRetry({ code: 'NETWORK_ERROR' }, 6, 6)).toBe(false);
  });

  it('retries NETWORK_ERROR', () => {
    expect(service.shouldRetry({ code: 'NETWORK_ERROR' }, 1, 5)).toBe(true);
  });

  it('does not retry VALIDATION_ERROR', () => {
    expect(service.shouldRetry({ code: 'VALIDATION_ERROR' }, 1, 5)).toBe(false);
  });

  it('retries RATE_LIMIT', () => {
    expect(service.shouldRetry({ statusCode: 429 }, 1, 5)).toBe(true);
  });

  it('does not retry AUTH_ERROR initially', () => {
    expect(service.shouldRetry({ statusCode: 401 }, 1, 5)).toBe(false);
  });
});
