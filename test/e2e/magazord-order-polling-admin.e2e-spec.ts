import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { MagazordOrderPollingAdminController } from '../../src/admin/magazord-order-polling-admin.controller';
import { MagazordOrderPollingService } from '../../src/domain/orders/magazord-order-polling.service';
import { MagazordOrderPollingGuardService } from '../../src/domain/polling/polling-guard.service';
import { PollingCursorService } from '../../src/domain/polling/polling-cursor.service';
import { PollingRunService } from '../../src/domain/polling/polling-run.service';
import { SyncLogService } from '../../src/domain/sync/sync-log.service';
import { AppConfigService } from '../../src/config/app-config.service';
import { PollingDisabledError } from '../../src/domain/polling/polling.errors';
import { setupApplication } from '../../src/setup-application';

describe('Magazord order polling admin e2e', () => {
  let app: INestApplication;
  const guard = {
    getPollingGuardStatus: jest.fn().mockResolvedValue({
      accountId: 'account-1',
      pollingEnabled: false,
      scheduleEnabled: false,
      accountAllowed: false,
      blockers: ['MAGAZORD_ORDER_POLLING_DISABLED'],
    }),
  };
  const cursor = {
    getCursorStatus: jest.fn().mockResolvedValue({
      id: 'cursor-1',
      accountId: 'account-1',
      status: 'IDLE',
      lastFetchedUpdatedAt: null,
    }),
    resetCursor: jest.fn().mockResolvedValue({ id: 'cursor-1', status: 'IDLE' }),
  };
  const runs = {
    listRuns: jest.fn().mockResolvedValue([{ id: 'run-1', status: 'SUCCESS' }]),
    getRun: jest.fn().mockResolvedValue({ id: 'run-1', status: 'SUCCESS' }),
  };
  const polling = {
    dryRunPollOrders: jest.fn().mockResolvedValue({
      accountId: 'account-1',
      dryRun: true,
      windowStart: '2026-05-18T00:00:00.000Z',
      windowEnd: '2026-05-18T01:00:00.000Z',
      fetchedCount: 0,
      enqueuedCount: 0,
      skippedCount: 0,
      failedCount: 0,
      pageCount: 0,
      warnings: ['FETCH_PREVIEW_DISABLED'],
    }),
    pollOrdersOnce: jest.fn().mockRejectedValue(new PollingDisabledError()),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [MagazordOrderPollingAdminController],
      providers: [
        { provide: MagazordOrderPollingGuardService, useValue: guard },
        { provide: PollingCursorService, useValue: cursor },
        { provide: PollingRunService, useValue: runs },
        { provide: MagazordOrderPollingService, useValue: polling },
        { provide: SyncLogService, useValue: { logInfo: jest.fn() } },
        { provide: AppConfigService, useValue: config() },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    setupApplication(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns polling status and dry-run without secrets', async () => {
    const status = await request(app.getHttpServer())
      .get('/admin/polling/magazord/orders/account-1/status')
      .expect(200);
    const dryRun = await request(app.getHttpServer())
      .post('/admin/polling/magazord/orders/account-1/dry-run')
      .send({ updatedAfter: '2026-05-18T00:00:00Z', maxPages: 1, maxOrders: 10 })
      .expect(201);

    expect(status.body.data.cursor.id).toBe('cursor-1');
    expect(dryRun.body.data.dryRun).toBe(true);
    expectNoSecrets([status.body, dryRun.body]);
  });

  it('blocks run-once by default and exposes run/reset endpoints', async () => {
    const blocked = await request(app.getHttpServer())
      .post('/admin/polling/magazord/orders/account-1/run-once')
      .send({ updatedAfter: '2026-05-18T00:00:00Z', maxPages: 1 })
      .expect(403);
    const list = await request(app.getHttpServer())
      .get('/admin/polling/magazord/orders/account-1/runs')
      .expect(200);
    const detail = await request(app.getHttpServer())
      .get('/admin/polling/magazord/orders/account-1/runs/run-1')
      .expect(200);
    const reset = await request(app.getHttpServer())
      .post('/admin/polling/magazord/orders/account-1/cursor/reset')
      .send({ lastFetchedUpdatedAt: '2026-05-18T00:00:00Z', reason: 'test reset' })
      .expect(201);

    expect(blocked.body.error.code).toBe('MAGAZORD_ORDER_POLLING_DISABLED');
    expect(list.body.data[0].id).toBe('run-1');
    expect(detail.body.data.id).toBe('run-1');
    expect(reset.body.data.id).toBe('cursor-1');
    expectNoSecrets([blocked.body, list.body, detail.body, reset.body]);
  });

  it('runs once when service guard allows in test override', async () => {
    polling.pollOrdersOnce.mockResolvedValueOnce({
      accountId: 'account-1',
      dryRun: false,
      runId: 'run-allowed-1',
      windowStart: '2026-05-18T00:00:00.000Z',
      windowEnd: '2026-05-18T01:00:00.000Z',
      fetchedCount: 2,
      enqueuedCount: 2,
      skippedCount: 0,
      failedCount: 0,
      pageCount: 1,
      warnings: [],
    });

    const response = await request(app.getHttpServer())
      .post('/admin/polling/magazord/orders/account-1/run-once')
      .send({ updatedAfter: '2026-05-18T00:00:00Z', maxPages: 1, maxOrders: 2 })
      .expect(201);

    expect(response.body.data.runId).toBe('run-allowed-1');
    expect(response.body.data.enqueuedCount).toBe(2);
    expectNoSecrets(response.body);
  });
});

function config(): Partial<AppConfigService> {
  return {
    magazordOrderPollingEnabled: false,
    magazordOrderPollingScheduleEnabled: false,
    magazordOrderPollingCron: '*/10 * * * *',
    magazordOrderPollingLookbackMinutes: 30,
    magazordOrderPollingMaxPages: 3,
    magazordOrderPollingPageSize: 50,
    magazordOrderPollingMaxOrdersPerRun: 100,
    magazordOrderPollingEnqueueSyncToBling: false,
    magazordOrderPollingRequireAccountAllowlist: true,
    magazordOrderPollingAllowedAccountSlugs: [],
  };
}

function expectNoSecrets(value: unknown): void {
  const serialized = JSON.stringify(value);
  for (const forbidden of [
    'access_token',
    'refresh_token',
    'client_secret',
    'Authorization',
    'Bearer',
    'magazordApiToken',
    'magazordApiSecret',
    'encrypted',
  ]) {
    expect(serialized).not.toContain(forbidden);
  }
}
