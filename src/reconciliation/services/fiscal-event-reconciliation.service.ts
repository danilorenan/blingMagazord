import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { AppConfigService } from '../../config/app-config.service';
import { ReconciliationFinding } from '../reconciliation.types';
import { ReconciliationSafetyService } from './reconciliation-safety.service';

@Injectable()
export class FiscalEventReconciliationService {
  constructor(
    private readonly db: DatabaseService,
    private readonly config: AppConfigService,
    private readonly safety: ReconciliationSafetyService,
  ) {}

  async findFindings(accountId?: string): Promise<ReconciliationFinding[]> {
    const [events, deadJobs] = await Promise.all([
      this.db.cancellationEvent.findMany({
        where: {
          accountId,
          OR: [
            { syncStatus: { not: 'SYNCED' } },
            { eventType: 'UNKNOWN' },
            { accessKey: null },
            { lastError: { not: null } },
          ],
        },
        take: this.config.reconciliationMaxFindingsPerEntity,
      }),
      this.db.jobAttempt.findMany({
        where: { accountId, entity: 'FISCAL_EVENT', status: 'DEAD' },
        orderBy: { updatedAt: 'desc' },
        take: this.config.reconciliationMaxFindingsPerEntity,
      }),
    ]);

    const findings: ReconciliationFinding[] = [];

    for (const event of events) {
      if (event.eventType === 'UNKNOWN') {
        findings.push(
          this.safety.buildFinding({
            accountId: event.accountId,
            entityType: 'FISCAL_EVENT',
            entityId: event.id,
            code: 'FISCAL_EVENT_UNKNOWN_TYPE',
            severity: 'ERROR',
            title: 'Fiscal event type is unknown',
            message: 'Unknown fiscal events are blocked from Magazord sync.',
            suggestedActions: [
              this.safety.suggestedAction({
                actionType: 'MANUAL_MAPPING_REQUIRED',
                label: 'Review fiscal event status manually',
                reason: 'The event type cannot be inferred safely.',
                riskLevel: 'MEDIUM',
              }),
            ],
          }),
        );
        continue;
      }

      if (!event.accessKey) {
        findings.push(
          this.safety.buildFinding({
            accountId: event.accountId,
            entityType: 'FISCAL_EVENT',
            entityId: event.id,
            code: 'FISCAL_EVENT_ACCESS_KEY_MISSING',
            severity: 'ERROR',
            title: 'Fiscal event access key is missing',
            message: 'Fiscal event needs an access key or invoice link before sync is safe.',
            suggestedActions: [
              this.safety.suggestedAction({
                actionType: 'NO_SAFE_AUTOMATIC_ACTION',
                label: 'Review fiscal event source data',
                reason: 'Reconciliation cannot invent a fiscal access key.',
                riskLevel: 'HIGH',
              }),
            ],
          }),
        );
      }

      if (event.syncStatus !== 'SYNCED' && event.accessKey) {
        findings.push(
          this.safety.buildFinding({
            accountId: event.accountId,
            entityType: 'FISCAL_EVENT',
            entityId: event.id,
            code: 'FISCAL_EVENT_READY_NOT_SYNCED',
            severity: 'WARNING',
            title: 'Fiscal event is not synced',
            message: event.lastError ?? 'Fiscal event is prepared but not synced to Magazord.',
            suggestedActions: [
              this.safety.suggestedAction({
                actionType: 'ENQUEUE_FISCAL_EVENT_SYNC_TO_MAGAZORD',
                label: 'Enqueue fiscal event sync',
                reason: 'Fiscal event can be sent through the fiscal-events queue.',
                jobPayloadPreview: {
                  accountId: event.accountId,
                  cancellationEventId: event.id,
                  force: false,
                },
              }),
            ],
            safeMetadata: { eventType: event.eventType, syncStatus: event.syncStatus },
          }),
        );
      }

      if (event.lastError) {
        findings.push(
          this.safety.buildFinding({
            accountId: event.accountId,
            entityType: 'FISCAL_EVENT',
            entityId: event.id,
            code: 'FISCAL_EVENT_SYNC_FAILED',
            severity: 'ERROR',
            title: 'Fiscal event sync failed',
            message: event.lastError,
            suggestedActions: [
              this.safety.suggestedAction({
                actionType: 'ENQUEUE_FISCAL_EVENT_SYNC_TO_MAGAZORD',
                label: 'Retry fiscal event sync through queue',
                reason: 'Fiscal event sync failed and can be retried through jobs.',
                jobPayloadPreview: {
                  accountId: event.accountId,
                  cancellationEventId: event.id,
                  force: false,
                },
              }),
            ],
          }),
        );
      }
    }

    for (const job of deadJobs) {
      findings.push(
        this.safety.buildFinding({
          accountId: job.accountId ?? undefined,
          entityType: 'JOB',
          entityId: job.id,
          code: 'FISCAL_EVENT_SYNC_DEAD_JOB',
          severity: 'ERROR',
          title: 'Fiscal event job is dead',
          message: job.lastError ?? 'Fiscal event job attempt reached DEAD status.',
          suggestedActions: [
            this.safety.suggestedAction({
              actionType: 'RETRY_JOB_ATTEMPT',
              label: 'Retry failed job attempt',
              reason: 'The stored job payload can be re-enqueued safely after validation.',
              jobPayloadPreview: { jobAttemptId: job.id },
            }),
          ],
          relatedEntities: job.entityId
            ? [{ entityType: 'FISCAL_EVENT', entityId: job.entityId }]
            : [],
          safeMetadata: { jobName: job.jobName, queueName: job.queueName },
        }),
      );
    }

    return findings;
  }
}
