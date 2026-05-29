import { Injectable } from '@nestjs/common';
import { toOptionalPrismaJson } from '../../database/prisma-json';
import { RealOrderPilotReadinessService } from '../../real-order-pilot/services/real-order-pilot-readiness.service';
import { RealOrderPilotReportService } from '../../real-order-pilot/services/real-order-pilot-report.service';
import { FirstRealOrderSafetyService } from './first-real-order-safety.service';
import { FirstRealOrderSessionService } from './first-real-order-session.service';
import { FirstRealOrderSkuMappingService } from './first-real-order-sku-mapping.service';

@Injectable()
export class FirstRealOrderReportService {
  constructor(
    private readonly sessions: FirstRealOrderSessionService,
    private readonly skuMappings: FirstRealOrderSkuMappingService,
    private readonly readiness: RealOrderPilotReadinessService,
    private readonly orderReport: RealOrderPilotReportService,
    private readonly safety: FirstRealOrderSafetyService,
  ) {}

  async getFinalReport(sessionId: string) {
    const session = await this.sessions.getRawSession(sessionId);
    const [skuMapping, readiness, orderReport] = await Promise.all([
      this.skuMappings.getChecklist(sessionId),
      this.readiness
        .getReadiness(session.accountId, session.magazordOrderId)
        .catch((error: unknown) => ({
          blockers: ['ORDER_READINESS_UNAVAILABLE'],
          message: error instanceof Error ? error.message : 'Readiness unavailable',
        })),
      this.orderReport
        .getPostExecutionReport(session.accountId, session.magazordOrderId)
        .catch((error: unknown) => ({
          blockers: ['ORDER_REPORT_UNAVAILABLE'],
          message: error instanceof Error ? error.message : 'Order report unavailable',
        })),
    ]);
    const timeline = [
      { key: 'created', at: session.createdAt },
      { key: 'previewed', at: session.lastPreviewAt },
      { key: 'prepared', at: session.preparedAt },
      { key: 'dryRun', at: session.dryRunAt },
      { key: 'promoted', at: session.promotedAt },
      { key: 'realExecuted', at: session.realExecutedAt },
      { key: 'manualVerified', at: session.manualVerifiedAt },
    ];
    const report = this.safety.sanitizeOutput({
      session: this.safety.sanitizeSession(session),
      timeline,
      skuMapping,
      readiness,
      orderReport,
      blockers: session.blockers ?? [],
      warnings: session.warnings ?? [],
      nextRecommendedAction:
        session.status === 'COMPLETED'
          ? 'Archive the report and keep real flags disabled unless the next prompt explicitly expands scope.'
          : 'Resolve blockers, keep execution paused, or abort the session.',
    });
    await this.sessions.updateSession(sessionId, {
      finalReport: toOptionalPrismaJson(report),
    });
    return report;
  }
}
