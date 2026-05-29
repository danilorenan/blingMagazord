import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { RealControlledChecklistService } from '../../real-controlled-enablement/services/real-controlled-checklist.service';
import { RealControlledPromotionService } from '../../real-controlled-enablement/services/real-controlled-promotion.service';
import {
  FirstRealOrderWizardConfirmationRequiredError,
  FirstRealOrderWizardDryRunRequiredError,
  FirstRealOrderWizardPromotionRequiredError,
} from '../first-real-order-wizard.errors';
import { WizardPromoteInput } from '../first-real-order-wizard.schemas';
import { FirstRealOrderSafetyService } from './first-real-order-safety.service';
import { FirstRealOrderSessionService } from './first-real-order-session.service';

@Injectable()
export class FirstRealOrderPromotionFlowService {
  constructor(
    private readonly config: AppConfigService,
    private readonly sessions: FirstRealOrderSessionService,
    private readonly promotion: RealControlledPromotionService,
    private readonly checklist: RealControlledChecklistService,
    private readonly safety: FirstRealOrderSafetyService,
  ) {}

  async readyForReal(sessionId: string) {
    const session = await this.sessions.getRawSession(sessionId);
    const blockers = [
      ...(!session.pilotRunId ? ['PILOT_RUN_REQUIRED'] : []),
      ...(!session.dryRunAt ? ['DRY_RUN_REQUIRED'] : []),
      ...(!this.config.firstRealOrderWizardEnabled ? ['FIRST_REAL_ORDER_WIZARD_DISABLED'] : []),
      ...(this.config.firstRealOrderWizardBlockRealExecutionByDefault
        ? ['FIRST_REAL_ORDER_WIZARD_BLOCK_REAL_EXECUTION_BY_DEFAULT']
        : []),
      ...(!this.config.realOrderPilotEnabled ? ['REAL_ORDER_PILOT_DISABLED'] : []),
      ...(!this.config.realControlledEnabled ? ['REAL_CONTROLLED_ENABLEMENT_DISABLED'] : []),
      ...(!this.config.realOrderPilotAllowBlingWrite
        ? ['REAL_ORDER_PILOT_BLING_WRITE_DISABLED']
        : []),
      ...(!this.config.blingRealSyncEnabled ? ['BLING_REAL_SYNC_DISABLED'] : []),
    ];
    return this.safety.sanitizeOutput({
      readyForReal: blockers.length === 0,
      blockers,
      warnings: ['Do not change env automatically; apply locally and restart intentionally.'],
      requiredEnv: [
        'FIRST_REAL_ORDER_WIZARD_ENABLED=true',
        'FIRST_REAL_ORDER_WIZARD_BLOCK_REAL_EXECUTION_BY_DEFAULT=false',
        'REAL_ORDER_PILOT_ENABLED=true',
        'REAL_ORDER_PILOT_ALLOW_BLING_WRITE=true',
        'REAL_CONTROLLED_ENABLEMENT_ENABLED=true',
        'REAL_CONTROLLED_BLOCK_ORDER_REAL_SYNC_BY_DEFAULT=false',
        'BLING_REAL_SYNC_ENABLED=true',
      ],
      requiredAllowlists: {
        FIRST_REAL_ORDER_WIZARD_ALLOWED_ACCOUNT_SLUGS: session.accountSlug ?? 'loja-real-oauth',
        FIRST_REAL_ORDER_WIZARD_ALLOWED_MAGAZORD_ORDER_IDS: session.magazordOrderId,
        FIRST_REAL_ORDER_WIZARD_ALLOWED_SKUS: 'SKU_PILOTO',
        REAL_ORDER_PILOT_ALLOWED_MAGAZORD_ORDER_IDS: session.magazordOrderId,
        REAL_ORDER_PILOT_ALLOWED_SKUS: 'SKU_PILOTO',
      },
      exactConfirmationPhrase: this.config.realOrderPilotConfirmationPhrase,
      exactNextCommands: ['promotion-preview', 'promotion-checklist', 'promote-real-controlled'],
    });
  }

  async promotionPreview(sessionId: string) {
    const session = await this.sessions.getRawSession(sessionId);
    if (!session.pilotRunId) throw new FirstRealOrderWizardPromotionRequiredError();
    return this.promotion.preview(session.pilotRunId);
  }

  async promotionChecklist(sessionId: string) {
    const session = await this.sessions.getRawSession(sessionId);
    if (!session.pilotRunId) throw new FirstRealOrderWizardPromotionRequiredError();
    return this.checklist.getChecklist(session.pilotRunId);
  }

  async promote(sessionId: string, input: WizardPromoteInput) {
    const session = await this.sessions.getRawSession(sessionId);
    if (!session.dryRunAt) throw new FirstRealOrderWizardDryRunRequiredError();
    if (!session.pilotRunId) throw new FirstRealOrderWizardPromotionRequiredError();
    if (input.confirmPromotion !== true || !input.confirmationPhrase) {
      throw new FirstRealOrderWizardConfirmationRequiredError();
    }
    const result = (await this.promotion.promote(session.pilotRunId, {
      confirmPromotion: true,
      confirmationPhrase: input.confirmationPhrase,
    })) as { promotedPilotRunId?: string };
    await this.sessions.updateSession(sessionId, {
      pilotRunId: result.promotedPilotRunId ?? session.pilotRunId,
      promotedAt: new Date(),
      status: 'PROMOTED_REAL_CONTROLLED',
      mode: 'ASSISTED_REAL_CONTROLLED',
    });
    return this.safety.sanitizeOutput(result);
  }
}
