import { Injectable } from '@nestjs/common';
import { Prisma, StockSyncHistory, SyncStatus } from '@prisma/client';
import { DatabaseService } from '../../database/database.service';
import { toOptionalPrismaJson } from '../../database/prisma-json';

export interface CreateStockSyncHistoryInput {
  accountId: string;
  sku: string;
  productMappingId?: string;
  variationMappingId?: string;
  oldStock?: number | null;
  newStock: number;
  reservedStock?: number | null;
  availableStock?: number | null;
  warehouseId?: string | null;
  warehouseName?: string | null;
  status: SyncStatus;
  action?: string;
  sourceHash?: string;
  targetHash?: string;
  rawPayload?: unknown;
  requestId?: string;
  error?: string | null;
}

@Injectable()
export class ProductStockHistoryService {
  constructor(private readonly database: DatabaseService) {}

  create(input: CreateStockSyncHistoryInput): Promise<StockSyncHistory> {
    return this.database.stockSyncHistory.create({
      data: {
        accountId: input.accountId,
        sku: input.sku,
        productMappingId: input.productMappingId,
        variationMappingId: input.variationMappingId,
        oldStock: toDecimal(input.oldStock),
        newStock: new Prisma.Decimal(input.newStock),
        reservedStock: toDecimal(input.reservedStock),
        availableStock: toDecimal(input.availableStock),
        warehouseId: input.warehouseId ?? undefined,
        warehouseName: input.warehouseName ?? undefined,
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

  findLatest(accountId: string, sku: string): Promise<StockSyncHistory | null> {
    return this.database.stockSyncHistory.findFirst({
      where: { accountId, sku, status: { in: ['SYNCED', 'SKIPPED'] } },
      orderBy: { createdAt: 'desc' },
    });
  }

  listBySku(accountId: string, sku: string, limit = 100): Promise<StockSyncHistory[]> {
    return this.database.stockSyncHistory.findMany({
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
