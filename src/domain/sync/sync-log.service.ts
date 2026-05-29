import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { toOptionalPrismaJson } from '../../database/prisma-json';
import { maskSensitiveData } from '../../common/utils/mask-sensitive-data';

export type SyncDirectionValue = 'BLING_TO_MAGAZORD' | 'MAGAZORD_TO_BLING' | 'INTERNAL';
export type SyncLogStatusValue = 'SUCCESS' | 'ERROR' | 'WARNING' | 'INFO' | 'RETRYING' | 'SKIPPED';

export interface SyncLogParams {
  accountId?: string;
  entity: string;
  entityId?: string;
  action: string;
  direction: SyncDirectionValue;
  message: string;
  requestPayload?: unknown;
  responsePayload?: unknown;
  errorCode?: string;
  errorStack?: string;
  retryable?: boolean;
  requestId?: string;
}

@Injectable()
export class SyncLogService {
  constructor(private readonly database: DatabaseService) {}

  logSuccess(params: SyncLogParams): Promise<unknown> {
    return this.persist('SUCCESS', params);
  }

  logError(params: SyncLogParams): Promise<unknown> {
    return this.persist('ERROR', params);
  }

  logWarning(params: SyncLogParams): Promise<unknown> {
    return this.persist('WARNING', params);
  }

  logInfo(params: SyncLogParams): Promise<unknown> {
    return this.persist('INFO', params);
  }

  private persist(status: SyncLogStatusValue, params: SyncLogParams): Promise<unknown> {
    return this.database.syncLog.create({
      data: {
        accountId: params.accountId,
        entity: params.entity,
        entityId: params.entityId,
        action: params.action,
        direction: params.direction,
        status,
        message: params.message,
        requestPayload: toOptionalPrismaJson(maskSensitiveData(params.requestPayload)),
        responsePayload: toOptionalPrismaJson(maskSensitiveData(params.responsePayload)),
        errorCode: params.errorCode,
        errorStack: params.errorStack,
        retryable: params.retryable,
        requestId: params.requestId,
      },
    });
  }
}
