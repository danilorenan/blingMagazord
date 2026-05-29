import { Controller, Get, Param } from '@nestjs/common';
import { AppConfigService } from '../config/app-config.service';
import { ProductionReadinessDisabledError } from '../production-readiness/production-readiness.errors';
import { BackupReadinessService } from '../production-readiness/services/backup-readiness.service';
import { DatabaseReadinessService } from '../production-readiness/services/database-readiness.service';
import { EnvironmentReadinessService } from '../production-readiness/services/environment-readiness.service';
import { MigrationReadinessService } from '../production-readiness/services/migration-readiness.service';
import { ProductionReadinessReportService } from '../production-readiness/services/production-readiness-report.service';
import { QueueReadinessService } from '../production-readiness/services/queue-readiness.service';
import { RedisReadinessService } from '../production-readiness/services/redis-readiness.service';
import { RunbookDiagnosticsService } from '../production-readiness/services/runbook-diagnostics.service';
import { SecurityReadinessService } from '../production-readiness/services/security-readiness.service';
import { AdminScopes } from '../security/admin-auth/admin-auth.decorators';

@Controller('admin/production-readiness')
@AdminScopes('admin:read')
export class ProductionReadinessAdminController {
  constructor(
    private readonly config: AppConfigService,
    private readonly report: ProductionReadinessReportService,
    private readonly environment: EnvironmentReadinessService,
    private readonly security: SecurityReadinessService,
    private readonly database: DatabaseReadinessService,
    private readonly redis: RedisReadinessService,
    private readonly queues: QueueReadinessService,
    private readonly backups: BackupReadinessService,
    private readonly migrations: MigrationReadinessService,
    private readonly runbooks: RunbookDiagnosticsService,
  ) {}

  @Get('status')
  getStatus(): Promise<unknown> {
    this.assertEnabled();
    return this.report.getReport();
  }

  @Get('environment')
  getEnvironment(): unknown {
    this.assertEnabled();
    return this.environment.getChecks();
  }

  @Get('security')
  getSecurity(): unknown {
    this.assertEnabled();
    return this.security.getChecks();
  }

  @Get('database')
  getDatabase(): Promise<unknown> {
    this.assertEnabled();
    return this.database.getChecks();
  }

  @Get('redis')
  getRedis(): Promise<unknown> {
    this.assertEnabled();
    return this.redis.getChecks();
  }

  @Get('queues')
  getQueues(): Promise<unknown> {
    this.assertEnabled();
    return this.queues.getChecks();
  }

  @Get('backups')
  getBackups(): Promise<unknown> {
    this.assertEnabled();
    return this.backups.getStatus();
  }

  @Get('migrations')
  getMigrations(): unknown {
    this.assertEnabled();
    return this.migrations.getStatus();
  }

  @Get('checklist/pre-homologation')
  getPreHomologationChecklist(): Promise<unknown> {
    this.assertEnabled();
    return this.report.getPreHomologationChecklist();
  }

  @Get('checklist/pre-production')
  getPreProductionChecklist(): Promise<unknown> {
    this.assertEnabled();
    return this.report.getPreProductionChecklist();
  }

  @Get('runbook/:topic')
  getRunbook(@Param('topic') topic: string): unknown {
    this.assertEnabled();
    return this.runbooks.getRunbook(topic);
  }

  private assertEnabled(): void {
    if (
      !this.config.productionReadinessEnabled ||
      !this.config.productionReadinessAdminEndpointsEnabled
    ) {
      throw new ProductionReadinessDisabledError();
    }
  }
}
