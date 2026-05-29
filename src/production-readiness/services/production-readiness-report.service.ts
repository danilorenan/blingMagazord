import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { ProductionReadinessReport, ProductionReadinessCheck } from '../production-readiness.types';
import { BackupReadinessService } from './backup-readiness.service';
import { DatabaseReadinessService } from './database-readiness.service';
import { DeployChecklistService } from './deploy-checklist.service';
import { EnvironmentReadinessService } from './environment-readiness.service';
import { MigrationReadinessService } from './migration-readiness.service';
import { QueueReadinessService } from './queue-readiness.service';
import { RedisReadinessService } from './redis-readiness.service';
import { SecurityReadinessService } from './security-readiness.service';

@Injectable()
export class ProductionReadinessReportService {
  constructor(
    private readonly config: AppConfigService,
    private readonly environment: EnvironmentReadinessService,
    private readonly security: SecurityReadinessService,
    private readonly database: DatabaseReadinessService,
    private readonly redis: RedisReadinessService,
    private readonly queues: QueueReadinessService,
    private readonly backups: BackupReadinessService,
    private readonly migrations: MigrationReadinessService,
    private readonly checklists: DeployChecklistService,
  ) {}

  async getReport(): Promise<ProductionReadinessReport> {
    const checks = await this.getAllChecks();
    const summary = {
      pass: checks.filter((check) => check.status === 'PASS').length,
      warning: checks.filter((check) => check.status === 'WARNING').length,
      fail: checks.filter((check) => check.status === 'FAIL').length,
      skipped: checks.filter((check) => check.status === 'SKIPPED').length,
      critical: checks.filter((check) => check.severity === 'CRITICAL' && check.status === 'FAIL')
        .length,
    };
    const blockers = checks
      .filter((check) => check.status === 'FAIL')
      .map((check) => `${check.code}: ${check.nextRecommendedAction}`);
    const warnings = checks
      .filter((check) => check.status === 'WARNING')
      .map((check) => `${check.code}: ${check.nextRecommendedAction}`);
    const overallStatus =
      summary.fail > 0 ? 'NOT_READY' : summary.warning > 0 ? 'READY_WITH_WARNINGS' : 'READY';

    return {
      generatedAt: new Date().toISOString(),
      environment: this.config.environment,
      overallStatus,
      summary,
      checks,
      blockers,
      warnings,
      nextRecommendedActions: this.nextActions(checks),
    };
  }

  async getAllChecks(): Promise<ProductionReadinessCheck[]> {
    const [database, redis, queues, backups] = await Promise.all([
      this.database.getChecks(),
      this.redis.getChecks(),
      this.queues.getChecks(),
      this.backups.getChecks(),
    ]);
    const checks = [
      ...this.environment.getChecks(),
      ...this.security.getChecks(),
      ...database,
      ...redis,
      ...queues,
      ...backups,
      ...this.migrations.getChecks(),
    ];
    checks.push(...this.operationalModuleChecks(checks));
    return checks;
  }

  async getPreHomologationChecklist(): Promise<unknown> {
    return this.checklists.getPreHomologationChecklist(await this.getAllChecks());
  }

  async getPreProductionChecklist(): Promise<unknown> {
    return this.checklists.getPreProductionChecklist(await this.getAllChecks());
  }

  private operationalModuleChecks(checks: ProductionReadinessCheck[]): ProductionReadinessCheck[] {
    const hasCriticalFailures = checks.some(
      (check) => check.status === 'FAIL' && check.severity === 'CRITICAL',
    );
    return [
      {
        id: 'observability_enabled',
        category: 'OBSERVABILITY',
        code: 'OBSERVABILITY_ENABLED',
        status: this.config.observabilityEnabled ? 'PASS' : 'WARNING',
        severity: this.config.observabilityEnabled ? 'INFO' : 'WARNING',
        title: 'Observabilidade habilitada',
        message: 'Observability complementa production readiness sem chamadas externas.',
        nextRecommendedAction: this.config.observabilityEnabled
          ? 'Nenhuma ação necessária.'
          : 'Habilite OBSERVABILITY_ENABLED=true.',
        safeMetadata: { enabled: this.config.observabilityEnabled },
        docsReference: 'docs/observability.md',
      },
      {
        id: 'reconciliation_enabled',
        category: 'RECONCILIATION',
        code: 'RECONCILIATION_ENABLED',
        status: this.config.reconciliationEnabled ? 'PASS' : 'WARNING',
        severity: this.config.reconciliationEnabled ? 'INFO' : 'WARNING',
        title: 'Reconciliação habilitada',
        message: 'Reconciliation ajuda a limpar inconsistências antes de piloto real.',
        nextRecommendedAction: this.config.reconciliationEnabled
          ? 'Nenhuma ação necessária.'
          : 'Habilite RECONCILIATION_ENABLED=true.',
        safeMetadata: { enabled: this.config.reconciliationEnabled },
        docsReference: 'docs/reconciliation.md',
      },
      {
        id: 'deploy_critical_blockers',
        category: 'DEPLOY',
        code: 'DEPLOY_CRITICAL_BLOCKERS',
        status: hasCriticalFailures ? 'FAIL' : 'PASS',
        severity: hasCriticalFailures ? 'CRITICAL' : 'INFO',
        title: 'Bloqueadores críticos de deploy',
        message: hasCriticalFailures
          ? 'Existem checks críticos falhando.'
          : 'Nenhum check crítico falhando no relatório atual.',
        nextRecommendedAction: hasCriticalFailures
          ? 'Resolva os blockers críticos antes de homologação real.'
          : 'Siga para checklist de homologação.',
        docsReference: 'docs/production-readiness.md',
      },
    ];
  }

  private nextActions(checks: ProductionReadinessCheck[]): string[] {
    const actionable = checks
      .filter((check) => check.status === 'FAIL' || check.status === 'WARNING')
      .slice(0, 8)
      .map((check) => check.nextRecommendedAction);
    return Array.from(new Set(actionable));
  }
}
