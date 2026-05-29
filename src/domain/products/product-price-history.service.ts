import { Injectable } from '@nestjs/common';
import { Prisma, PriceSyncHistory, SyncStatus } from '@prisma/client';
import { DatabaseService } from '../../database/database.service';
import { toOptionalPrismaJson } from '../../database/prisma-json';

export interface CreatePriceSyncHistoryInput {
  accountId: string;
  sku: string;
  productMappingId?: string;
  variationMappingId?: string;
  oldPrice?: number | null;
  newPrice: number;
  oldPromotionalPrice?: number | null;
  newPromotionalPrice?: number | null;
  oldCostPrice?: number | null;
  newCostPrice?: number | null;
  currency: string;
  status: SyncStatus;
  action?: string;
  sourceHash?: string;
  targetHash?: string;
  rawPayload?: unknown;
  requestId?: string;
  error?: string | null;
}

@Injectable()
export class ProductPriceHistoryService {
  constructor(private readonly database: DatabaseService) {}

  create(input: CreatePriceSyncHistoryInput): Promise<PriceSyncHistory> {
    return this.database.priceSyncHistory.create({
      data: {
        accountId: input.accountId,
        sku: input.sku,
        productMappingId: input.productMappingId,
        variationMappingId: input.variationMappingId,
        oldPrice: toDecimal(input.oldPrice),
        newPrice: new Prisma.Decimal(input.newPrice),
        oldPromotionalPrice: toDecimal(input.oldPromotionalPrice),
        newPromotionalPrice: toDecimal(input.newPromotionalPrice),
        oldCostPrice: toDecimal(input.oldCostPrice),
        newCostPrice: toDecimal(input.newCostPrice),
        currency: input.currency,
        status: input.status,
        action: input.action,
        sourceHash: input.sourceHash,
        targetHash: input.targetHash,
        rawPayload: toOptionalPrismaJson(input.rawPayload),
        requestId: input.requestId,
        error: input.error?.slice(0, 2000),
      },
    });
  }

  findLatest(accountId: string, sku: string): Promise<PriceSyncHistory | null> {
    return this.database.priceSyncHistory.findFirst({
      where: { accountId, sku, status: { in: ['SYNCED', 'SKIPPED'] } },
      orderBy: { createdAt: 'desc' },
    });
  }

  listBySku(accountId: string, sku: string, limit = 100): Promise<PriceSyncHistory[]> {
    return this.database.priceSyncHistory.findMany({
      where: { accountId, sku },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }
}

function toDecimal(value: number | null | undefined): Prisma.Decimal | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  return new Prisma.Decimal(value);
}
