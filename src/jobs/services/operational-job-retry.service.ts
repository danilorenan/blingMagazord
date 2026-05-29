import { Injectable } from '@nestjs/common';
import {
  ConflictDomainError,
  NotFoundDomainError,
  ValidationDomainError,
} from '../../common/errors/domain-errors';
import { JobAttemptService } from '../../domain/sync/job-attempt.service';
import { OPERATIONAL_JOB_NAMES, OperationalJobName } from '../queues/operational-queue.constants';
import { OperationalJobQueueByName } from '../schemas/operational-job.schemas';
import { assertOperationalPayloadSafe } from '../utils/operational-job-security';
import {
  OperationalEnqueueResult,
  OperationalJobQueueService,
} from './operational-job-queue.service';

@Injectable()
export class OperationalJobRetryService {
  constructor(
    private readonly attempts: JobAttemptService,
    private readonly queues: OperationalJobQueueService,
  ) {}

  async retryJobAttempt(jobAttemptId: string): Promise<OperationalEnqueueResult> {
    const attempt = await this.attempts.findById(jobAttemptId);
    if (!attempt) {
      throw new NotFoundDomainError('Job attempt not found');
    }

    if (!['ERROR', 'DEAD'].includes(attempt.status)) {
      throw new ConflictDomainError('Only failed job attempts can be retried');
    }

    if (!attempt.payload) {
      throw new ValidationDomainError('Job attempt has no retryable payload');
    }

    const jobName = attempt.jobName as OperationalJobName;
    if (!Object.values(OPERATIONAL_JOB_NAMES).includes(jobName)) {
      throw new ValidationDomainError('Job attempt is not an operational job');
    }

    assertOperationalPayloadSafe(attempt.payload);
    return this.queues.enqueue(OperationalJobQueueByName[jobName], jobName, attempt.payload);
  }

  reprocessOrder(
    accountId: string,
    magazordOrderId: string,
    options: { force?: boolean; requestId?: string } = {},
  ): Promise<OperationalEnqueueResult> {
    return this.queues.enqueue(
      OperationalJobQueueByName[OPERATIONAL_JOB_NAMES.REPROCESS_ORDER],
      OPERATIONAL_JOB_NAMES.REPROCESS_ORDER,
      { accountId, magazordOrderId, force: options.force, requestId: options.requestId },
    );
  }

  reprocessInvoice(
    accountId: string,
    blingInvoiceId: string,
    options: { force?: boolean; requestId?: string } = {},
  ): Promise<OperationalEnqueueResult> {
    return this.queues.enqueue(
      OperationalJobQueueByName[OPERATIONAL_JOB_NAMES.REPROCESS_INVOICE],
      OPERATIONAL_JOB_NAMES.REPROCESS_INVOICE,
      { accountId, blingInvoiceId, force: options.force, requestId: options.requestId },
    );
  }

  reprocessFiscalEvent(
    accountId: string,
    cancellationEventId: string,
    options: { force?: boolean; requestId?: string } = {},
  ): Promise<OperationalEnqueueResult> {
    return this.queues.enqueue(
      OperationalJobQueueByName[OPERATIONAL_JOB_NAMES.REPROCESS_FISCAL_EVENT],
      OPERATIONAL_JOB_NAMES.REPROCESS_FISCAL_EVENT,
      { accountId, cancellationEventId, force: options.force, requestId: options.requestId },
    );
  }
}
