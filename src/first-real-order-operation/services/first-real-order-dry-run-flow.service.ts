import { Injectable } from '@nestjs/common';
import { FirstRealOrderDryRunPrepService } from '../../first-real-order-prep/services/first-real-order-dry-run-prep.service';
import { FirstRealOrderPrepReportService } from '../../first-real-order-prep/services/first-real-order-prep-report.service';
import { FirstRealOrderSessionService } from '../../first-real-order-wizard/services/first-real-order-session.service';
import { FirstRealOrderOperationPrepareAndDryRunInput } from '../first-real-order-operation.schemas';
import { FirstRealOrderOperationSafetyService } from './first-real-order-operation-safety.service';

@Injectable()
export class FirstRealOrderDryRunFlowService {
  constructor(
    private readonly sessions: FirstRealOrderSessionService,
    private readonly dryRunPrep: FirstRealOrderDryRunPrepService,
    private readonly prepReport: FirstRealOrderPrepReportService,
    private readonly safety: FirstRealOrderOperationSafetyService,
  ) {}

  async prepareAndDryRun(sessionId: string, input: FirstRealOrderOperationPrepareAndDryRunInput) {
    this.safety.assertNoBlingWrite();
    this.safety.assertNoRealControlledPromotion();
    const session = await this.sessions.getRawSession(sessionId);
    const orderInput = { magazordOrderId: session.magazordOrderId };
    const summary: Record<string, unknown> = {
      sessionId,
      steps: [],
      blockers: [],
      warnings: [],
      writesPerformed: false,
      promotedRealControlled: false,
    };

    const preview = await this.runStep(summary, 'preview-from-real-read', () =>
      this.dryRunPrep.previewFromRealRead(sessionId, orderInput),
    );
    if (!preview.ok) return this.failed(summary);

    const prepare = await this.runStep(summary, 'prepare-from-real-read', () =>
      this.dryRunPrep.prepareFromRealRead(sessionId, orderInput),
    );
    if (!prepare.ok) return this.failed(summary);

    const dryRun = await this.runStep(summary, 'create-dry-run-and-run', () =>
      this.dryRunPrep.createDryRunAndRun(sessionId, input),
    );
    if (!dryRun.ok) return this.failed(summary);

    const report = await this.prepReport.getPreRealExecutionReport(sessionId);
    const pilotRunId =
      (toRecord(dryRun.result).pilotRunId as string | undefined) ?? session.pilotRunId;
    return this.safety.sanitizeOutput({
      ...summary,
      status: 'DRY_RUN_SEQUENCE_COMPLETED',
      pilotRunId,
      dryRunStatus: 'PASSED_OR_REVIEW_REQUIRED',
      preRealExecutionReport: report,
      nextRecommendedAction:
        'Review the operation report. Real execution remains blocked and belongs to a future stage.',
    });
  }

  private async runStep(
    summary: Record<string, unknown>,
    step: string,
    handler: () => Promise<unknown>,
  ): Promise<{ ok: boolean; result?: unknown }> {
    try {
      const result = await handler();
      getSteps(summary).push({ step, status: 'PASSED', result });
      return { ok: true, result };
    } catch (error) {
      getSteps(summary).push({
        step,
        status: 'FAILED',
        error: error instanceof Error ? error.message : 'STEP_FAILED',
      });
      getStrings(summary, 'blockers').push(`${step.toUpperCase().replace(/-/g, '_')}_FAILED`);
      return { ok: false };
    }
  }

  private failed(summary: Record<string, unknown>) {
    return this.safety.sanitizeOutput({
      ...summary,
      status: 'STOPPED_ON_FIRST_FAILURE',
      nextRecommendedAction: 'Fix the failed step, then retry prepare-and-dry-run.',
    });
  }
}

function getSteps(summary: Record<string, unknown>): unknown[] {
  if (!Array.isArray(summary.steps)) summary.steps = [];
  return summary.steps as unknown[];
}

function getStrings(summary: Record<string, unknown>, key: string): string[] {
  if (!Array.isArray(summary[key])) summary[key] = [];
  return summary[key] as string[];
}

function toRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
