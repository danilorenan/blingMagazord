import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { AppConfigService } from '../../config/app-config.service';
import { ReconciliationFinding } from '../reconciliation.types';
import { ReconciliationSafetyService } from './reconciliation-safety.service';

@Injectable()
export class PollingReconciliationService {
  constructor(
    private readonly db: DatabaseService,
    private readonly config: AppConfigService,
    private readonly safety: ReconciliationSafetyService,
  ) {}

  async findFindings(accountId?: string): Promise<ReconciliationFinding[]> {
    const staleBefore = new Date(
      Date.now() - this.config.observabilityStalePollingMinutes * 60_000,
    );
    const [cursors, runs] = await Promise.all([
      this.db.pollingCursor.findMany({
        where: {
          accountId,
          OR: [
            { status: 'ERROR' },
            { lastSuccessfulRunAt: { lt: staleBefore } },
            { lastSuccessfulRunAt: null, updatedAt: { lt: staleBefore } },
          ],
        },
        take: this.config.reconciliationMaxFindingsPerEntity,
      }),
      this.db.pollingRun.findMany({
        where: { accountId, status: { in: ['ERROR', 'PARTIAL'] } },
        orderBy: { startedAt: 'desc' },
        take: this.config.reconciliationMaxFindingsPerEntity,
      }),
    ]);

    const findings: ReconciliationFinding[] = [];

    for (const cursor of cursors) {
      const isError = cursor.status === 'ERROR';
      findings.push(
        this.safety.buildFinding({
          accountId: cursor.accountId,
          entityType: 'POLLING',
          entityId: cursor.id,
          code: isError ? 'POLLING_CURSOR_ERROR' : 'POLLING_STALE',
          severity: isError ? 'ERROR' : 'WARNING',
          title: isError ? 'Polling cursor is in error' : 'Polling cursor is stale',
          message:
            cursor.lastError ??
            'Polling cursor has not completed successfully inside the freshness window.',
          suggestedActions: [
            this.safety.suggestedAction({
              actionType: 'CHECK_CONFIGURATION',
              label: 'Check polling configuration and run dry-run',
              reason: 'Polling repair may require operator decision before cursor changes.',
              riskLevel: 'MEDIUM',
            }),
            this.safety.suggestedAction({
              actionType: 'RESET_POLLING_CURSOR',
              label: 'Preview cursor reset',
              reason: 'Cursor reset is high risk and is preview-only in this reconciliation stage.',
              riskLevel: 'HIGH',
            }),
          ],
          safeMetadata: {
            source: cursor.source,
            resource: cursor.resource,
            status: cursor.status,
            lastSuccessfulRunAt: cursor.lastSuccessfulRunAt?.toISOString() ?? null,
          },
        }),
      );
    }

    for (const run of runs) {
      findings.push(
        this.safety.buildFinding({
          accountId: run.accountId,
          entityType: 'POLLING',
          entityId: run.id,
          code: run.status === 'ERROR' ? 'POLLING_RUN_FAILED' : 'POLLING_PARTIAL',
          severity: run.status === 'ERROR' ? 'ERROR' : 'WARNING',
          title: run.status === 'ERROR' ? 'Polling run failed' : 'Polling run was partial',
          message: run.error ?? `Polling run ended with ${run.status}.`,
          suggestedActions: [
            this.safety.suggestedAction({
              actionType: 'CHECK_CONFIGURATION',
              label: 'Inspect polling run and retry manually if safe',
              reason: 'Reconciliation does not perform polling directly.',
              riskLevel: 'MEDIUM',
            }),
          ],
          safeMetadata: {
            source: run.source,
            resource: run.resource,
            fetchedCount: run.fetchedCount,
            enqueuedCount: run.enqueuedCount,
            failedCount: run.failedCount,
          },
        }),
      );
    }

    if (
      this.config.magazordOrderPollingScheduleEnabled &&
      !this.config.magazordOrderPollingEnabled
    ) {
      findings.push(
        this.configConflict(
          'MAGAZORD',
          'ORDERS',
          'Scheduler is enabled while polling is disabled.',
        ),
      );
    }

    if (this.config.blingInvoicePollingScheduleEnabled && !this.config.blingInvoicePollingEnabled) {
      findings.push(
        this.configConflict('BLING', 'INVOICES', 'Scheduler is enabled while polling is disabled.'),
      );
    }

    return findings.filter((finding) => !accountId || finding.accountId === accountId);
  }

  private configConflict(source: string, resource: string, message: string): ReconciliationFinding {
    return this.safety.buildFinding({
      entityType: 'CONFIG',
      entityId: `${source}_${resource}_POLLING`,
      code: 'POLLING_CONFIG_CONFLICT',
      severity: 'WARNING',
      title: 'Polling configuration conflict',
      message,
      suggestedActions: [
        this.safety.suggestedAction({
          actionType: 'CHECK_CONFIGURATION',
          label: 'Review polling environment flags',
          reason: 'Configuration must be corrected explicitly by the operator.',
          riskLevel: 'MEDIUM',
        }),
      ],
      safeMetadata: { source, resource },
    });
  }
}
