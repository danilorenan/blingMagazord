import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { RealPilotService } from '../../real-pilot/services/real-pilot.service';
import { RealPilotStepKey } from '../../real-pilot/real-pilot.types';
import {
  REAL_PILOT_ASSISTANT_DEFAULT_SEQUENCE,
  REAL_PILOT_ASSISTANT_SAFE_STEPS,
} from '../real-pilot-assistant.types';
import {
  RealPilotAssistantRealExecutionBlockedError,
  RealPilotAssistantRunNotFoundError,
  RealPilotAssistantUnsafeStepError,
} from '../real-pilot-assistant.errors';
import { PilotAssistantRunDrySequenceInput } from '../real-pilot-assistant.schemas';
import { sanitizeAssistantData } from './real-pilot-assistant-safety.service';

@Injectable()
export class RealPilotDryRunOrchestratorService {
  constructor(
    private readonly db: DatabaseService,
    private readonly pilot: RealPilotService,
  ) {}

  async runDrySequence(pilotRunId: string, input: PilotAssistantRunDrySequenceInput) {
    const run = await this.db.pilotRun.findUnique({
      where: { id: pilotRunId },
      include: { steps: { orderBy: { stepOrder: 'asc' } } },
    });
    if (!run) throw new RealPilotAssistantRunNotFoundError();
    if (run.mode !== 'DRY_RUN_ONLY') throw new RealPilotAssistantRealExecutionBlockedError();
    const steps = input.steps ?? REAL_PILOT_ASSISTANT_DEFAULT_SEQUENCE;
    for (const step of steps) this.assertSafeStep(step);

    const results: { stepKey: string; status: 'PASSED' | 'FAILED'; error?: string }[] = [];
    for (const step of steps) {
      try {
        await this.pilot.dryRunStep(pilotRunId, step, { force: false });
        results.push({ stepKey: step, status: 'PASSED' });
      } catch (error) {
        results.push({
          stepKey: step,
          status: 'FAILED',
          error: error instanceof Error ? error.message : 'unknown error',
        });
        if (input.stopOnFirstFailure) break;
      }
    }
    const failed = results.filter((item) => item.status === 'FAILED');
    return sanitizeAssistantData({
      pilotRunId,
      mode: run.mode,
      realExecutionBlocked: true,
      passed: results.filter((item) => item.status === 'PASSED').length,
      failed: failed.length,
      skipped: steps.length - results.length,
      manualRequired: 0,
      results,
      blockers: failed.map((item) => `${item.stepKey}: ${item.error ?? 'failed'}`),
      warnings: [],
      nextRecommendedAction:
        failed.length === 0
          ? 'Review ready-for-real-controlled report.'
          : 'Fix failed dry-run steps before continuing.',
    });
  }

  private assertSafeStep(step: RealPilotStepKey): void {
    if (!REAL_PILOT_ASSISTANT_SAFE_STEPS.includes(step)) {
      throw new RealPilotAssistantUnsafeStepError(step);
    }
  }
}
