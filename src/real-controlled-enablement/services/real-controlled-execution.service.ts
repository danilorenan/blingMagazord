import { Injectable } from '@nestjs/common';
import { PilotRunStatus } from '@prisma/client';
import { AppConfigService } from '../../config/app-config.service';
import { DatabaseService } from '../../database/database.service';
import { SyncLogService } from '../../domain/sync/sync-log.service';
import { RealPilotService } from '../../real-pilot/services/real-pilot.service';
import { RealPilotStepKey } from '../../real-pilot/real-pilot.types';
import {
  RealControlledAlreadyExecutedError,
  RealControlledDisabledError,
  RealControlledGuardBlockedError,
  RealControlledRunNotFoundError,
} from '../real-controlled.errors';
import {
  RealControlledExecutionInput,
  RealControlledFreezeInput,
} from '../real-controlled.schemas';
import { RealControlledChecklistService } from './real-controlled-checklist.service';
import { RealControlledSafetyService } from './real-controlled-safety.service';

@Injectable()
export class RealControlledExecutionService {
  constructor(
    private readonly config: AppConfigService,
    private readonly db: DatabaseService,
    private readonly pilot: RealPilotService,
    private readonly checklist: RealControlledChecklistService,
    private readonly safety: RealControlledSafetyService,
    private readonly syncLogs: SyncLogService,
  ) {}

  async executeRealStep(
    pilotRunId: string,
    stepKey: RealPilotStepKey,
    input: RealControlledExecutionInput,
  ) {
    this.safety.assertRealStepAllowed(stepKey);
    this.assertEnabled();
    this.safety.assertConfirmation({ confirmationPhrase: input.confirmationPhrase });
    const run = await this.getRun(pilotRunId);
    this.safety.assertSingleEntityLimits(run, stepKey);
    const checklist = await this.assertChecklistReady(pilotRunId);
    if (stepKey === 'REAL_SYNC_ORDER_TO_BLING' && !hasOrderDryRunReference(run.steps)) {
      this.assertChecklistDryRunCompleted(checklist);
    } else {
      this.safety.assertDryRunReference(run.steps, stepKey);
    }
    this.safety.assertCategoryFeatureFlag(stepKey);
    const step = run.steps.find((item) => item.stepKey === stepKey);
    if (step?.status === 'PASSED') throw new RealControlledAlreadyExecutedError(stepKey);
    const result = await this.pilot.executeStep(pilotRunId, stepKey, {
      confirmRealPilot: true,
      confirmationPhrase: 'I_UNDERSTAND_THIS_IS_A_REAL_PILOT',
      force: input.force,
    });
    await this.syncLogs.logInfo({
      accountId: run.accountId,
      entity: 'RealControlled',
      entityId: pilotRunId,
      action: 'real_controlled_step_executed',
      direction: 'INTERNAL',
      message: `Real controlled step ${stepKey} executed.`,
    });
    return this.safety.sanitizeOutput(result);
  }

  async freeze(pilotRunId: string, input: RealControlledFreezeInput) {
    const run = await this.getRun(pilotRunId);
    await this.db.pilotRun.update({
      where: { id: pilotRunId },
      data: { status: 'PAUSED', lastError: `Paused by operator: ${input.reason}` },
    });
    await this.syncLogs.logInfo({
      accountId: run.accountId,
      entity: 'RealControlled',
      entityId: pilotRunId,
      action: 'real_controlled_frozen',
      direction: 'INTERNAL',
      message: 'Real controlled PilotRun paused.',
    });
    return this.safety.sanitizeOutput({ pilotRunId, status: 'PAUSED', reason: input.reason });
  }

  async abort(pilotRunId: string, input: { reason: string }) {
    return this.safety.sanitizeOutput(await this.pilot.abortPilotRun(pilotRunId, input));
  }

  private assertEnabled(): void {
    if (!this.config.realControlledEnabled) throw new RealControlledDisabledError();
  }

  private async getRun(pilotRunId: string) {
    const run = await this.db.pilotRun.findUnique({
      where: { id: pilotRunId },
      include: { steps: { orderBy: { stepOrder: 'asc' } }, account: true },
    });
    if (!run) throw new RealControlledRunNotFoundError();
    if (run.status === ('ABORTED' satisfies PilotRunStatus))
      throw new RealControlledRunNotFoundError();
    return run;
  }

  private async assertChecklistReady(pilotRunId: string): Promise<{
    ready?: boolean;
    blockers?: string[];
    checks?: ChecklistCheck[];
  }> {
    const checklist = (await this.checklist.getChecklist(pilotRunId)) as {
      ready?: boolean;
      blockers?: string[];
      checks?: ChecklistCheck[];
    };
    const blockers = normalizeRealControlledChecklistBlockers(checklist);
    if (blockers.length > 0) {
      throw new RealControlledGuardBlockedError(blockers);
    }
    return checklist;
  }

  private assertChecklistDryRunCompleted(checklist: { checks?: ChecklistCheck[] }): void {
    const dryRunCompleted = checklist.checks?.some(
      (check) => check.id === 'DRY_RUN_COMPLETED' && check.passed,
    );
    if (!dryRunCompleted) this.safety.assertDryRunReference([], 'REAL_SYNC_ORDER_TO_BLING');
  }
}

function hasOrderDryRunReference(steps: { stepKey: string; status: string }[]): boolean {
  return steps.some(
    (step) => step.stepKey === 'DRY_RUN_ORDER_TO_BLING' && step.status === 'PASSED',
  );
}

interface ChecklistCheck {
  id: string;
  passed: boolean;
  severity?: string;
  blocker?: string;
}

export function normalizeRealControlledChecklistBlockers(checklist: {
  ready?: boolean;
  blockers?: string[];
  checks?: ChecklistCheck[];
}): string[] {
  const criticalFailedChecks = (checklist.checks ?? [])
    .filter((check) => !check.passed && check.severity === 'CRITICAL')
    .map((check) => check.blocker ?? check.id);
  if ((checklist.checks ?? []).length > 0) {
    return Array.from(new Set(criticalFailedChecks));
  }
  return checklist.ready === true ? [] : Array.from(new Set(checklist.blockers ?? []));
}
