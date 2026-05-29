import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { DatabaseService } from '../../database/database.service';
import { toOptionalPrismaJson } from '../../database/prisma-json';

export interface BuildIdempotencyKeyInput {
  accountId: string;
  scope: string;
  entity: string;
  externalId: string;
}

export interface AcquireIdempotencyLockParams extends BuildIdempotencyKeyInput {
  expiresAt?: Date;
  metadata?: Record<string, unknown>;
}

export interface IdempotencyStateParams {
  accountId: string;
  scope: string;
  key: string;
  metadata?: Record<string, unknown>;
}

@Injectable()
export class IdempotencyService {
  constructor(private readonly database: DatabaseService) {}

  buildKey(input: BuildIdempotencyKeyInput): string {
    const normalized = [
      input.accountId.trim(),
      input.scope.trim().toUpperCase(),
      input.entity.trim().toUpperCase(),
      input.externalId.trim(),
    ].join('|');
    const digest = createHash('sha256').update(normalized).digest('hex');

    return `${input.scope.trim().toUpperCase()}:${input.accountId.trim()}:${digest}`;
  }

  async acquireLock(params: AcquireIdempotencyLockParams): Promise<unknown> {
    const key = this.buildKey(params);
    const now = new Date();

    return this.database.idempotencyKey.upsert({
      where: {
        accountId_scope_key: {
          accountId: params.accountId,
          scope: params.scope,
          key,
        },
      },
      create: {
        accountId: params.accountId,
        key,
        scope: params.scope,
        entity: params.entity,
        entityId: params.externalId,
        status: 'LOCKED',
        lockedAt: now,
        expiresAt: params.expiresAt,
        metadata: toOptionalPrismaJson(params.metadata),
      },
      update: {
        status: 'LOCKED',
        lockedAt: now,
        expiresAt: params.expiresAt,
        metadata: toOptionalPrismaJson(params.metadata),
      },
    });
  }

  async markCompleted(params: IdempotencyStateParams): Promise<unknown> {
    return this.database.idempotencyKey.update({
      where: {
        accountId_scope_key: {
          accountId: params.accountId,
          scope: params.scope,
          key: params.key,
        },
      },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
        metadata: toOptionalPrismaJson(params.metadata),
      },
    });
  }

  async markFailed(params: IdempotencyStateParams): Promise<unknown> {
    return this.database.idempotencyKey.update({
      where: {
        accountId_scope_key: {
          accountId: params.accountId,
          scope: params.scope,
          key: params.key,
        },
      },
      data: {
        status: 'FAILED',
        metadata: toOptionalPrismaJson(params.metadata),
      },
    });
  }
}
