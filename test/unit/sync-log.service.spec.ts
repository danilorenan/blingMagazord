import { SyncLogService } from '../../src/domain/sync/sync-log.service';

describe('SyncLogService', () => {
  const database = {
    syncLog: {
      create: jest.fn(),
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  function createService(): SyncLogService {
    return new SyncLogService(database as never);
  }

  it('logSuccess builds the correct payload', async () => {
    database.syncLog.create.mockResolvedValue({ id: 'log-1' });

    await createService().logSuccess({
      accountId: 'account-1',
      entity: 'PRODUCT',
      entityId: 'SKU-1',
      action: 'SYNC_PRODUCT',
      direction: 'BLING_TO_MAGAZORD',
      message: 'Synced',
      requestId: 'req-1',
    });

    expect(database.syncLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        status: 'SUCCESS',
        accountId: 'account-1',
        requestId: 'req-1',
      }),
    });
  });

  it('logError builds the correct payload', async () => {
    database.syncLog.create.mockResolvedValue({ id: 'log-1' });

    await createService().logError({
      entity: 'ORDER',
      action: 'IMPORT_ORDER',
      direction: 'MAGAZORD_TO_BLING',
      message: 'Failed',
      errorCode: 'VALIDATION_ERROR',
      retryable: false,
    });

    expect(database.syncLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        status: 'ERROR',
        errorCode: 'VALIDATION_ERROR',
        retryable: false,
      }),
    });
  });

  it('masks sensitive request and response payloads', async () => {
    database.syncLog.create.mockResolvedValue({ id: 'log-1' });

    await createService().logInfo({
      entity: 'TOKEN',
      action: 'CHECK_MASK',
      direction: 'INTERNAL',
      message: 'Masked',
      requestPayload: { authorization: 'Bearer raw-token' },
      responsePayload: { access_token: 'raw-access-token' },
    });

    expect(database.syncLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        requestPayload: { authorization: '[REDACTED]' },
        responsePayload: { access_token: '[REDACTED]' },
      }),
    });
  });

  it('persists retryable and requestId', async () => {
    database.syncLog.create.mockResolvedValue({ id: 'log-1' });

    await createService().logWarning({
      entity: 'INVOICE',
      action: 'SEND_INVOICE',
      direction: 'BLING_TO_MAGAZORD',
      message: 'Retry later',
      retryable: true,
      requestId: 'req-123',
    });

    expect(database.syncLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        retryable: true,
        requestId: 'req-123',
      }),
    });
  });
});
