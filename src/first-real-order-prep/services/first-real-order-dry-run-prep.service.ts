import { Injectable } from '@nestjs/common';
import { toOptionalPrismaJson } from '../../database/prisma-json';
import { FirstRealOrderDryRunFlowService } from '../../first-real-order-wizard/services/first-real-order-dry-run-flow.service';
import { FirstRealOrderSessionService } from '../../first-real-order-wizard/services/first-real-order-session.service';
import { FirstRealOrderPrepInvalidStateError } from '../first-real-order-prep.errors';
import {
  FirstRealOrderPrepCreateDryRunAndRunInput,
  FirstRealOrderPrepCreateWizardSessionInput,
  FirstRealOrderPrepSessionOrderInput,
} from '../first-real-order-prep.schemas';
import { FirstRealOrderMagazordReadService } from './first-real-order-magazord-read.service';
import { FirstRealOrderPrepSafetyService } from './first-real-order-prep-safety.service';

@Injectable()
export class FirstRealOrderDryRunPrepService {
  constructor(
    private readonly sessions: FirstRealOrderSessionService,
    private readonly dryRunFlow: FirstRealOrderDryRunFlowService,
    private readonly magazordRead: FirstRealOrderMagazordReadService,
    private readonly safety: FirstRealOrderPrepSafetyService,
  ) {}

  async createWizardSession(accountId: string, input: FirstRealOrderPrepCreateWizardSessionInput) {
    this.safety.assertNoBlingWrite();
    this.safety.assertAllowedOrder(input.magazordOrderId);
    this.safety.assertAllowedSkus(input.allowedSkus);
    const session = await this.sessions.createSession({
      accountId,
      magazordOrderId: input.magazordOrderId,
      allowedSkus: input.allowedSkus,
      notes: input.notes,
    });
    return this.safety.sanitizeOutput({
      sessionId: (session as { id?: string }).id,
      session,
      writesPerformed: false,
      nextRecommendedAction:
        'Preview and prepare the order through the wizard-backed prep endpoints.',
    });
  }

  async previewFromRealRead(sessionId: string, input: FirstRealOrderPrepSessionOrderInput) {
    const session = await this.sessions.getRawSession(sessionId);
    this.assertSameOrder(session.magazordOrderId, input.magazordOrderId);
    const { order } = await this.magazordRead.readOneRaw(session.accountId, input.magazordOrderId);
    const detectedSkus = this.safety.extractSkus(order);
    const status = detectedSkus.length > 0 ? 'WAITING_FOR_SKU_MAPPING' : 'ORDER_PREVIEWED';
    const updated = await this.sessions.updateSession(sessionId, {
      detectedSkus: toOptionalPrismaJson(detectedSkus),
      lastPreviewAt: new Date(),
      status,
    });
    return this.safety.sanitizeOutput({
      sessionId,
      session: updated,
      preview: this.safety.sanitizeOrderPreview(order),
      detectedSkus,
      writesPerformed: false,
      nextRecommendedAction: 'Run prepare-from-real-read after SKU mapping checklist is clean.',
    });
  }

  async prepareFromRealRead(sessionId: string, input: FirstRealOrderPrepSessionOrderInput) {
    const session = await this.sessions.getRawSession(sessionId);
    this.assertSameOrder(session.magazordOrderId, input.magazordOrderId);
    const { order } = await this.magazordRead.readOneRaw(session.accountId, input.magazordOrderId);
    const readiness = await this.dryRunFlow.prepareLocal(sessionId, {
      source: 'MANUAL_PAYLOAD',
      order,
    });
    return this.safety.sanitizeOutput({
      sessionId,
      readiness,
      blingWritesPerformed: false,
      nextRecommendedAction: 'Create a DRY_RUN_ONLY PilotRun and run the Bling dry-run.',
    });
  }

  async createDryRunAndRun(sessionId: string, input: FirstRealOrderPrepCreateDryRunAndRunInput) {
    this.safety.assertNoBlingWrite();
    let session = await this.sessions.getRawSession(sessionId);
    let pilotRunId = session.pilotRunId;
    let pilotCreation: unknown;
    if (!pilotRunId) {
      pilotCreation = await this.dryRunFlow.createDryRunPilot(sessionId, {
        name: input.pilotRunName,
      });
      session = await this.sessions.getRawSession(sessionId);
      pilotRunId = session.pilotRunId;
    }
    const dryRun = await this.dryRunFlow.runDryRun(sessionId, { force: input.force });
    return this.safety.sanitizeOutput({
      sessionId,
      pilotRunId,
      pilotCreation,
      dryRun,
      realBlingWritePerformed: false,
      promotedRealControlled: false,
      nextRecommendedAction:
        'Review pre-real-execution-report before any future real execution step.',
    });
  }

  private assertSameOrder(sessionOrderId: string, inputOrderId: string): void {
    if (sessionOrderId !== inputOrderId) {
      throw new FirstRealOrderPrepInvalidStateError(
        'Request order id does not match the wizard session order id',
      );
    }
  }
}
