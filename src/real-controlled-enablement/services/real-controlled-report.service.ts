import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { ReconciliationReportService } from '../../reconciliation/services/reconciliation-report.service';
import { RealControlledRunNotFoundError } from '../real-controlled.errors';
import { REAL_CONTROLLED_REAL_STEPS } from '../real-controlled.types';
import { RealControlledSafetyService } from './real-controlled-safety.service';

@Injectable()
export class RealControlledReportService {
  constructor(
    private readonly db: DatabaseService,
    private readonly reconciliation: ReconciliationReportService,
    private readonly safety: RealControlledSafetyService,
  ) {}

  async getPostExecutionReport(pilotRunId: string) {
    const run = await this.db.pilotRun.findUnique({
      where: { id: pilotRunId },
      include: { steps: { orderBy: { stepOrder: 'asc' } }, account: true },
    });
    if (!run) throw new RealControlledRunNotFoundError();
    const reconciliation = await this.safe(() =>
      this.reconciliation.getAccountReport(run.accountId),
    );
    const realSteps = run.steps
      .filter((step) => REAL_CONTROLLED_REAL_STEPS.includes(step.stepKey as never))
      .map((step) => ({
        stepKey: step.stepKey,
        status: step.status,
        executed: step.status === 'PASSED',
        hasResult: step.result != null,
        lastError: step.lastError,
      }));
    return this.safety.sanitizeOutput({
      pilotRunId,
      accountId: run.accountId,
      mode: run.mode,
      status: run.status,
      realStepsExecuted: realSteps.filter((step) => step.executed).length,
      realSteps,
      manualVerificationPending: run.steps
        .filter((step) => step.requiresManualVerification && step.status !== 'PASSED')
        .map((step) => step.stepKey),
      reconciliationAfterExecution: reconciliation,
      nextRecommendedAction: realSteps.some((step) => step.executed)
        ? 'Review external systems manually and run final reconciliation.'
        : 'No real step was executed; keep using promotion checklist before proceeding.',
    });
  }

  private async safe<T>(fn: () => Promise<T>): Promise<T | { error: string }> {
    try {
      return await fn();
    } catch (error) {
      return { error: error instanceof Error ? error.message : 'unknown error' };
    }
  }
}
