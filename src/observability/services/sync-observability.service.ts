import { Injectable } from '@nestjs/common';
import { JobAttemptStatus, SyncStatus } from '@prisma/client';
import { DatabaseService } from '../../database/database.service';
import { ObservabilitySyncEntityStats, ObservabilitySyncStatus } from '../observability.types';
import { minutesAgo, safeDate } from './observability-safety';

@Injectable()
export class SyncObservabilityService {
  constructor(private readonly database: DatabaseService) {}

  async getGlobalSyncStatus(): Promise<ObservabilitySyncStatus> {
    return this.buildSyncStatus();
  }

  async getAccountSyncStatus(accountId: string): Promise<ObservabilitySyncStatus> {
    return this.buildSyncStatus(accountId);
  }

  private async buildSyncStatus(accountId?: string): Promise<ObservabilitySyncStatus> {
    const where = accountId ? { accountId } : {};
    const last24h = minutesAgo(24 * 60);
    const [
      products,
      variations,
      images,
      priceHistory,
      stockHistory,
      orders,
      invoices,
      fiscalEvents,
      attemptsLast24h,
      success,
      error,
      dead,
      retrying,
    ] = await Promise.all([
      this.mappingStats('productMapping', where),
      this.mappingStats('productVariationMapping', where),
      this.mappingStats('productImageMapping', where),
      this.historyStats('priceSyncHistory', where),
      this.historyStats('stockSyncHistory', where),
      this.orderStats(where),
      this.invoiceStats(where),
      this.cancellationEventStats(where),
      this.database.jobAttempt.count({ where: { ...where, createdAt: { gte: last24h } } }),
      this.database.jobAttempt.count({ where: { ...where, status: JobAttemptStatus.SUCCESS } }),
      this.database.jobAttempt.count({ where: { ...where, status: JobAttemptStatus.ERROR } }),
      this.database.jobAttempt.count({ where: { ...where, status: JobAttemptStatus.DEAD } }),
      this.database.jobAttempt.count({ where: { ...where, status: JobAttemptStatus.RETRYING } }),
    ]);

    return {
      catalog: {
        products,
        variations,
        images,
        priceHistory,
        stockHistory,
      },
      orders,
      invoices,
      fiscalEvents,
      jobs: {
        attemptsLast24h,
        success,
        error,
        dead,
        retrying,
      },
    };
  }

  private async mappingStats(
    modelName: 'productMapping' | 'productVariationMapping' | 'productImageMapping',
    where: { accountId?: string },
  ): Promise<ObservabilitySyncEntityStats> {
    const count = (extraWhere: Record<string, unknown> = {}) =>
      modelName === 'productMapping'
        ? this.database.productMapping.count({ where: { ...where, ...extraWhere } })
        : modelName === 'productVariationMapping'
          ? this.database.productVariationMapping.count({ where: { ...where, ...extraWhere } })
          : this.database.productImageMapping.count({ where: { ...where, ...extraWhere } });
    const latest =
      modelName === 'productMapping'
        ? this.database.productMapping.findFirst({
            where,
            orderBy: { lastSyncedAt: 'desc' },
            select: { lastSyncedAt: true },
          })
        : modelName === 'productVariationMapping'
          ? this.database.productVariationMapping.findFirst({
              where,
              orderBy: { lastSyncedAt: 'desc' },
              select: { lastSyncedAt: true },
            })
          : this.database.productImageMapping.findFirst({
              where,
              orderBy: { lastSyncedAt: 'desc' },
              select: { lastSyncedAt: true },
            });

    const [total, synced, errors, latestResult] = await Promise.all([
      count(),
      count({ syncStatus: SyncStatus.SYNCED }),
      count({ OR: [{ syncStatus: SyncStatus.ERROR }, { lastError: { not: null } }] }),
      latest,
    ]);

    return { total, synced, errors, latestSyncAt: safeDate(latestResult?.lastSyncedAt) };
  }

