import { Injectable } from '@nestjs/common';
import { PollingResource, PollingRunMode, PollingSource } from '@prisma/client';
import { DatabaseService } from '../../database/database.service';
import { toOptionalPrismaJson } from '../../database/prisma-json';
import { maskSensitiveData } from '../../common/utils/mask-sensitive-data';
import { PollingRunNotFoundError } from './polling.errors';

export interface PollingRunCounters {
  cursorAfter?: string | null;
  fetchedCount: number;
  enqueuedCount: number;
  skippedCount: number;
  failedCount: number;
  pageCount: number;
  metadata?: unknown;
}

@Injectable()
export class PollingRunService {
  constructor(private readonly database: DatabaseService) {}

  createRun(params: {
    accountId: string;
    source: PollingSource;
    resource: PollingResource;
    mode: PollingRunMode;
    windowStart?: Date;
    windowEnd?: Date;
    cursorBefore?: string | null;
    limit?: number;
    metadata?: unknown;
  }) {
    return this.database.pollingRun.create({
      data: {
        accountId: params.accountId,
        source: params.source,
        resource: params.resource,
        mode: params.mode,
        windowStart: params.windowStart,
        windowEnd: params.windowEnd,
        cursorBefore: params.cursorBefore,
        limit: params.limit,
        metadata: toOptionalPrismaJson(maskSensitiveData(params.metadata)),
      },
    });
  }

  markSuccess(id: string, result: PollingRunCounters) {
    return this.finish(id, 'SUCCESS', result);
  }

  markPartial(id: string, result: PollingRunCounters) {
    return this.finish(id, 'PARTIAL', result);
  }

  markError(id: string, error: unknown, result?: Partial<PollingRunCounters>) {
    return this.database.pollingRun.update({
      where: { id },
      data: {
        status: 'ERROR',
        finishedAt: new Date(),
        error: this.safeError(error),
        fetchedCount: result?.fetchedCount,
        enqueuedCount: result?.enqueuedCount,
        skippedCount: result?.skippedCount,
        failedCount: result?.failedCount,
        pageCount: result?.pageCount,
      },
    });
  }

  listRuns(filters: {
    accountId: string;
    source?: PollingSource;
    resource?: PollingResource;
    limit?: number;
    offset?: number;
  }) {
    return this.database.pollingRun.findMany({
      where: {
        accountId: filters.accountId,
        source: filters.source ?? 'MAGAZORD',
        resource: filters.resource ?? 'ORDERS',
      },
      orderBy: { startedAt: 'desc' },
      take: filters.limit ?? 50,
      skip: filters.offset ?? 0,
    });
  }

  async getRun(accountId: string, id: string) {
    const run = await this.database.pollingRun.findFirst({ where: { id, accountId } });
    if (!run) throw new PollingRunNotFoundError();
    return run;
  }

  private finish(id: string, status: 'SUCCESS' | 'PARTIAL', result: PollingRunCounters) {
    return this.database.pollingRun.update({
      where: { id },
      data: {
        status,
        finishedAt: new Date(),
        cursorAfter: result.cursorAfter,
        fetchedCount: result.fetchedCount,
        enqueuedCount: result.enqueuedCount,
        skippedCount: result.skippedCount,
        failedCount: result.failedCount,
        pageCount: result.pageCount,
        metadata: toOptionalPrismaJson(maskSensitiveData(result.metadata)),
      },
    });
  }

  private safeError(error: unknown): string {
    const message = error instanceof Error ? error.message : 'Polling run error';
    return message.slice(0, 1000);
  }
}
