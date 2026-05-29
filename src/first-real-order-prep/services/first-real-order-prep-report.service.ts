import { Injectable } from '@nestjs/common';
import { FirstRealOrderChecklistService } from '../../first-real-order-wizard/services/first-real-order-checklist.service';
import { FirstRealOrderPromotionFlowService } from '../../first-real-order-wizard/services/first-real-order-promotion-flow.service';
import { FirstRealOrderSessionService } from '../../first-real-order-wizard/services/first-real-order-session.service';
import {
  FIRST_REAL_ORDER_PREP_NEXT_STAGE_ENV,
  FIRST_REAL_ORDER_PREP_SAFE_OFF_ENV,
} from '../first-real-order-prep.types';
import { FirstRealOrderPrepSafetyService } from './first-real-order-prep-safety.service';

@Injectable()
export class FirstRealOrderPrepReportService {
  constructor(
    private readonly sessions: FirstRealOrderSessionService,
    private readonly checklist: FirstRealOrderChecklistService,
    private readonly promotionFlow: FirstRealOrderPromotionFlowService,
    private readonly safety: FirstRealOrderPrepSafetyService,
  ) {}

  async getPreRealExecutionReport(sessionId: string) {
    const session = await this.sessions.getRawSession(sessionId);
    const checklist = await this.checklist.getChecklist(sessionId);
    const readyForReal = await this.safeReadyForReal(sessionId);
    const blockers: string[] = [];
    if (!session.lastPreviewAt) blockers.push('ORDER_PREVIEW_MISSING');
    if (!session.preparedAt) blockers.push('ORDER_PREPARE_LOCAL_MISSING');
    if (!session.dryRunAt) blockers.push('BLING_DRY_RUN_MISSING');
    if (!session.pilotRunId) blockers.push('PILOT_RUN_MISSING');

    return this.safety.sanitizeReport({
      sessionId,
      session: {
        accountId: session.accountId,
        accountSlug: session.accountSlug,
        magazordOrderId: session.magazordOrderId,
        pilotRunId: session.pilotRunId,
        status: session.status,
        lastPreviewAt: session.lastPreviewAt,
        preparedAt: session.preparedAt,
        dryRunAt: session.dryRunAt,
      },
      checklist,
      readyForReal,
      blockers,
      warnings: ['NO_REAL_EXECUTION_HAPPENED', 'REAL_CONTROLLED_PROMOTION_NOT_PERFORMED'],
      exactEnvNeededForNextStage: FIRST_REAL_ORDER_PREP_NEXT_STAGE_ENV,
      envThatMustRemainOffDuringPrep: FIRST_REAL_ORDER_PREP_SAFE_OFF_ENV,
      exactAllowlistsNeeded: {
        accountSlug: session.accountSlug,
        magazordOrderId: session.magazordOrderId,
        skus: session.allowedSkus,
      },
      exactCommandsToRunNext: [
        `curl http://localhost:3000/admin/first-real-order-wizard/sessions/${sessionId}/ready-for-real -H "<ADMIN_AUTH_HEADER>: SUA_CHAVE_ADMIN"`,
        `curl http://localhost:3000/admin/real-controlled/runs/${session.pilotRunId ?? 'PILOT_RUN_ID'}/promotion-checklist -H "<ADMIN_AUTH_HEADER>: SUA_CHAVE_ADMIN"`,
      ],
      noRealExecutionHappened: true,
      nextRecommendedAction:
        blockers.length > 0
          ? 'Finish preview, prepare-local, PilotRun creation, and dry-run before any real-controlled step.'
          : 'Review env/allowlists manually. Real execution remains outside this prep stage.',
    });
  }

  private async safeReadyForReal(sessionId: string): Promise<unknown> {
    try {
      return await this.promotionFlow.readyForReal(sessionId);
    } catch (error) {
      return {
        readyForReal: false,
        blockers: [error instanceof Error ? error.message : 'READY_FOR_REAL_UNAVAILABLE'],
      };
    }
  }
}