  private async historyStats(
    modelName: 'priceSyncHistory' | 'stockSyncHistory',
    where: { accountId?: string },
  ): Promise<ObservabilitySyncEntityStats> {
    const count = (extraWhere: Record<string, unknown> = {}) =>
      modelName === 'priceSyncHistory'
        ? this.database.priceSyncHistory.count({ where: { ...where, ...extraWhere } })
        : this.database.stockSyncHistory.count({ where: { ...where, ...extraWhere } });
    const latest =
      modelName === 'priceSyncHistory'
        ? this.database.priceSyncHistory.findFirst({
            where,
            orderBy: { createdAt: 'desc' },
            select: { createdAt: true },
          })
        : this.database.stockSyncHistory.findFirst({
            where,
            orderBy: { createdAt: 'desc' },
            select: { createdAt: true },
          });
    const [total, synced, errors, latestResult] = await Promise.all([
      count(),
      count({ status: SyncStatus.SYNCED }),
      count({ OR: [{ status: SyncStatus.ERROR }, { error: { not: null } }] }),
      latest,
    ]);

    return { total, synced, errors, latestSyncAt: safeDate(latestResult?.createdAt) };
  }

  private async orderStats(where: { accountId?: string }): Promise<ObservabilitySyncEntityStats> {
    const [total, synced, ready, errors, latest] = await Promise.all([
      this.database.orderMapping.count({ where }),
      this.database.orderMapping.count({ where: { ...where, blingOrderId: { not: null } } }),
      this.database.orderMapping.count({ where: { ...where, syncStatus: SyncStatus.PENDING } }),
      this.database.orderMapping.count({
        where: { ...where, OR: [{ syncStatus: SyncStatus.ERROR }, { lastError: { not: null } }] },
      }),
      this.database.orderMapping.findFirst({
        where,
        orderBy: { lastSyncedAt: 'desc' },
        select: { lastSyncedAt: true },
      }),
    ]);

    return {
      total,
      synced,
      ready,
      blocked: Math.max(0, total - synced - ready - errors),
      errors,
      latestSyncAt: safeDate(latest?.lastSyncedAt),
    };
  }

  private async invoiceStats(where: { accountId?: string }): Promise<ObservabilitySyncEntityStats> {
    const [total, synced, ready, errors, latest] = await Promise.all([
      this.database.invoiceMapping.count({ where }),
      this.database.invoiceMapping.count({ where: { ...where, magazordInvoiceId: { not: null } } }),
      this.database.invoiceMapping.count({
        where: { ...where, xmlHash: { not: null }, accessKey: { not: null } },
      }),
      this.database.invoiceMapping.count({ where: { ...where, lastError: { not: null } } }),
      this.database.invoiceMapping.findFirst({
        where,
        orderBy: { lastSyncedAt: 'desc' },
        select: { lastSyncedAt: true },
      }),
    ]);

    return {
      total,
      synced,
      ready,
      blocked: Math.max(0, total - synced - ready - errors),
      errors,
      latestSyncAt: safeDate(latest?.lastSyncedAt),
    };
  }

  private async cancellationEventStats(where: {
    accountId?: string;
  }): Promise<ObservabilitySyncEntityStats> {
    const [total, synced, errors, latest] = await Promise.all([
      this.database.cancellationEvent.count({ where }),
      this.database.cancellationEvent.count({ where: { ...where, syncStatus: SyncStatus.SYNCED } }),
      this.database.cancellationEvent.count({
        where: { ...where, OR: [{ syncStatus: SyncStatus.ERROR }, { lastError: { not: null } }] },
      }),
      this.database.cancellationEvent.findFirst({
        where,
        orderBy: { lastSyncedAt: 'desc' },
        select: { lastSyncedAt: true },
      }),
    ]);

    return { total, synced, errors, latestSyncAt: safeDate(latest?.lastSyncedAt) };
  }
}
