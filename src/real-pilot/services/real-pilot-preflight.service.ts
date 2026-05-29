import { Injectable } from '@nestjs/common';
import { IntegrationAccountService } from '../../domain/accounts/integration-account.service';
import { BlingHomologationService } from '../../integrations/bling/homologation/bling-homologation.service';
import { AlertObservabilityService } from '../../observability/services/alert-observability.service';
import { ProductionReadinessReportService } from '../../production-readiness/services/production-readiness-report.service';
import { ReconciliationReportService } from '../../reconciliation/services/reconciliation-report.service';
import { RealPilotGuardService } from './real-pilot-guard.service';
import { sanitizePilotData } from './real-pilot-safety.service';

@Injectable()
export class RealPilotPreflightService {
  constructor(
    private readonly productionReadiness: ProductionReadinessReportService,
    private readonly alerts: AlertObservabilityService,
    private readonly reconciliation: ReconciliationReportService,
    private readonly accounts: IntegrationAccountService,
    private readonly blingHomologation: BlingHomologationService,
    private readonly guard: RealPilotGuardService,
  ) {}

  async run(accountId: string): Promise<unknown> {
    const [readiness, alerts, reconciliation, account, blingStatus, guardStatus] =
      await Promise.all([
        this.productionReadiness.getReport(),
        this.alerts.getAlerts(),
        this.reconciliation.getAccountReport(accountId),
        this.accounts.getAccountById(accountId),
        this.blingHomologation.getHomologationStatus(accountId),
        this.guard.getPilotGuardStatus(accountId),
      ]);
    const blockers = [
      ...guardStatus.blockers,
      ...(readiness.overallStatus === 'NOT_READY' ? ['PRODUCTION_READINESS_NOT_READY'] : []),
      ...(reconciliation.summary.critical > 0 ? ['RECONCILIATION_CRITICAL_FINDINGS'] : []),
      ...(alerts.some((alert) => alert.severity === 'CRITICAL') ? ['CRITICAL_ALERTS_PRESENT'] : []),
    ];
    const result = {
      ready: blockers.length === 0,
      accountId,
      accountSlug: account.slug,
      blockers,
      warnings: [
        ...guardStatus.warnings,
        ...readiness.warnings.slice(0, 10),
        ...reconciliation.nextRecommendedActions.slice(0, 10),
      ],
      checks: {
        productionReadiness: {
          overallStatus: readiness.overallStatus,
          summary: readiness.summary,
        },
        observability: {
          criticalAlerts: alerts.filter((alert) => alert.severity === 'CRITICAL').length,
          totalAlerts: alerts.length,
        },
        reconciliation: reconciliation.summary,
        blingHomologation: blingStatus,
        guard: guardStatus,
      },
      nextRecommendedAction:
        blockers.length === 0
          ? 'Executar dry-run do primeiro passo operacional.'
          : 'Resolver blockers antes de qualquer escrita real.',
    };
    return sanitizePilotData(result);
  }
}
