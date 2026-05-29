import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { RealPilotStepKey } from '../../real-pilot/real-pilot.types';
import { RealControlledRunNotFoundError } from '../real-controlled.errors';
import { RealControlledChecklistService } from './real-controlled-checklist.service';
import { normalizeRealControlledChecklistBlockers } from './real-controlled-execution.service';
import { RealControlledSafetyService } from './real-controlled-safety.service';

interface ChecklistCheckPreview {
  id: string;
  passed: boolean;
  severity?: string;
  blocker?: string;
}

interface ChecklistPreview {
  ready?: boolean;
  blockers?: string[];
  checks?: ChecklistCheckPreview[];
  dryRunSourcePilotRunId?: string;
}

@Injectable()
export class RealControlledExecutionGuardDebugService {
  constructor(
    private readonly db: DatabaseService,
    private readonly checklist: RealControlledChecklistService,
    private readonly safety: RealControlledSafetyService,
  ) {}

  async getExecutionGuardDebug(pilotRunId: string, stepKey: RealPilotStepKey) {
    const run = await this.db.pilotRun.findUnique({
      where: { id: pilotRunId },
      include: { steps: { orderBy: { stepOrder: 'asc' } } },
    });
    if (!run) throw new RealControlledRunNotFoundError();

    const checklist = (await this.checklist.getChecklist(pilotRunId)) as ChecklistPreview;
    const checks = (checklist.checks ?? []).map((check) => ({
      id: check.id,
      passed: check.passed,
      severity: check.severity,
      blocker: check.blocker,
    }));
    const normalizedBlockers = normalizeRealControlledChecklistBlockers({
      ready: checklist.ready,
      blockers: checklist.blockers,
      checks,
    });
    const dryRunOrderToBling = run.steps.find((step) => step.stepKey === 'DRY_RUN_ORDER_TO_BLING');
    const productionReadinessCheck = checks.find((check) => check.id === 'PRODUCTION_READINESS_OK');

    return this.safety.sanitizeOutput({
      pilotRunId,
      stepKey,
      checklist: {
        ready: checklist.ready === true,
        blockers: checklist.blockers ?? [],
        checks,
      },
      normalizedBlockers: [...normalizedBlockers],
      wouldBlock: normalizedBlockers.length > 0,
      exactBlockReason: [...normalizedBlockers],
      hasChecks: checks.length > 0,
      productionReadinessCheck: productionReadinessCheck
        ? {
            id: productionReadinessCheck.id,
            passed: productionReadinessCheck.passed,
            severity: productionReadinessCheck.severity,
            blocker: productionReadinessCheck.blocker,
          }
        : null,
      dryRunOrderToBlingStatus: dryRunOrderToBling?.status ?? null,
      sourceDryRunPilotRunId: checklist.dryRunSourcePilotRunId ?? null,
    });
  }
}
