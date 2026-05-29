import { Injectable } from '@nestjs/common';
import { PollingResource, PollingSource, Prisma } from '@prisma/client';
import { DatabaseService } from '../../database/database.service';
import { toOptionalPrismaJson } from '../../database/prisma-json';
import { maskSensitiveData } from '../../common/utils/mask-sensitive-data';
import { PollingCursorResetInput } from './polling.types';

@Injectable()
export class PollingCursorService {
  constructor(private readonly database: DatabaseService) {}

  async getOrCreateCursor(accountId: string, source: PollingSource, resource: PollingResource) {
    try {
      return await this.database.pollingCursor.upsert({
        where: { accountId_source_resource: { accountId, source, resource } },
        create: { accountId, source, resource },
        update: {},
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const existing = await this.database.pollingCursor.findUnique({
          where: { accountId_source_resource: { accountId, source, resource } },
        });
        if (existing) return existing;
      }
      throw error;
    }
  }

  markRunning(cursorId: string) {
    return this.database.pollingCursor.update({
      where: { id: cursorId },
      data: { status: 'RUNNING', lastAttemptedRunAt: new Date(), lastError: null },
    });
  }

  markSuccess(
    cursorId: string,
    updates: {
      cursorValue?: string | null;
      lastFetchedUpdatedAt?: Date | null;
      lastFetchedExternalId?: string | null;
      metadata?: unknown;
    },
  ) {
    return this.database.pollingCursor.update({
      where: { id: cursorId },
      data: {
        status: 'IDLE',
        lastSuccessfulRunAt: new Date(),
        lastError: null,
        cursorValue: updates.cursorValue,
        lastFetchedUpdatedAt: updates.lastFetchedUpdatedAt,
        lastFetchedExternalId: updates.lastFetchedExternalId,
        metadata: toOptionalPrismaJson(maskSensitiveData(updates.metadata)),
      },
    });
  }

  markError(cursorId: string, error: unknown) {
    return this.database.pollingCursor.update({
      where: { id: cursorId },
      data: { status: 'ERROR', lastError: this.safeError(error) },
    });
  }

  async resetCursor(
    accountId: string,
    source: PollingSource,
    resource: PollingResource,
    input: PollingCursorResetInput,
  ) {
    const cursor = await this.getOrCreateCursor(accountId, source, resource);
    return this.database.pollingCursor.update({
      where: { id: cursor.id },
      data: {
        status: 'IDLE',
        lastError: null,
        cursorValue: input.cursorValue,
        lastFetchedUpdatedAt: input.lastFetchedUpdatedAt,
        lastFetchedExternalId: input.lastFetchedExternalId,
        metadata: toOptionalPrismaJson(maskSensitiveData({ resetReason: input.reason })),
      },
    });
  }

  async getCursorStatus(accountId: string, source: PollingSource, resource: PollingResource) {
    return this.getOrCreateCursor(accountId, source, resource);
  }

  private safeError(error: unknown): string {
    const message = error instanceof Error ? error.message : 'Polling cursor error';
    return message.slice(0, 1000);
  }
}
