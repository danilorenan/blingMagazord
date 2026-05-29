import { Injectable } from '@nestjs/common';
import {
  ConflictDomainError,
  NotFoundDomainError,
  ValidationDomainError,
} from '../../common/errors/domain-errors';
import { JobAttemptService } from '../../domain/sync/job-attempt.service';
import { CatalogJobName, CATALOG_JOB_NAMES } from '../queues/catalog-queue.constants';
import { CatalogJobQueueByName } from '../schemas/catalog-job.schemas';
import { assertNoSensitiveJobPayload } from '../utils/catalog-job-security';
import { CatalogEnqueueResult, CatalogJobQueueService } from './catalog-job-queue.service';

@Injectable()
export class CatalogJobRetryService {
  constructor(
    private readonly attempts: JobAttemptService,
    private readonly queues: CatalogJobQueueService,
  ) {}

  async retryJobAttempt(jobAttemptId: string): Promise<CatalogEnqueueResult> {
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

    const jobName = attempt.jobName as CatalogJobName;
    if (!Object.values(CATALOG_JOB_NAMES).includes(jobName)) {
      throw new ValidationDomainError('Job attempt is not a catalog job');
    }

    assertNoSensitiveJobPayload(attempt.payload);
    return this.queues.enqueue(CatalogJobQueueByName[jobName], jobName, attempt.payload);
  }
}
