import { Injectable } from '@nestjs/common';
import { OrderMapping, OrderSyncStatus, Prisma, SyncStatus } from '@prisma/client';
import { maskSensitiveData } from '../../common/utils/mask-sensitive-data';
import { DatabaseService } from '../../database/database.service';
import { toOptionalPrismaJson } from '../../database/prisma-json';
import { CanonicalOrder } from './canonical-order.schema';
import { OrderNotFoundError } from './order.errors';
import { calculateOrderSourceHash } from './order-normalization';

export interface OrderMappingListFilters {
  status?: string;
  syncStatus?: string;
  search?: string;
  ready?: boolean;
  limit?: number;
  offset?: number;
}

@Injectable()
export class OrderMappingService {
  constructor(private readonly database: DatabaseService) {}

  async upsertFromCanonicalOrder(
    accountId: string,
    canonicalOrder: CanonicalOrder,
  ): Promise<OrderMapping> {
    const sourceHash = calculateOrderSourceHash({
      externalId: canonicalOrder.externalId,
      orderNumber: canonicalOrder.orderNumber ?? canonicalOrder.number,
      status: canonicalOrder.status,
      customer: canonicalOrder.customer,
      shippingAddress: canonicalOrder.shippingAddress,
      items: canonicalOrder.items,
      payments: canonicalOrder.payments,
      shipping: canonicalOrder.shipping,
      totals: canonicalOrder.totals,
      total: canonicalOrder.total,
    });
    const existing = await this.findByMagazordOrderId(accountId, canonicalOrder.externalId);
    const orderStatus = canonicalOrder.status === 'CANCELLED' ? 'CANCELLED' : 'NEW';

    return this.database.orderMapping.upsert({
      where: {
        accountId_magazordOrderId: {
          accountId,
          magazordOrderId: canonicalOrder.externalId,
        },
      },
      create: {
        accountId,
        magazordOrderId: canonicalOrder.externalId,
        magazordOrderNumber: canonicalOrder.orderNumber ?? canonicalOrder.number,
        status: orderStatus,
        syncStatus: 'PENDING',
        customerDocument: canonicalOrder.customer.document,
        customerName: canonicalOrder.customer.name,
        customerEmail: canonicalOrder.customer.email,
        totalAmount: new Prisma.Decimal(canonicalOrder.total),
        importedAt: new Date(),
        idempotencyKey: this.buildIdempotencyKey(accountId, canonicalOrder.externalId),
        sourceHash,
        rawMagazordOrder: toOptionalPrismaJson(maskSensitiveData(canonicalOrder.rawPayload)),
      },
      update: {
        magazordOrderNumber: canonicalOrder.orderNumber ?? canonicalOrder.number,
        status: existing?.sourceHash === sourceHash ? existing.status : orderStatus,
        syncStatus: existing?.sourceHash === sourceHash ? existing.syncStatus : 'PENDING',
        customerDocument: canonicalOrder.customer.document,
        customerName: canonicalOrder.customer.name,
        customerEmail: canonicalOrder.customer.email,
        totalAmount: new Prisma.Decimal(canonicalOrder.total),
        sourceHash,
        lastError: null,
        rawMagazordOrder: toOptionalPrismaJson(maskSensitiveData(canonicalOrder.rawPayload)),
      },
    });
  }

  findByMagazordOrderId(accountId: string, magazordOrderId: string): Promise<OrderMapping | null> {
    return this.database.orderMapping.findUnique({
      where: { accountId_magazordOrderId: { accountId, magazordOrderId } },
    });
  }

  findByBlingOrderId(accountId: string, blingOrderId: string): Promise<OrderMapping | null> {
    return this.database.orderMapping.findFirst({ where: { accountId, blingOrderId } });
  }

  findById(id: string): Promise<OrderMapping | null> {
    return this.database.orderMapping.findUnique({ where: { id } });
  }

  async getByMagazordOrderId(accountId: string, magazordOrderId: string): Promise<OrderMapping> {
    const mapping = await this.findByMagazordOrderId(accountId, magazordOrderId);
    if (!mapping) throw new OrderNotFoundError();
    return mapping;
  }

  listByAccount(accountId: string, filters: OrderMappingListFilters = {}): Promise<OrderMapping[]> {
    const where: Prisma.OrderMappingWhereInput = {
      accountId,
      ...(filters.status ? { status: filters.status as OrderSyncStatus } : {}),
      ...(filters.syncStatus ? { syncStatus: filters.syncStatus as SyncStatus } : {}),
      ...(filters.ready === true ? { syncStatus: 'VALIDATING', lastError: null } : {}),
      ...(filters.search
        ? {
            OR: [
              { magazordOrderId: { contains: filters.search, mode: 'insensitive' } },
              { magazordOrderNumber: { contains: filters.search, mode: 'insensitive' } },
              { blingOrderId: { contains: filters.search, mode: 'insensitive' } },
              { customerDocument: { contains: filters.search, mode: 'insensitive' } },
              { customerName: { contains: filters.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    return this.database.orderMapping.findMany({
      where,
      orderBy: [{ updatedAt: 'desc' }, { magazordOrderId: 'asc' }],
      take: Math.min(Math.max(filters.limit ?? 100, 1), 200),
      skip: Math.max(filters.offset ?? 0, 0),
    });
  }

  updateBlingOrderId(id: string, blingOrderId: string): Promise<OrderMapping> {
    return this.database.orderMapping.update({ where: { id }, data: { blingOrderId } });
  }

  updateSourceHash(id: string, sourceHash: string): Promise<OrderMapping> {
    return this.database.orderMapping.update({ where: { id }, data: { sourceHash } });
  }

  updateTargetHash(id: string, targetHash: string): Promise<OrderMapping> {
    return this.database.orderMapping.update({ where: { id }, data: { targetHash } });
  }

  markPrepared(id: string): Promise<OrderMapping> {
    return this.database.orderMapping.update({
      where: { id },
      data: { syncStatus: 'VALIDATING', lastError: null },
    });
  }

  markSynced(id: string): Promise<OrderMapping> {
    return this.database.orderMapping.update({
      where: { id },
      data: {
        status: 'IMPORTED_TO_BLING',
        syncStatus: 'SYNCED',
        lastSyncedAt: new Date(),
        lastError: null,
      },
    });
  }

  markSkipped(id: string): Promise<OrderMapping> {
    return this.database.orderMapping.update({
      where: { id },
      data: { status: 'SKIPPED', syncStatus: 'SKIPPED', lastError: null },
    });
  }

  markSyncedWithBlingResult(
    id: string,
    params: {
      blingOrderId: string;
      targetHash: string;
      rawBlingResponse?: unknown;
    },
  ): Promise<OrderMapping> {
    return this.database.orderMapping.update({
      where: { id },
      data: {
        blingOrderId: params.blingOrderId,
        targetHash: params.targetHash,
        status: 'IMPORTED_TO_BLING',
        syncStatus: 'SYNCED',
        lastSyncedAt: new Date(),
        lastError: null,
        rawBlingResponse: toOptionalPrismaJson(maskSensitiveData(params.rawBlingResponse)),
      },
    });
  }

  markError(id: string, error: string): Promise<OrderMapping> {
    return this.database.orderMapping.update({
      where: { id },
      data: {
        status: 'ERROR',
        syncStatus: 'ERROR',
        lastError: maskSensitiveData(error).slice(0, 2000),
      },
    });
  }

  private buildIdempotencyKey(accountId: string, magazordOrderId: string): string {
    return `${accountId}:${magazordOrderId}`;
  }
}
