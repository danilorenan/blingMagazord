import { Injectable } from '@nestjs/common';
import { FirstRealOrderPrepReportService } from '../../first-real-order-prep/services/first-real-order-prep-report.service';
import { FirstRealOrderSessionService } from '../../first-real-order-wizard/services/first-real-order-session.service';
import {
  FIRST_REAL_ORDER_OPERATION_REAL_WRITE_STATEMENT,
  FIRST_REAL_ORDER_OPERATION_REQUIRED_ENVS,
  FIRST_REAL_ORDER_OPERATION_SAFE_OFF_ENVS,
} from '../first-real-order-operation.types';
import { FirstRealOrderMappingValidationService } from './first-real-order-mapping-validation.service';
import { FirstRealOrderOperationSafetyService } from './first-real-order-operation-safety.service';

@Injectable()
export class FirstRealOrderOperationReportService {
  constructor(
    private readonly sessions: FirstRealOrderSessionService,
    private readonly mappingValidation: FirstRealOrderMappingValidationService,
    private readonly prepReport: FirstRealOrderPrepReportService,
    private readonly safety: FirstRealOrderOperationSafetyService,
  ) {}

  async getOperationReport(sessionId: string) {
    const session = await this.sessions.getRawSession(sessionId);
    const allowedSkus = jsonArray(session.allowedSkus);
    const mappingStatus =
      allowedSkus.length > 0
        ? await this.mappingValidation.validateMappings(session.accountId, {
            magazordOrderId: session.magazordOrderId,
            skus: allowedSkus,
          })
        : { allMapped: false, blockers: ['NO_ALLOWED_SKUS_IN_SESSION'] };
    const prepReport = await this.prepReport.getPreRealExecutionReport(sessionId);

    return this.safety.sanitizeOperationReport({
      sessionId,
      account: {
        accountId: session.accountId,
        accountSlug: session.accountSlug,
      },
      order: {
        magazordOrderId: session.magazordOrderId,
        status: session.status,
      },
      skus: {
        allowedSkus,
        detectedSkus: jsonArray(session.detectedSkus),
      },
      mappings: mappingStatus,
      session: {
        pilotRunId: session.pilotRunId,
        lastPreviewAt: session.lastPreviewAt,
        preparedAt: session.preparedAt,
        dryRunAt: session.dryRunAt,
        promotedAt: session.promotedAt,
        realExecutedAt: session.realExecutedAt,
      },
      pilotRun: {
        pilotRunId: session.pilotRunId,
      },
      dryRun: {
        performed: Boolean(session.dryRunAt),
        dryRunAt: session.dryRunAt,
      },
      readinessForNextStage: prepReport,
      exactEnvForFutureExecution: FIRST_REAL_ORDER_OPERATION_REQUIRED_ENVS,
      envThatMustRemainOffInThisStage: FIRST_REAL_ORDER_OPERATION_SAFE_OFF_ENVS,
      statement: FIRST_REAL_ORDER_OPERATION_REAL_WRITE_STATEMENT,
      noRealExecutionHappened: true,
      nextRecommendedAction:
        session.dryRunAt && session.pilotRunId
          ? 'Use the future real-controlled stage only after manual review.'
          : 'Finish preview, prepare-local and dry-run before considering the next stage.',
    });
  }
}

function jsonArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}
