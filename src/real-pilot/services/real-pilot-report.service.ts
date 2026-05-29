import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { ReconciliationReportService } from '../../reconciliation/services/reconciliation-report.service';
import { sanitizePilotData } from './real-pilot-safety.service';

@Injectable()
export class RealPilotReportService {
  constructor(
    private readonly db: DatabaseService,
    private readonly reconciliation: ReconciliationReportService,
  ) {}

  async generate(pilotRunId: string): Promise<unknown> {
    const run = await this.db.pilotRun.findUnique({
      where: { id: pilotRunId },
      include: { steps: { orderBy: { stepOrder: 'asc' } }, account: true },
    });
    if (!run) return null;
    const reconciliation = await this.reconciliation.getAccountReport(run.accountId);
    const steps = run.steps.map((step) => ({
      stepKey: step.stepKey,
      status: step.status,
      requiresConfirmation: step.requiresConfirmation,
      requiresManualVerification: step.requiresManualVerification,
      startedAt: step.startedAt,
      finishedAt: step.finishedAt,
      lastError: step.lastError,
      hasDryRunResult: step.dryRunResult != null,
      hasResult: step.result != null,
    }));
    return sanitizePilotData({
      pilotRunId: run.id,
      status: run.status,
      mode: run.mode,
      accountId: run.accountId,
      accountSlug: run.accountSlug ?? run.account.slug,
      startedAt: run.startedAt,
      finishedAt: run.finishedAt,
      abortedAt: run.abortedAt,
      stepsSummary: {
        total: steps.length,
        passed: steps.filter((step) => step.status === 'PASSED').length,
        failed: steps.filter((step) => step.status === 'FAILED').length,
        pending: steps.filter((step) => step.status === 'PENDING').length,
      },
      writesExecuted: run.steps
        .filter((step) => step.stepKey.startsWith('REAL_SYNC') && step.status === 'PASSED')
        .map((step) => step.stepKey),
      dryRuns: run.steps
        .filter((step) => step.dryRunResult != null)
        .map((step) => ({ stepKey: step.stepKey, status: step.status })),
      manualVerifications: run.steps
        .filter((step) => step.requiresManualVerification && step.status === 'PASSED')
        .map((step) => step.stepKey),
      failures: run.steps
        .filter((step) => step.status === 'FAILED')
        .map((step) => ({ stepKey: step.stepKey, lastError: step.lastError })),
      reconciliationFinal: reconciliation.summary,
      steps,
      warnings: reconciliation.nextRecommendedActions,
      nextRecommendedAction:
        run.status === 'COMPLETED'
          ? 'Arquivar evidências do piloto e manter flags reais desligadas.'
          : 'Concluir passos pendentes ou abortar o piloto com motivo auditável.',
    });
  }
}
