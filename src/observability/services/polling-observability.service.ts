import { Injectable } from '@nestjs/common';
import { PollingRunStatus } from '@prisma/client';
import { AppConfigService } from '../../config/app-config.service';
import { DatabaseService } from '../../database/database.service';
import {
  ObservabilityPollingCursorStatus,
  ObservabilityPollingRunSummary,
  ObservabilityPollingStatus,
} from '../observability.types';
import { safeDate, safeMessage } from './observability-safety';

@Injectable()
export class PollingObservabilityService {
  constructor(
    private readonly database: DatabaseService,
    private readonly config: AppConfigService,
  ) {}

  async getPollingStatus(accountId?: string): Promise<ObservabilityPollingStatus> {
    const where = accountId ? { accountId } : {};
    const [cursors, runs, errorRuns, partialRuns] = await Promise.all([
      this.database.pollingCursor.findMany({
        where,
        orderBy: [{ source: 'asc' }, { resource: 'asc' }],
      }),
      this.database.pollingRun.findMany({
        where,
        orderBy: { startedAt: 'desc' },
        take: this.config.observabilityMaxRecentRuns,
      }),
      this.database.pollingRun.count({ where: { ...where, status: PollingRunStatus.ERROR } }),
      this.database.pollingRun.count({ where: { ...where, status: PollingRunStatus.PARTIAL } }),
    ]);

    const cursorStatuses = cursors.map((cursor): ObservabilityPollingCursorStatus => {
      const reference = cursor.lastSuccessfulRunAt ?? cursor.lastAttemptedRunAt;
      const stale =
        Boolean(reference) &&
        Date.now() - Number(reference) > this.config.observabilityStalePollingMinutes * 60_000;

      return {
        id: cursor.id,
        accountId: cursor.accountId,
        source: cursor.source,
        resource: cursor.resource,
        status: cursor.status,
        lastSuccessfulRunAt: safeDate(cursor.lastSuccessfulRunAt),
        lastAttemptedRunAt: safeDate(cursor.lastAttemptedRunAt),
        lastFetchedUpdatedAt: safeDate(cursor.lastFetchedUpdatedAt),
        lastFetchedExternalId: cursor.lastFetchedExternalId,
        stale,
        lastError: cursor.lastError ? safeMessage(cursor.lastError) : null,
      };
    });

    const recentRuns = runs.map(
      (run): ObservabilityPollingRunSummary => ({
        id: run.id,
        accountId: run.accountId,
        source: run.source,
        resource: run.resource,
        status: run.status,
        mode: run.mode,
        startedAt: run.startedAt.toISOString(),
        finishedAt: safeDate(run.finishedAt),
        fetchedCount: run.fetchedCount,
        enqueuedCount: run.enqueuedCount,
        skippedCount: run.skippedCount,
        failedCount: run.failedCount,
        pageCount: run.pageCount,
        error: run.error ? safeMessage(run.error) : null,
      }),
    );

    const runCount = recentRuns.length || 1;
    const warnings = cursorStatuses.some((cursor) => cursor.stale) ? ['POLLING_STALE'] : [];

    return {
      cursors: cursorStatuses,
      recentRuns,
      errorRuns,
      partialRuns,
      averageFetchedPerRun: Math.round(
        recentRuns.reduce((total, run) => total + run.fetchedCount, 0) / runCount,
      ),
      averageEnqueuedPerRun: Math.round(
        recentRuns.reduce((total, run) => total + run.enqueuedCount, 0) / runCount,
      ),
      staleCursors: cursorStatuses.filter((cursor) => cursor.stale).length,
      warnings,
    };
  }
}
