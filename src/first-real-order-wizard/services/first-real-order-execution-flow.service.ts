import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { RealControlledExecutionService } from '../../real-controlled-enablement/services/real-controlled-execution.service';
import { RealOrderPilotExecutionService } from '../../real-order-pilot/services/real-order-pilot-execution.service';
import {
  FirstRealOrderWizardDryRunRequiredError,
  FirstRealOrderWizardInvalidStateError,
  FirstRealOrderWizardManualVerificationRequiredError,
  FirstRealOrderWizardPromotionRequiredError,
  FirstRealOrderWizardRealExecutionBlockedError,
} from '../first-real-order-wizard.errors';
import {
  WizardExecuteOneRealOrderInput,
  WizardManualVerifyInput,
  WizardReasonInput,
} from '../first-real-order-wizard.schemas';
import { FirstRealOrderSafetyService } from './first-real-order-safety.service';
import { FirstRealOrderSessionService } from './first-real-order-session.service';

@Injectable()
export class FirstRealOrderExecutionFlowService {
  constructor(
    private readonly config: AppConfigService,
    private readonly sessions: FirstRealOrderSessionService,
    private readonly realOrderExecution: RealOrderPilotExecutionService,
    private readonly realControlledExecution: RealControlledExecutionService,
    private readonly safety: FirstRealOrderSafetyService,
  ) {}

  async executionPreview(sessionId: string) {
    const session = await this.sessions.getRawSession(sessionId);
    if (!session.pilotRunId) throw new FirstRealOrderWizardPromotionRequiredError();
    const result = await this.realOrderExecution.preview(
      session.accountId,
      session.magazordOrderId,
      {
        pilotRunId: session.pilotRunId,
      },
    );
    return this.safety.sanitizeOutput(result);
  }

  async executeOneRealOrder(sessionId: string, input: WizardExecuteOneRealOrderInput) {
    if (!this.config.firstRealOrderWizardEnabled)
      throw new FirstRealOrderWizardRealExecutionBlockedError();
    if (this.config.firstRealOrderWizardBlockRealExecutionByDefault)
      throw new FirstRealOrderWizardRealExecutionBlockedError();
    const session = await this.sessions.getRawSession(sessionId);
    if (!session.pilotRunId) throw new FirstRealOrderWizardPromotionRequiredError();
    if (!session.dryRunAt) throw new FirstRealOrderWizardDryRunRequiredError();
    if (!session.promotedAt) throw new FirstRealOrderWizardPromotionRequiredError();
    const result = await this.realOrderExecution.execute(
      session.accountId,
      session.magazordOrderId,
      {
        pilotRunId: session.pilotRunId,
        confirmRealOrderPilot: input.confirmRealOrderPilot,
        confirmationPhrase: input.confirmationPhrase,
        overrideWarnings: input.overrideWarnings,
        acceptedWarnings: input.acceptedWarnings,
        warningAcceptancePhrase: input.warningAcceptancePhrase,
        force: input.force,
      },
    );
    await this.sessions.updateSession(sessionId, {
      realExecutedAt: new Date(),
      status: 'MANUAL_VERIFICATION_PENDING',
    });
    return this.safety.sanitizeOutput({
      result,
      nextRecommendedAction: 'Verify the order manually in Bling, then mark manual verification.',
    });
  }

  async manualVerify(sessionId: string, input: WizardManualVerifyInput) {
    const session = await this.sessions.getRawSession(sessionId);
    if (this.config.firstRealOrderWizardRequireManualVerify && !session.realExecutedAt) {
      throw new FirstRealOrderWizardManualVerificationRequiredError();
    }
    if (!session.pilotRunId) throw new FirstRealOrderWizardPromotionRequiredError();
    const result = await this.realOrderExecution.manualVerify(
      session.accountId,
      session.magazordOrderId,
      {
        pilotRunId: session.pilotRunId,
        verified: input.verified,
        note: input.note,
      },
    );
    await this.sessions.updateSession(sessionId, {
      manualVerifiedAt: input.verified ? new Date() : null,
      status: input.verified ? 'COMPLETED' : 'MANUAL_VERIFICATION_PENDING',
    });
    return this.safety.sanitizeOutput(result);
  }

  async freeze(sessionId: string, input: WizardReasonInput) {
    const session = await this.sessions.getRawSession(sessionId);
    if (session.pilotRunId) await this.realControlledExecution.freeze(session.pilotRunId, input);
    await this.sessions.updateSession(sessionId, {
      status: 'PAUSED',
      warnings: this.safety.sanitizeOutput({ reason: input.reason }),
    });
    return this.safety.sanitizeOutput({
      sessionId,
      status: 'PAUSED',
      reason: input.reason,
      nextRecommendedAction: 'Resume only after reviewing blockers and latest reports.',
    });
  }

  async abort(sessionId: string, input: WizardReasonInput) {
    const session = await this.sessions.getRawSession(sessionId);
    if (session.status === 'COMPLETED') {
      throw new FirstRealOrderWizardInvalidStateError('Completed sessions cannot be aborted');
    }
    if (session.pilotRunId) await this.realControlledExecution.abort(session.pilotRunId, input);
    await this.sessions.updateSession(sessionId, {
      status: 'ABORTED',
      blockers: this.safety.sanitizeOutput({ reason: input.reason }),
    });
    return this.safety.sanitizeOutput({
      sessionId,
      status: 'ABORTED',
      reason: input.reason,
      nextRecommendedAction:
        'Generate final report and do not continue real execution from this session.',
    });
  }
}
