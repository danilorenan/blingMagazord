import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppConfigService } from '../../config/app-config.service';
import { DatabaseService } from '../../database/database.service';
import { SyncLogService } from '../../domain/sync/sync-log.service';
import { RealPilotService } from '../../real-pilot/services/real-pilot.service';
import { RealControlledPromotionInput } from '../real-controlled.schemas';
import {
  RealControlledConfirmationRequiredError,
  RealControlledDisabledError,
  RealControlledPromotionNotAllowedError,
  RealControlledRunNotFoundError,
} from '../real-controlled.errors';
import {
  REAL_CONTROLLED_DRY_RUN_BY_REAL_STEP,
  REAL_CONTROLLED_REAL_STEPS,
} from '../real-controlled.types';
import { RealControlledChecklistService } from './real-controlled-checklist.service';
import { RealControlledSafetyService } from './real-controlled-safety.service';

@Injectable()
export class RealControlledPromotionService {
  private readonly previewedRunIds = new Set<string>();

  constructor(
    private readonly config: AppConfigService,
    private readonly db: DatabaseService,
    private readonly checklist: RealControlledChecklistService,
    private readonly safety: RealControlledSafetyService,
    private readonly pilot: RealPilotService,
    private readonly syncLogs: SyncLogService,
  ) {}

  async preview(pilotRunId: string) {
    const run = await this.getRun(pilotRunId);
    const checklist = await this.checklist.getChecklist(pilotRunId);
    const blockers = [
      ...(run.mode !== 'DRY_RUN_ONLY' ? ['SOURCE_RUN_NOT_DRY_RUN_ONLY'] : []),
      ...((checklist as { blockers?: string[] }).blockers ?? []),
    ];
    this.previewedRunIds.add(pilotRunId);
    return this.safety.sanitizeOutput({
      pilotRunId,
      currentMode: run.mode,
      targetMode: 'REAL_CONTROLLED',
      readyToPromote: blockers.length === 0,
      blockers,
      warnings: [
        'Promote creates a derived REAL_CONTROLLED PilotRun and does not execute real steps.',
      ],
      requiredManualEnv: this.safety.envPreview(),
      requiredAllowlists: {
        accountSlug: run.accountSlug ?? run.account.slug,
        skus: run.allowedSkus,
        magazordOrderIds: run.allowedMagazordOrderIds,
        blingInvoiceIds: run.allowedBlingInvoiceIds,
        accessKeys: run.allowedAccessKeys,
      },
      requiredConfirmations: [this.config.realControlledConfirmationPhrase],
      eligibleRealSteps: REAL_CONTROLLED_REAL_STEPS.map((stepKey) => ({
        stepKey,
        dryRunStepKey: REAL_CONTROLLED_DRY_RUN_BY_REAL_STEP[stepKey],
      })),
      ineligibleRealSteps: ['Any bulk or non-listed step'],
      nextRecommendedAction:
        blockers.length === 0
          ? 'Review required env manually, then promote only when enablement is explicitly enabled.'
          : 'Resolve blockers and rerun promotion-preview.',
    });
  }

  async promote(pilotRunId: string, input: RealControlledPromotionInput) {
    this.assertEnabled();
    this.assertPromotionConfirmation(input);
    if (
      this.config.realControlledRequirePromotionPreview &&
      !this.previewedRunIds.has(pilotRunId)
    ) {
      throw new RealControlledPromotionNotAllowedError(['PROMOTION_PREVIEW_REQUIRED']);
    }
    const preview = (await this.preview(pilotRunId)) as {
      readyToPromote: boolean;
      blockers: string[];
    };
    if (!preview.readyToPromote) throw new RealControlledPromotionNotAllowedError(preview.blockers);
    const source = await this.getRun(pilotRunId);
    const created = await this.pilot.createPilotRun({
      accountId: source.accountId,
      name: `${source.name} REAL_CONTROLLED`,
      mode: 'REAL_CONTROLLED',
      allowedSkus: toStringArray(source.allowedSkus),
      allowedMagazordOrderIds: toStringArray(source.allowedMagazordOrderIds),
      allowedBlingInvoiceIds: toStringArray(source.allowedBlingInvoiceIds),
      allowedAccessKeys: toStringArray(source.allowedAccessKeys),
      notes: `Derived from DRY_RUN_ONLY PilotRun ${source.id}`,
    });
    const createdId = (created as { id: string }).id;
    await this.db.pilotRun.update({
      where: { id: createdId },
      data: {
        status: 'READY',
        preflightSnapshot: {
          sourceDryRunPilotRunId: source.id,
          promotionPreviewAt: new Date().toISOString(),
        },
      },
    });
    await this.syncLogs.logInfo({
      accountId: source.accountId,
      entity: 'RealControlled',
      entityId: createdId,
      action: 'real_controlled_promoted',
      direction: 'INTERNAL',
      message: 'Derived REAL_CONTROLLED PilotRun created; no real step executed.',
    });
    return this.safety.sanitizeOutput({
      sourcePilotRunId: source.id,
      promotedPilotRunId: createdId,
      mode: 'REAL_CONTROLLED',
      realStepsExecuted: 0,
      nextRecommendedAction:
        'Run promotion-checklist on the promoted run before any execute-real call.',
    });
  }

  private assertEnabled(): void {
    if (!this.config.realControlledEnabled) throw new RealControlledDisabledError();
  }

  private assertPromotionConfirmation(input: RealControlledPromotionInput): void {
    if (
      this.config.realControlledRequireConfirmation &&
      input.confirmationPhrase !== this.config.realControlledConfirmationPhrase
    ) {
      throw new RealControlledConfirmationRequiredError();
    }
  }

  private async getRun(pilotRunId: string) {
    const run = await this.db.pilotRun.findUnique({
      where: { id: pilotRunId },
      include: { steps: { orderBy: { stepOrder: 'asc' } }, account: true },
    });
    if (!run) throw new RealControlledRunNotFoundError();
    return run;
  }
}

function toStringArray(value: Prisma.JsonValue): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}
