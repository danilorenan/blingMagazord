import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { AppConfigService } from '../../config/app-config.service';
import { ReconciliationFinding } from '../reconciliation.types';
import { ReconciliationSafetyService } from './reconciliation-safety.service';

@Injectable()
export class JobReconciliationService {
  constructor(
    private readonly db: DatabaseService,
    private readonly config: AppConfigService,
    private readonly safety: ReconciliationSafetyService,
  ) {}

  async findFindings(accountId?: string): Promise<ReconciliationFinding[]> {
    const staleBefore = new Date(Date.now() - this.config.observabilityStaleJobMinutes * 60_000);
    const attempts = await this.db.jobAttempt.findMany({
      where: {
        accountId,
        OR: [
          { status: 'DEAD' },
          { status: 'ERROR' },
          { status: 'RUNNING', updatedAt: { lt: staleBefore } },
        ],
      },
      orderBy: { updatedAt: 'desc' },
      take: this.config.reconciliationMaxFindingsPerEntity,
    });

    return attempts.map((attempt) => {
      const isRunningTooLong = attempt.status === 'RUNNING';
      const code = isRunningTooLong
        ? 'JOB_RUNNING_TOO_LONG'
        : attempt.status === 'DEAD'
          ? 'JOB_DEAD'
          : 'JOB_RETRYABLE_ERROR_STUCK';

      return this.safety.buildFinding({
        accountId: attempt.accountId ?? undefined,
        entityType: 'JOB',
        entityId: attempt.id,
        code,
        severity: attempt.status === 'DEAD' ? 'ERROR' : 'WARNING',
        title: isRunningTooLong ? 'Job is running too long' : 'Job attempt needs attention',
        message: attempt.lastError ?? `Job attempt is ${attempt.status}.`,
        suggestedActions:
          attempt.status === 'RUNNING'
            ? [
                this.safety.suggestedAction({
                  actionType: 'NO_SAFE_AUTOMATIC_ACTION',
                  label: 'Inspect running job before retry',
                  reason: 'Running jobs should not be blindly duplicated.',
                  riskLevel: 'MEDIUM',
                }),
              ]
            : [
                this.safety.suggestedAction({
                  actionType: 'RETRY_JOB_ATTEMPT',
                  label: 'Retry job attempt',
                  reason:
                    'Failed job attempt can be retried through the operational retry service.',
                  jobPayloadPreview: { jobAttemptId: attempt.id },
                }),
              ],
        relatedEntities: attempt.entityId
          ? [{ entityType: this.normalizeEntity(attempt.entity), entityId: attempt.entityId }]
          : [],
        safeMetadata: {
          queueName: attempt.queueName,
          jobName: attempt.jobName,
          status: attempt.status,
          attemptNumber: attempt.attemptNumber,
          maxAttempts: attempt.maxAttempts,
        },
      });
    });
  }

  private normalizeEntity(entity: string): 'ORDER' | 'INVOICE' | 'FISCAL_EVENT' | 'JOB' {
    if (entity === 'ORDER' || entity === 'INVOICE' || entity === 'FISCAL_EVENT') {
      return entity;
    }
    return 'JOB';
  }
}
