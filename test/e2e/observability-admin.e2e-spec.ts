import { INestApplication, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ObservabilityAdminController } from '../../src/admin/observability-admin.controller';
import { AppConfigService } from '../../src/config/app-config.service';
import { AlertObservabilityService } from '../../src/observability/services/alert-observability.service';
import { ErrorObservabilityService } from '../../src/observability/services/error-observability.service';
import { HomologationReadinessObservabilityService } from '../../src/observability/services/homologation-readiness-observability.service';
import { IntegrationHealthService } from '../../src/observability/services/integration-health.service';
import { OperationalStatusService } from '../../src/observability/services/operational-status.service';
import { PollingObservabilityService } from '../../src/observability/services/polling-observability.service';
import { PrometheusObservabilityService } from '../../src/observability/services/prometheus-observability.service';
import { QueueObservabilityService } from '../../src/observability/services/queue-observability.service';
import { SyncObservabilityService } from '../../src/observability/services/sync-observability.service';
import { setupApplication } from '../../src/setup-application';

const safeStatus = {
  app: {
    name: 'test',
    version: '0.1.0',
    environment: 'test',
    uptimeSeconds: 1,
    nodeVersion: 'v22',
  },
  dependencies: { database: { status: 'OK' }, redis: { status: 'OK' }, warnings: [], blockers: [] },
  queues: [],
  accounts: { total: 1, active: 1, inactive: 0, readyForBling: 1, readyForMagazord: 1 },
  polling: { cursors: [], recentRuns: [], staleCursors: 0, warnings: [] },
  sync: { jobs: { dead: 0 } },
  recentErrors: { count: 0, items: [] },
  alerts: [],
  security: { adminAuthEnabled: false, realSyncFlagsEnabled: [] },
  warnings: [],
  blockers: [],
};

const accountStatus = {
  accountId: 'account-1',
  accountSlug: 'fake',
  active: true,
  blingOAuth: { authorized: true, hasAccessToken: true, hasRefreshToken: true },
  magazord: { configured: true, ready: true },
  warnings: [],
  blockers: [],
};

@Module({
  controllers: [ObservabilityAdminController],
  providers: [
    { provide: AppConfigService, useValue: {} },
    { provide: OperationalStatusService, useValue: {} },
    { provide: IntegrationHealthService, useValue: {} },
    { provide: QueueObservabilityService, useValue: {} },
    { provide: PollingObservabilityService, useValue: {} },
    { provide: SyncObservabilityService, useValue: {} },
    { provide: ErrorObservabilityService, useValue: {} },
    { provide: AlertObservabilityService, useValue: {} },
    { provide: HomologationReadinessObservabilityService, useValue: {} },
    { provide: PrometheusObservabilityService, useValue: {} },
  ],
})
class ObservabilityAdminTestModule {}

describe('Observability admin e2e', () => {
  let app: INestApplication;
  let config: Record<string, unknown>;

  beforeEach(async () => {
    config = {
      observabilityEnabled: true,
      observabilityAdminEndpointsEnabled: true,
      observabilityExportPrometheusText: false,
    };

    const moduleRef = await Test.createTestingModule({
      imports: [ObservabilityAdminTestModule],
    })
      .overrideProvider(AppConfigService)
      .useValue(
        new Proxy(
          {},
          {
            get: (_target, property: string) => config[property],
          },
        ),
      )
      .overrideProvider(OperationalStatusService)
      .useValue({
        getGlobalStatus: jest.fn().mockResolvedValue(safeStatus),
        getAccountStatus: jest.fn().mockResolvedValue(accountStatus),
        getAccountOperationalSummary: jest
          .fn()
          .mockResolvedValue({ accountId: 'account-1', blockers: [] }),
      })
      .overrideProvider(IntegrationHealthService)
      .useValue({
        getSystemDependenciesStatus: jest
          .fn()
          .mockResolvedValue({ database: { status: 'OK' }, redis: { status: 'OK' } }),
      })
      .overrideProvider(QueueObservabilityService)
      .useValue({
        getQueuesStatus: jest
          .fn()
          .mockResolvedValue([{ queueName: 'orders-queue', waiting: 0, failed: 0 }]),
      })
      .overrideProvider(PollingObservabilityService)
      .useValue({
        getPollingStatus: jest
          .fn()
          .mockResolvedValue({ cursors: [], recentRuns: [], staleCursors: 0 }),
      })
      .overrideProvider(SyncObservabilityService)
      .useValue({
        getGlobalSyncStatus: jest.fn().mockResolvedValue({ jobs: { dead: 0 } }),
        getAccountSyncStatus: jest.fn().mockResolvedValue({ jobs: { dead: 0 } }),
      })
      .overrideProvider(ErrorObservabilityService)
      .useValue({
        listRecentErrors: jest.fn().mockResolvedValue([{ id: 'err-1', message: 'safe error' }]),
      })
      .overrideProvider(AlertObservabilityService)
      .useValue({
        getAlerts: jest.fn().mockResolvedValue([{ code: 'ADMIN_AUTH_DISABLED_WARNING' }]),
      })
      .overrideProvider(HomologationReadinessObservabilityService)
      .useValue({
        getRealOperationReadiness: jest
          .fn()
          .mockResolvedValue({ accountId: 'account-1', ready: true, blockers: [] }),
      })
      .overrideProvider(PrometheusObservabilityService)
      .useValue({
        renderMetrics: jest.fn().mockResolvedValue('bling_magazord_recent_errors_total 0\n'),
      })
      .compile();

    app = moduleRef.createNestApplication();
    setupApplication(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('returns global status without secrets', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/observability/status')
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data.dependencies).toBeDefined();
    expect(JSON.stringify(response.body)).not.toMatch(
      /access_token|client_secret|x-admin-api-key|<nfeProc>/i,
    );
  });

  it('returns dependencies, queues, polling, errors and alerts', async () => {
    await request(app.getHttpServer()).get('/admin/observability/dependencies').expect(200);
    await request(app.getHttpServer()).get('/admin/observability/queues').expect(200);
    await request(app.getHttpServer()).get('/admin/observability/polling').expect(200);
    await request(app.getHttpServer()).get('/admin/observability/errors').expect(200);
    await request(app.getHttpServer()).get('/admin/observability/alerts').expect(200);
  });

  it('returns account status, sync and homologation readiness', async () => {
    await request(app.getHttpServer())
      .get('/admin/observability/accounts/account-1/status')
      .expect(200);
    await request(app.getHttpServer())
      .get('/admin/observability/accounts/account-1/sync')
      .expect(200);
    await request(app.getHttpServer())
      .get('/admin/observability/accounts/account-1/homologation-readiness')
      .expect(200);
  });

  it('blocks Prometheus text when export is disabled and serves it when enabled', async () => {
    await request(app.getHttpServer()).get('/admin/observability/metrics.prom').expect(404);

    config.observabilityExportPrometheusText = true;
    const response = await request(app.getHttpServer())
      .get('/admin/observability/metrics.prom')
      .expect(200);
    expect(response.text).toContain('bling_magazord_recent_errors_total');
    expect(response.text).not.toContain('secret');
  });
});
