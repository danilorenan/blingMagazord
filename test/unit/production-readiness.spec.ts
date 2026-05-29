import { readFileSync } from 'fs';
import { mkdtemp, rm, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { AppConfigService } from '../../src/config/app-config.service';
import { BackupReadinessService } from '../../src/production-readiness/services/backup-readiness.service';
import { DatabaseReadinessService } from '../../src/production-readiness/services/database-readiness.service';
import { DeployChecklistService } from '../../src/production-readiness/services/deploy-checklist.service';
import { EnvironmentReadinessService } from '../../src/production-readiness/services/environment-readiness.service';
import { MigrationReadinessService } from '../../src/production-readiness/services/migration-readiness.service';
import { ProductionReadinessReportService } from '../../src/production-readiness/services/production-readiness-report.service';
import { RunbookDiagnosticsService } from '../../src/production-readiness/services/runbook-diagnostics.service';
import { SecurityReadinessService } from '../../src/production-readiness/services/security-readiness.service';
import { RunbookTopicNotFoundError } from '../../src/production-readiness/production-readiness.errors';

function config(overrides: Record<string, unknown> = {}): AppConfigService {
  const values: Record<string, unknown> = {
    environment: 'development',
    databaseUrl: 'postgresql://user:secret@localhost/db',
    redisHost: 'localhost',
    redisPort: 6379,
    corsOrigin: 'http://localhost:3000',
    adminAuthEnabled: false,
    adminAuthAllowPlaintextDevKey: false,
    adminAuthApiKeyHash: '',
    adminAuthRateLimitEnabled: true,
    encryptionKey: 'base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
    encryptionKeyVersion: 'v1',
    productionReadinessRequireAdminAuthInProd: true,
    productionReadinessRequireStrongEncryptionKey: true,
    productionReadinessMinEncryptionKeyBytes: 32,
    productionReadinessRequireRealFlagsDisabled: true,
    productionReadinessRequirePollingDisabledByDefault: true,
    magazordRealSyncEnabled: false,
    blingRealSyncEnabled: false,
    blingRealReadEnabled: false,
    magazordOrderPollingEnabled: false,
    magazordOrderPollingScheduleEnabled: false,
    blingInvoicePollingEnabled: false,
    blingInvoicePollingScheduleEnabled: false,
    observabilityEnabled: true,
    reconciliationEnabled: true,
    ...overrides,
  };
  return new Proxy(
    {},
    { get: (_target, property: string) => values[property] },
  ) as AppConfigService;
}

describe('production readiness services', () => {
  it('validates environment without exposing database connection secrets', () => {
    const service = new EnvironmentReadinessService(config({ environment: 'production' }));
    const checks = service.getChecks();

    expect(checks.some((check) => check.code === 'ENV_DATABASE_CONNECTION_CONFIGURED')).toBe(true);
    expect(JSON.stringify(checks)).not.toContain('postgresql://user:secret');
    expect(checks.find((check) => check.code === 'ENV_ADMIN_AUTH_REQUIRED_IN_PROD')?.status).toBe(
      'FAIL',
    );
  });

  it('validates security flags and encryption key safely', () => {
    const service = new SecurityReadinessService(
      config({
        adminAuthEnabled: true,
        adminAuthApiKeyHash: 'sha256:abcdef',
        blingRealSyncEnabled: true,
        encryptionKey: 'base64:AAAA',
      }),
    );
    const checks = service.getChecks();

    expect(checks.find((check) => check.code === 'SECURITY_CRYPTO_SECRET_STRONG')?.status).toBe(
      'FAIL',
    );
    expect(checks.find((check) => check.code === 'SECURITY_REAL_SYNC_FLAGS_SAFE')?.status).toBe(
      'WARNING',
    );
    expect(JSON.stringify(checks)).not.toContain('sha256:abcdef');
    expect(JSON.stringify(checks)).not.toContain('base64:AAAA');
  });

  it('validates database with safe checks', async () => {
    const db = {
      ping: jest.fn().mockResolvedValue('ok'),
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([
          { table_name: 'IntegrationAccount' },
          { table_name: 'ProductMapping' },
          { table_name: 'OrderMapping' },
          { table_name: 'InvoiceMapping' },
          { table_name: 'JobAttempt' },
          { table_name: 'PollingCursor' },
          { table_name: 'PollingRun' },
        ])
        .mockResolvedValueOnce([{ table_name: '_prisma_migrations' }]),
    };
    const service = new DatabaseReadinessService(db as never);
    const checks = await service.getChecks();

    expect(checks.find((check) => check.code === 'DATABASE_CONNECTED')?.status).toBe('PASS');
    expect(checks.find((check) => check.code === 'DATABASE_CORE_TABLES_PRESENT')?.status).toBe(
      'PASS',
    );
    expect(JSON.stringify(checks)).not.toContain('DATABASE_URL');
  });

  it('returns migration checklist without running shell', () => {
    const service = new MigrationReadinessService();
    const status = service.getStatus();

    expect(status.databaseSchemaUpToDate).toBe('manual-check-required');
    expect(status.advisoryLockWarning).toContain('advisory lock');
  });

  it('returns runbooks and rejects unknown topics safely', () => {
    const service = new RunbookDiagnosticsService();

    expect(service.getRunbook('prisma-advisory-lock').safeChecks.length).toBeGreaterThan(0);
    expect(() => service.getRunbook('missing-topic')).toThrow(RunbookTopicNotFoundError);
  });

  it('aggregates report status and checklist', async () => {
    const report = new ProductionReadinessReportService(
      config(),
      new EnvironmentReadinessService(config()),
      new SecurityReadinessService(config()),
      { getChecks: jest.fn().mockResolvedValue([]) } as never,
      { getChecks: jest.fn().mockResolvedValue([]) } as never,
      { getChecks: jest.fn().mockResolvedValue([]) } as never,
      { getChecks: jest.fn().mockResolvedValue([]) } as never,
      new MigrationReadinessService(),
      new DeployChecklistService(),
    );

    const result = await report.getReport();
    expect(result.checks.length).toBeGreaterThan(0);
    expect(result.overallStatus).toMatch(/READY|READY_WITH_WARNINGS|NOT_READY/);
    expect(JSON.stringify(result)).not.toContain('postgresql://user:secret');
  });

  it('uses unique backup writability probes for concurrent readiness checks', async () => {
    const backupDir = await mkdtemp(join(tmpdir(), 'bling-magazord-backups-'));
    await writeFile(join(backupDir, 'bling-magazord-backup-test.sql'), 'ok');
    const dateSpy = jest.spyOn(Date, 'now').mockReturnValue(1_700_000_000_000);
    const service = new BackupReadinessService(
      config({
        productionReadinessBackupDir: backupDir,
        productionReadinessRequireBackupDir: true,
        productionReadinessMaxBackupAgeHours: 24,
        backupFilenamePrefix: 'bling-magazord-backup',
        backupRetentionDays: 7,
        productionReadinessAllowBackupCommands: false,
        productionReadinessAllowRestoreCommands: false,
      }),
    );

    try {
      const [first, second] = await Promise.all([service.getStatus(), service.getStatus()]);

      expect(first.backupDirWritable).toBe(true);
      expect(second.backupDirWritable).toBe(true);
      expect(first.blockers).not.toContain('BACKUP_DIR_NOT_WRITABLE');
      expect(second.blockers).not.toContain('BACKUP_DIR_NOT_WRITABLE');
    } finally {
      dateSpy.mockRestore();
      await rm(backupDir, { recursive: true, force: true });
    }
  });

  it('keeps backup scripts confirmation-gated', () => {
    const backup = readFileSync('scripts/backup-postgres.ps1', 'utf8');
    const restore = readFileSync('scripts/restore-postgres.ps1', 'utf8');
    const verify = readFileSync('scripts/verify-backup.ps1', 'utf8');

    expect(backup).toContain('ConfirmBackup');
    expect(backup).toContain('pg_dump');
    expect(restore).toContain('ConfirmRestore');
    expect(restore).toContain('I_UNDERSTAND_THIS_RESTORES_DATABASE');
    expect(restore).toContain('pg_restore');
    expect(verify).toContain('BackupFile');
    expect(`${backup}${restore}${verify}`).not.toContain('POSTGRES_PASSWORD');
  });
});
