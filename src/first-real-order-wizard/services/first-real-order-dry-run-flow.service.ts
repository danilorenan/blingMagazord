import { Injectable } from '@nestjs/common';
import { toOptionalPrismaJson } from '../../database/prisma-json';
import { RealPilotService } from '../../real-pilot/services/real-pilot.service';
import { RealOrderPilotDryRunService } from '../../real-order-pilot/services/real-order-pilot-dry-run.service';
import { RealOrderPilotPreparationService } from '../../real-order-pilot/services/real-order-pilot-preparation.service';
import {
  WizardCreateDryRunPilotInput,
  WizardPrepareLocalInput,
  WizardRunDryRunInput,
} from '../first-real-order-wizard.schemas';
import { FirstRealOrderSafetyService } from './first-real-order-safety.service';
import { FirstRealOrderSessionService } from './first-real-order-session.service';
import {
  FirstRealOrderSkuMappingService,
  toStringArray,
} from './first-real-order-sku-mapping.service';
import { AppConfigService } from '../../config/app-config.service';
import { FirstRealOrderWizardDryRunRequiredError } from '../first-real-order-wizard.errors';

@Injectable()
export class FirstRealOrderDryRunFlowService {
  constructor(
    private readonly config: AppConfigService,
    private readonly sessions: FirstRealOrderSessionService,
    private readonly skuMappings: FirstRealOrderSkuMappingService,
    private readonly preparation: RealOrderPilotPreparationService,
    private readonly pilot: RealPilotService,
    private readonly dryRun: RealOrderPilotDryRunService,
    private readonly safety: FirstRealOrderSafetyService,
  ) {}

  async prepareLocal(sessionId: string, input: WizardPrepareLocalInput) {
    const session = await this.sessions.getRawSession(sessionId);
    if (this.config.firstRealOrderWizardRequireSkuMapping) {
      await this.skuMappings.assertReady(sessionId);
    }
    const result = await this.preparation.prepareLocal(session.accountId, {
      magazordOrderId: session.magazordOrderId,
      source: input.source,
      order: input.order,
    });
    await this.sessions.updateSession(sessionId, {
      preparedAt: new Date(),
      status: 'ORDER_PREPARED',
      blockers: toOptionalPrismaJson(
        (result as { readiness?: { blockers?: string[] } }).readiness?.blockers ?? [],
      ),
    });
    return this.safety.sanitizeOutput({
      result,
      nextRecommendedAction: 'Create a DRY_RUN_ONLY PilotRun for this order.',
    });
  }

  async createDryRunPilot(sessionId: string, input: WizardCreateDryRunPilotInput) {
    const session = await this.sessions.getRawSession(sessionId);
    const allowedSkus = toStringArray(session.allowedSkus).length
      ? toStringArray(session.allowedSkus)
      : toStringArray(session.detectedSkus);
    const run = (await this.pilot.createPilotRun({
      accountId: session.accountId,
      name: input.name,
      mode: 'DRY_RUN_ONLY',
      allowedSkus,
      allowedMagazordOrderIds: [session.magazordOrderId],
    })) as { id?: string };
    await this.sessions.updateSession(sessionId, {
      pilotRunId: run.id,
      status: 'DRY_RUN_READY',
    });
    return this.safety.sanitizeOutput({
      pilotRunId: run.id,
      run,
      nextRecommendedAction: 'Run dry-run for Magazord order to Bling payload.',
    });
  }

  async runDryRun(sessionId: string, input: WizardRunDryRunInput) {
    const session = await this.sessions.getRawSession(sessionId);
    if (!session.pilotRunId) throw new FirstRealOrderWizardDryRunRequiredError();
    const result = await this.dryRun.dryRunBling(session.accountId, session.magazordOrderId, {
      pilotRunId: session.pilotRunId,
      force: input.force,
    });
    await this.sessions.updateSession(sessionId, {
      dryRunAt: new Date(),
      status: 'DRY_RUN_PASSED',
    });
    return this.safety.sanitizeOutput({
      result,
      nextRecommendedAction: 'Review ready-for-real before enabling any local real flags.',
    });
  }
}
