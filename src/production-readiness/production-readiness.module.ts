import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { JobsModule } from '../jobs/jobs.module';
import { ObservabilityModule } from '../observability/observability.module';
import { BackupReadinessService } from './services/backup-readiness.service';
import { DatabaseReadinessService } from './services/database-readiness.service';
import { DeployChecklistService } from './services/deploy-checklist.service';
import { EnvironmentReadinessService } from './services/environment-readiness.service';
import { MigrationReadinessService } from './services/migration-readiness.service';
import { ProductionReadinessReportService } from './services/production-readiness-report.service';
import { QueueReadinessService } from './services/queue-readiness.service';
import { RedisReadinessService } from './services/redis-readiness.service';
import { RunbookDiagnosticsService } from './services/runbook-diagnostics.service';
import { SecurityReadinessService } from './services/security-readiness.service';

const productionReadinessProviders = [
  EnvironmentReadinessService,
  SecurityReadinessService,
  DatabaseReadinessService,
  RedisReadinessService,
  QueueReadinessService,
  BackupReadinessService,
  MigrationReadinessService,
  DeployChecklistService,
  RunbookDiagnosticsService,
  ProductionReadinessReportService,
];

@Module({
  imports: [DatabaseModule, JobsModule, ObservabilityModule],
  providers: productionReadinessProviders,
  exports: productionReadinessProviders,
})
export class ProductionReadinessModule {}
