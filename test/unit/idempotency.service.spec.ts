import { IdempotencyService } from '../../src/domain/idempotency/idempotency.service';

describe('IdempotencyService', () => {
  const database = {
    idempotencyKey: {
      upsert: jest.fn(),
      update: jest.fn(),
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  function createService(): IdempotencyService {
    return new IdempotencyService(database as never);
  }

  it('generates the same key for the same input', () => {
    const service = createService();
    const input = {
      accountId: 'account-1',
      scope: 'PRODUCT_SYNC',
      entity: 'PRODUCT',
      externalId: 'SKU-1',
    };

    expect(service.buildKey(input)).toBe(service.buildKey(input));
  });

  it('generates different keys for different inputs', () => {
    const service = createService();

    expect(
      service.buildKey({
        accountId: 'account-1',
        scope: 'PRODUCT_SYNC',
        entity: 'PRODUCT',
        externalId: 'SKU-1',
      }),
    ).not.toBe(
      service.buildKey({
        accountId: 'account-1',
        scope: 'PRODUCT_SYNC',
        entity: 'PRODUCT',
        externalId: 'SKU-2',
      }),
    );
  });

  it('does not include sensitive data in the key', () => {
    const service = createService();
    const key = service.buildKey({
      accountId: 'account-1',
      scope: 'ORDER_IMPORT',
      entity: 'ORDER',
      externalId: 'order-1',
    });

    expect(key).not.toContain('token');
    expect(key).not.toContain('password');
    expect(key).not.toContain('secret');
  });

  it('includes scope and accountId in the key prefix', () => {
    const service = createService();
    const key = service.buildKey({
      accountId: 'account-1',
      scope: 'INVOICE_SYNC',
      entity: 'INVOICE',
      externalId: 'invoice-1',
    });

    expect(key).toMatch(/^INVOICE_SYNC:account-1:/);
  });

  it('markCompleted calls persistence correctly', async () => {
    const service = createService();
    database.idempotencyKey.update.mockResolvedValue({ id: 'idem-1' });

    await service.markCompleted({
      accountId: 'account-1',
      scope: 'PRODUCT_SYNC',
      key: 'PRODUCT_SYNC:account-1:hash',
      metadata: { done: true },
    });

    expect(database.idempotencyKey.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          accountId_scope_key: {
            accountId: 'account-1',
            scope: 'PRODUCT_SYNC',
            key: 'PRODUCT_SYNC:account-1:hash',
          },
        },
        data: expect.objectContaining({ status: 'COMPLETED' }),
      }),
    );
  });

  it('markFailed calls persistence correctly', async () => {
    const service = createService();
    database.idempotencyKey.update.mockResolvedValue({ id: 'idem-1' });

    await service.markFailed({
      accountId: 'account-1',
      scope: 'ORDER_IMPORT',
      key: 'ORDER_IMPORT:account-1:hash',
      metadata: { reason: 'validation' },
    });

    expect(database.idempotencyKey.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'FAILED' }),
      }),
    );
  });
});
