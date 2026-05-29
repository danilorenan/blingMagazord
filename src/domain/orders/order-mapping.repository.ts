import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { toOptionalPrismaJson } from '../../database/prisma-json';

export interface UpsertOrderMappingParams {
  accountId: string;
  magazordOrderId: string;
  magazordOrderNumber?: string;
  idempotencyKey: string;
  rawMagazordOrder?: unknown;
}

@Injectable()
export class OrderMappingRepository {
  constructor(private readonly database: DatabaseService) {}

  upsertByMagazordOrderId(params: UpsertOrderMappingParams): Promise<unknown> {
    return this.database.orderMapping.upsert({
      where: {
        accountId_magazordOrderId: {
          accountId: params.accountId,
          magazordOrderId: params.magazordOrderId,
        },
      },
      create: {
        accountId: params.accountId,
        magazordOrderId: params.magazordOrderId,
        magazordOrderNumber: params.magazordOrderNumber,
        idempotencyKey: params.idempotencyKey,
        rawMagazordOrder: toOptionalPrismaJson(params.rawMagazordOrder),
      },
      update: {
        magazordOrderNumber: params.magazordOrderNumber,
        rawMagazordOrder: toOptionalPrismaJson(params.rawMagazordOrder),
      },
    });
  }
}
