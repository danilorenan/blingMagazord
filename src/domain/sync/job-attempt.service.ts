import { Injectable } from '@nestjs/common';
import { JobAttempt } from '@prisma/client';
import { DatabaseService } from '../../database/database.service';
import { toOptionalPrismaJson } from '../../database/prisma-json';
import { maskSensitiveData } from '../../common/utils/mask-sensitive-data';

export type JobAttemptStatus = 'PENDING' | 'RUNNING' | 'SUCCESS' | 'ERROR' | 'RETRYING' | 'DEAD';

export interface CreateJobAttemptParams {
  accountId?: string;
  jobName: string;
  queueName: string;
  entity: string;
  entityId?: string;
  attemptNumber: number;
  maxAttempts: number;
  payload?: unknown;
}

export interface ListJobAttemptsFilters {
  accountId?: string;
  queueName?: string;
  jobName?: string;
  status?: JobAttemptStatus;
  entity?: string;
  entityId?: string;
  limit?: number;
  offset?: number;
}

@Injectable()
export class JobAttemptService {
  constructor(private readonly database: DatabaseService) {}

  createPending(params: CreateJobAttemptParams): Promise<JobAttempt> {
    return this.createAttempt(params);
  }

  createAttempt(params: CreateJobAttemptParams): Promise<JobAttempt> {
    return this.database.jobAttempt.create({
      data: {
        accountId: params.accountId,
        jobName: params.jobName,
        queueName: params.queueName,
        entity: params.entity,
        entityId: params.entityId,
        status: 'PENDING',
        attemptNumber: params.attemptNumber,
        maxAttempts: params.maxAttempts,
        payload: toOptionalPrismaJson(maskSensitiveData(params.payload)),
      },
    });
  }

  markStatus(
    id: string,
    status: Exclude<JobAttemptStatus, 'PENDING'>,
    lastError?: string,
  ): Promise<JobAttempt> {
    return this.database.jobAttempt.update({
      where: { id },
      data: { status, lastError: lastError ? safeError(lastError) : lastError },
    });
  }

  markRunning(id: string): Promise<JobAttempt> {
    return this.markStatus(id, 'RUNNING');
  }

  markSuccess(id: string): Promise<JobAttempt> {
    return this.database.jobAttempt.update({
      where: { id },
      data: {
        status: 'SUCCESS',
        lastError: null,
      },
    });
  }

  markError(id: string, error: unknown, retryable = false): Promise<JobAttempt> {
    return this.markStatus(id, retryable ? 'ERROR' : 'DEAD', errorToSafeString(error));
  }

  markRetrying(id: string, nextRetryAt: Date): Promise<JobAttempt> {
    return this.database.jobAttempt.update({
      where: { id },
      data: { status: 'RETRYING', nextRetryAt },
    });
  }

  markDead(id: string, error: unknown): Promise<JobAttempt> {
    return this.markStatus(id, 'DEAD', errorToSafeString(error));
  }

  findById(id: string): Promise<JobAttempt | null> {
    return this.database.jobAttempt.findUnique({ where: { id } });
  }

  listAttempts(filters: ListJobAttemptsFilters): Promise<JobAttempt[]> {
    return this.database.jobAttempt.findMany({
      where: {
        accountId: filters.accountId,
        queueName: filters.queueName,
        jobName: filters.jobName,
        status: filters.status,
        entity: filters.entity,
        entityId: filters.entityId,
      },
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(filters.limit ?? 50, 1), 200),
      skip: Math.max(filters.offset ?? 0, 0),
    });
  }

  findByEntity(accountId: string, entity: string, entityId: string): Promise<JobAttempt[]> {
    return this.listAttempts({ accountId, entity, entityId, limit: 100 });
  }

  async getStats(
    filters: Omit<ListJobAttemptsFilters, 'limit' | 'offset'>,
  ): Promise<{ status: JobAttemptStatus; count: number }[]> {
    const groups = await this.database.jobAttempt.groupBy({
      by: ['status'],
      where: {
        accountId: filters.accountId,
        queueName: filters.queueName,
        jobName: filters.jobName,
        entity: filters.entity,
        entityId: filters.entityId,
      },
      _count: { _all: true },
    });

    return groups.map((group) => ({
      status: group.status,
      count: group._count._all,
    }));
  }
}

function errorToSafeString(error: unknown): string {
  if (error instanceof Error) {
    return safeError(error.message);
  }
  return safeError(String(error));
}

function safeError(value: string): string {
  return maskSensitiveData(value).slice(0, 500);
}
