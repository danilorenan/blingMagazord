import { Injectable } from '@nestjs/common';
import { JobAttemptStatus, PollingRunStatus, SyncLogStatus } from '@prisma/client';
import { AppConfigService } from '../../config/app-config.service';
import { DatabaseService } from '../../database/database.service';
import {
  ObservabilityErrorFilters,
  ObservabilityErrorItem,
  ObservabilityErrorSummary,
} from '../observability.types';
import { safeDate, safeMessage } from './observability-safety';

@Injectable()
export class ErrorObservabilityService {
  constructor(
    private readonly database: DatabaseService,
    private readonly config: AppConfigService,
  ) {}

  async listRecentErrors(
    filters: ObservabilityErrorFilters = {},
  ): Promise<ObservabilityErrorItem[]> {
    const limit = Math.min(filters.limit ?? this.config.observabilityMaxRecentErrors, 200);
    const offset = filters.offset ?? 0;
    const accountWhere = filters.accountId ? { accountId: filters.accountId } : {};
    const sinceWhere = filters.since ? { createdAt: { gte: filters.since } } : {};

    const [syncLogs, jobAttempts, pollingRuns, orderMappings, invoiceMappings, cancellationEvents] =
      await Promise.all([
        this.database.syncLog.findMany({
          where: { ...accountWhere, status: SyncLogStatus.ERROR, ...sinceWhere },
          orderBy: { createdAt: 'desc' },
          take: limit,
        }),
        this.database.jobAttempt.findMany({
          where: {
            ...accountWhere,
            status: { in: [JobAttemptStatus.ERROR, JobAttemptStatus.DEAD] },
            ...sinceWhere,
          },
          orderBy: { updatedAt: 'desc' },
          take: limit,
        }),
        this.database.pollingRun.findMany({
          where: {
            ...accountWhere,
            status: { in: [PollingRunStatus.ERROR, PollingRunStatus.PARTIAL] },
            ...(filters.since ? { startedAt: { gte: filters.since } } : {}),
          },
          orderBy: { startedAt: 'desc' },
          take: limit,
        }),
        this.database.orderMapping.findMany({
          where: { ...accountWhere, lastError: { not: null } },
          orderBy: { updatedAt: 'desc' },
          take: limit,
        }),
        this.database.invoiceMapping.findMany({
          where: { ...accountWhere, lastError: { not: null } },
          orderBy: { updatedAt: 'desc' },
          take: limit,
        }),
        this.database.cancellationEvent.findMany({
          where: { ...accountWhere, lastError: { not: null } },
          orderBy: { updatedAt: 'desc' },
          take: limit,
        }),
      ]);

    const items: ObservabilityErrorItem[] = [
      ...syncLogs.map((log) => ({
        id: log.id,
        source: 'SyncLog',
        entityType: log.entity,
        entityId: log.entityId,
        status: log.status,
        message: safeMessage(log.message),
        code: log.errorCode,
        retryable: log.retryable,
        occurredAt: log.createdAt.toISOString(),
        requestId: log.requestId,
        nextRecommendedAction: log.retryable
          ? 'Retry the operation after dependency recovery.'
          : 'Review data blockers.',
      })),
      ...jobAttempts.map((attempt) => ({
        id: attempt.id,
        source: 'JobAttempt',
        entityType: attempt.entity,
        entityId: attempt.entityId,
        status: attempt.status,
        message: attempt.lastError ? safeMessage(attempt.lastError) : 'Job attempt failed',
        code: attempt.jobName,
        retryable: attempt.status !== JobAttemptStatus.DEAD,
        occurredAt: attempt.updatedAt.toISOString(),
        requestId: null,
        nextRecommendedAction:
          attempt.status === JobAttemptStatus.DEAD
            ? 'Inspect data error before retry.'
            : 'Retry the failed job attempt.',
      })),
      ...pollingRuns.map((run) => ({
        id: run.id,
        source: 'PollingRun',
        entityType: `${run.source}:${run.resource}`,
        entityId: run.id,
        status: run.status,
        message: run.error ? safeMessage(run.error) : 'Polling run did not complete cleanly',
        code: run.mode,
        retryable: run.status === PollingRunStatus.ERROR,
        occurredAt: run.startedAt.toISOString(),
        requestId: null,
        nextRecommendedAction: 'Run a controlled dry-run and inspect cursor status.',
      })),
      ...orderMappings.map((mapping) =>
        this.mappingError(
          'OrderMapping',
          mapping.id,
          mapping.magazordOrderId,
          mapping.syncStatus,
          mapping.lastError,
          mapping.updatedAt,
        ),
      ),
      ...invoiceMappings.map((mapping) =>
        this.mappingError(
          'InvoiceMapping',
          mapping.id,
          mapping.blingInvoiceId,
          mapping.status,
          mapping.lastError,
          mapping.updatedAt,
        ),
      ),
      ...cancellationEvents.map((event) =>
        this.mappingError(
          'CancellationEvent',
          event.id,
          event.blingInvoiceId,
          event.syncStatus,
          event.lastError,
          event.updatedAt,
        ),
      ),
    ];

    return items
      .filter((item) => !filters.entityType || item.entityType === filters.entityType)
      .filter((item) => !filters.source || item.source === filters.source)
      .sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime())
      .slice(offset, offset + limit);
  }

  async getErrorSummary(accountId?: string): Promise<ObservabilityErrorSummary> {
    const since = new Date(Date.now() - this.config.observabilityErrorRateWindowMinutes * 60_000);
    const items = await this.listRecentErrors({
      accountId,
      since,
      limit: this.config.observabilityMaxRecentErrors,
    });
    const highestSeverity =
      items.length > 0
        ? items.some((item) => item.status === 'DEAD')
          ? 'ERROR'
          : 'WARNING'
        : null;
    return {
      count: items.length,
      highestSeverity,
      items,
    };
  }

  async getDeadJobs(accountId?: string): Promise<ObservabilityErrorItem[]> {
    const where = accountId ? { accountId } : {};
    const jobs = await this.database.jobAttempt.findMany({
      where: { ...where, status: JobAttemptStatus.DEAD },
      orderBy: { updatedAt: 'desc' },
      take: this.config.observabilityMaxRecentJobs,
    });

    return jobs.map((attempt) => ({
      id: attempt.id,
      source: 'JobAttempt',
      entityType: attempt.entity,
      entityId: attempt.entityId,
      status: attempt.status,
      message: attempt.lastError ? safeMessage(attempt.lastError) : 'Dead job',
      code: attempt.jobName,
      retryable: false,
      occurredAt: attempt.updatedAt.toISOString(),
      requestId: null,
      nextRecommendedAction:
        'Inspect the safe error and retry manually only after fixing the data blocker.',
    }));
  }

  private mappingError(
    source: string,
    id: string,
    entityId: string | null,
    status: string,
    lastError: string | null,
    updatedAt: Date,
  ): ObservabilityErrorItem {
    return {
      id,
      source,
      entityType: source,
      entityId,
      status,
      message: lastError ? safeMessage(lastError) : `${source} has an error marker`,
      code: null,
      retryable: false,
      occurredAt: safeDate(updatedAt) ?? new Date().toISOString(),
      requestId: null,
      nextRecommendedAction: 'Review the entity readiness endpoint and fix data blockers.',
    };
  }
}
