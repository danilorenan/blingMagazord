import { INestApplication, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ProductionReadinessAdminController } from '../../src/admin/production-readiness-admin.controller';
import { AppConfigService } from '../../src/config/app-config.service';
import { BackupReadinessService } from '../../src/production-readiness/services/backup-readiness.service';
import { DatabaseReadinessService } from '../../src/production-readiness/services/database-readiness.service';
import { EnvironmentReadinessService } from '../../src/production-readiness/services/environment-readiness.service';
import { MigrationReadinessService } from '../../src/production-readiness/services/migration-readiness.service';
import { ProductionReadinessReportService } from '../../src/production-readiness/services/production-readiness-report.service';
import { QueueReadinessService } from '../../src/production-readiness/services/queue-readiness.service';
import { RedisReadinessService } from '../../src/production-readiness/services/redis-readiness.service';
import { RunbookDiagnosticsService } from '../../src/production-readiness/services/runbook-diagnostics.service';
import { SecurityReadinessService } from '../../src/production-readiness/services/security-readiness.service';
import { RunbookTopicNotFoundError } from '../../src/production-readiness/production-readiness.errors';
import { setupApplication } from '../../src/setup-application';

const checks = [
  {
    id: 'database_connected',
    category: 'DATABASE',
    code: 'DATABASE_CONNECTED',
    status: 'PASS',
    severity: 'INFO',
    title: 'Banco conectado',
    message: 'safe',
    nextRecommendedAction: 'none',
  },
];

@Module({
  controllers: [ProductionReadinessAdminController],
  providers: [
    { provide: AppConfigService, useValue: {} },
    { provide: ProductionReadinessReportService, useValue: {} },
    { provide: EnvironmentReadinessService, useValue: {} },
    { provide: SecurityReadinessService, useValue: {} },
    { provide: DatabaseReadinessService, useValue: {} },
    { provide: RedisReadinessService, useValue: {} },
    { provide: QueueReadinessService, useValue: {} },
    { provide: BackupReadinessService, useValue: {} },
    { provide: MigrationReadinessService, useValue: {} },
    { provide: RunbookDiagnosticsService, useValue: {} },
  ],
})
class ProductionReadinessAdminTestModule {}

describe('Production readiness admin e2e', () => {
  let app: INestApplication;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ProductionReadinessAdminTestModule],
    })
      .overrideProvider(AppConfigService)
      .useValue({
        productionReadinessEnabled: true,
        productionReadinessAdminEndpointsEnabled: true,
      })
      .overrideProvider(ProductionReadinessReportService)
      .useValue({
        getReport: jest.fn().mockResolvedValue({
          generatedAt: '2026-05-19T00:00:00.000Z',
          environment: 'test',
          overallStatus: 'READY',
          summary: { pass: 1, warning: 0, fail: 0, skipped: 0, critical: 0 },
          checks,
          blockers: [],
          warnings: [],
          nextRecommendedActions: [],
        }),
        getPreHomologationChecklist: jest.fn().mockResolvedValue({ name: 'pre-homologation' }),
        getPreProductionChecklist: jest.fn().mockResolvedValue({ name: 'pre-production' }),
      })
      .overrideProvider(EnvironmentReadinessService)
      .useValue({ getChecks: jest.fn().mockReturnValue(checks) })
      .overrideProvider(SecurityReadinessService)
      .useValue({ getChecks: jest.fn().mockReturnValue(checks) })
      .overrideProvider(DatabaseReadinessService)
      .useValue({ getChecks: jest.fn().mockResolvedValue(checks) })
      .overrideProvider(RedisReadinessService)
      .useValue({ getChecks: jest.fn().mockResolvedValue(checks) })
      .overrideProvider(QueueReadinessService)
      .useValue({ getChecks: jest.fn().mockResolvedValue(checks) })
      .overrideProvider(BackupReadinessService)
      .useValue({
        getStatus: jest.fn().mockResolvedValue({
          backupDirConfigured: true,
          backupDirExists: false,
          backupDirWritable: false,
          backupDir: 'C:\\safe\\backups',
          lastBackupAt: null,
          lastBackupAgeHours: null,
          retentionDays: 7,
          commandExecutionAllowed: false,
          restoreCommandExecutionAllowed: false,
          warnings: ['NO_LOCAL_BACKUP_FOUND'],
          blockers: [],
        }),
      })
      .overrideProvider(MigrationReadinessService)
      .useValue({
        getStatus: jest.fn().mockReturnValue({
          prismaGenerateAvailable: true,
          migrationStatusKnown: false,
          pendingMigrations: 'unknown',
          databaseSchemaUpToDate: 'manual-check-required',
          advisoryLockWarning: 'advisory lock',
          lastKnownStatus: 'manual',
          warnings: [],
          blockers: [],
        }),
      })
      .overrideProvider(RunbookDiagnosticsService)
      .useValue({
        getRunbook: jest.fn((topic: string) => {
          if (topic === 'missing') {
            throw new RunbookTopicNotFoundError(topic);
          }
          return { topic, title: 'safe runbook', safeChecks: [], recoverySteps: [] };
        }),
      })
      .compile();

    app = moduleRef.createNestApplication();
    setupApplication(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('serves read-only readiness endpoints without secrets', async () => {
    for (const path of [
      '/admin/production-readiness/status',
      '/admin/production-readiness/environment',
      '/admin/production-readiness/security',
      '/admin/production-readiness/database',
      '/admin/production-readiness/redis',
      '/admin/production-readiness/queues',
      '/admin/production-readiness/backups',
      '/admin/production-readiness/migrations',
      '/admin/production-readiness/checklist/pre-homologation',
      '/admin/production-readiness/checklist/pre-production',
      '/admin/production-readiness/runbook/prisma-advisory-lock',
    ]) {
      const response = await request(app.getHttpServer()).get(path).expect(200);
      const serialized = JSON.stringify(response.body);
      expect(serialized).not.toContain('DATABASE_URL');
      expect(serialized).not.toContain('ENCRYPTION_KEY');
      expect(serialized).not.toContain('ADMIN_AUTH_API_KEY_HASH');
      expect(serialized).not.toContain('access_token');
      expect(serialized).not.toContain('<nfeProc');
    }
  });

  it('returns a safe 404 for unknown runbook topics', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/production-readiness/runbook/missing')
      .expect(404);

    expect(JSON.stringify(response.body)).not.toContain('DATABASE_URL');
  });
});
