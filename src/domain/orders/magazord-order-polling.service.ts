import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { maskSensitiveData } from '../../common/utils/mask-sensitive-data';
import { MagazordOrdersClient } from '../../integrations/magazord/orders/magazord-orders.client';
import { MagazordOrderRaw } from '../../integrations/magazord/orders/magazord-orders.types';
import { OrderJobProducer } from '../../jobs/producers/order-job.producer';
import { SyncLogService } from '../sync/sync-log.service';
import { MagazordOrderPollingGuardService } from '../polling/polling-guard.service';
import { PollingCursorService } from '../polling/polling-cursor.service';
import { PollingRunService } from '../polling/polling-run.service';
import {
  MagazordOrderPollingInput,
  MagazordOrderPollingInputSchema,
  MagazordOrderPollingResult,
  ParsedMagazordOrderPollingInput,
  PollingWindow,
} from '../polling/polling.types';

type ObjectRecord = Record<string, unknown>;

@Injectable()
export class MagazordOrderPollingService {
  constructor(
    private readonly config: AppConfigService,
    private readonly guard: MagazordOrderPollingGuardService,
    private readonly cursorService: PollingCursorService,
    private readonly runService: PollingRunService,
    private readonly ordersClient: MagazordOrdersClient,
    private readonly orderJobs: OrderJobProducer,
    private readonly syncLogs: SyncLogService,
  ) {}

  async dryRunPollOrders(
    accountId: string,
    input: MagazordOrderPollingInput,
  ): Promise<MagazordOrderPollingResult> {
    const parsed = MagazordOrderPollingInputSchema.parse({ ...input, dryRun: true });
    const cursor = await this.cursorService.getOrCreateCursor(accountId, 'MAGAZORD', 'ORDERS');
    const window = this.buildPollingWindowFromCursor(parsed, cursor.lastFetchedUpdatedAt);
    let fetchedCount = 0;
    let pageCount = 0;

    if (parsed.fetchPreview === true) {
      const preview = await this.fetchOrders(accountId, window);
      fetchedCount = preview.orders.length;
      pageCount = preview.pageCount;
    }

    return {
      accountId,
      mode: parsed.mode,
      dryRun: true,
      windowStart: window.windowStart.toISOString(),
      windowEnd: window.windowEnd.toISOString(),
      cursorBefore: cursor.cursorValue,
      cursorAfter: cursor.cursorValue,
      fetchedCount,
      enqueuedCount: 0,
      skippedCount: 0,
      failedCount: 0,
      pageCount,
      warnings: parsed.fetchPreview ? [] : ['FETCH_PREVIEW_DISABLED'],
    };
  }

  async pollOrdersOnce(
    accountId: string,
    input: MagazordOrderPollingInput,
  ): Promise<MagazordOrderPollingResult> {
    const parsed = MagazordOrderPollingInputSchema.parse(input);
    await this.guard.assertPollingAllowed(accountId, parsed.mode);

    const cursor = await this.cursorService.getOrCreateCursor(accountId, 'MAGAZORD', 'ORDERS');
    const window = this.buildPollingWindowFromCursor(parsed, cursor.lastFetchedUpdatedAt);
    const run = await this.runService.createRun({
      accountId,
      source: 'MAGAZORD',
      resource: 'ORDERS',
      mode: parsed.mode,
      windowStart: window.windowStart,
      windowEnd: window.windowEnd,
      cursorBefore: cursor.cursorValue,
      limit: window.maxOrders,
      metadata: { pageSize: window.pageSize, maxPages: window.maxPages },
    });

    await this.cursorService.markRunning(cursor.id);
    await this.syncLogs.logInfo({
      accountId,
      entity: 'POLLING_RUN',
      entityId: run.id,
      action: 'magazord_order_polling_started',
      direction: 'MAGAZORD_TO_BLING',
      message: 'Magazord order polling started',
      requestPayload: { window, mode: parsed.mode },
    });

    const counters = {
      fetchedCount: 0,
      enqueuedCount: 0,
      skippedCount: 0,
      failedCount: 0,
      pageCount: 0,
    };

    try {
      const fetched = await this.fetchOrders(accountId, window);
      counters.fetchedCount = fetched.orders.length;
      counters.pageCount = fetched.pageCount;

      const seen = new Set<string>();
      let latestUpdatedAt: Date | null = cursor.lastFetchedUpdatedAt;
      let latestExternalId: string | null = cursor.lastFetchedExternalId;

      for (const order of fetched.orders) {
        const externalId = this.getOrderExternalId(order);
        if (!externalId) {
          counters.skippedCount += 1;
          counters.failedCount += 1;
          continue;
        }
        if (seen.has(externalId)) {
          counters.skippedCount += 1;
          continue;
        }
        seen.add(externalId);

        try {
          await this.enqueueFetchedOrder(accountId, order, {
            enqueueSyncToBling: window.enqueueSyncToBling,
          });
          counters.enqueuedCount += window.enqueueSyncToBling ? 2 : 1;
          const updatedAt = this.getOrderUpdatedAt(order);
          if (updatedAt && (!latestUpdatedAt || updatedAt >= latestUpdatedAt)) {
            latestUpdatedAt = updatedAt;
            latestExternalId = externalId;
          }
        } catch {
          counters.failedCount += 1;
        }
      }

      const cursorAfter = latestUpdatedAt?.toISOString() ?? cursor.cursorValue;
      await this.cursorService.markSuccess(cursor.id, {
        cursorValue: cursorAfter,
        lastFetchedUpdatedAt: latestUpdatedAt,
        lastFetchedExternalId: latestExternalId,
        metadata: { runId: run.id },
      });
      await (counters.failedCount > 0
        ? this.runService.markPartial(run.id, { ...counters, cursorAfter })
        : this.runService.markSuccess(run.id, { ...counters, cursorAfter }));
      await this.syncLogs.logSuccess({
        accountId,
        entity: 'POLLING_RUN',
        entityId: run.id,
        action: 'magazord_order_polling_succeeded',
        direction: 'MAGAZORD_TO_BLING',
        message: 'Magazord order polling finished',
        responsePayload: counters,
      });

      return {
        accountId,
        mode: parsed.mode,
        dryRun: false,
        runId: run.id,
        windowStart: window.windowStart.toISOString(),
        windowEnd: window.windowEnd.toISOString(),
        cursorBefore: cursor.cursorValue,
        cursorAfter,
        ...counters,
        warnings: counters.failedCount > 0 ? ['POLLING_RUN_PARTIAL'] : [],
      };
    } catch (error) {
      await this.cursorService.markError(cursor.id, error);
      await this.runService.markError(run.id, error, counters);
      await this.syncLogs.logError({
        accountId,
        entity: 'POLLING_RUN',
        entityId: run.id,
        action: 'magazord_order_polling_failed',
        direction: 'MAGAZORD_TO_BLING',
        message: error instanceof Error ? error.message : 'Magazord order polling failed',
        retryable: true,
      });
      throw error;
    }
  }

  buildPollingWindow(accountId: string, input: MagazordOrderPollingInput) {
    void accountId;
    return this.buildPollingWindowFromCursor(MagazordOrderPollingInputSchema.parse(input), null);
  }

  processFetchedOrder(accountId: string, rawOrder: MagazordOrderRaw) {
    return this.enqueueFetchedOrder(accountId, rawOrder, { enqueueSyncToBling: false });
  }

  async enqueueFetchedOrder(
    accountId: string,
    rawOrder: MagazordOrderRaw,
    options: { enqueueSyncToBling: boolean },
  ) {
    const safeOrder = maskSensitiveData(rawOrder);
    const prepare = await this.orderJobs.enqueuePrepareMagazordOrder({
      accountId,
      rawMagazordOrder: safeOrder,
    });
    const externalId = this.getOrderExternalId(rawOrder);
    if (options.enqueueSyncToBling && externalId) {
      await this.orderJobs.enqueueSyncOrderToBling({
        accountId,
        magazordOrderId: externalId,
        force: false,
      });
    }
    return prepare;
  }

  updateCursorFromFetchedOrders(accountId: string, orders: MagazordOrderRaw[]) {
    void accountId;
    let lastUpdatedAt: Date | null = null;
    let lastExternalId: string | null = null;
    for (const order of orders) {
      const updatedAt = this.getOrderUpdatedAt(order);
      if (updatedAt && (!lastUpdatedAt || updatedAt >= lastUpdatedAt)) {
        lastUpdatedAt = updatedAt;
        lastExternalId = this.getOrderExternalId(order);
      }
    }
    return { lastUpdatedAt, lastExternalId };
  }

  private buildPollingWindowFromCursor(
    input: ParsedMagazordOrderPollingInput,
    cursorUpdatedAt: Date | null,
  ): PollingWindow {
    const now = new Date();
    const windowEnd = input.to && input.to < now ? input.to : now;
    const fallbackStart = new Date(
      windowEnd.getTime() - this.config.magazordOrderPollingLookbackMinutes * 60_000,
    );
    const windowStart = input.updatedAfter ?? input.from ?? cursorUpdatedAt ?? fallbackStart;

    return {
      windowStart: windowStart > windowEnd ? windowEnd : windowStart,
      windowEnd,
      pageSize: Math.min(
        input.pageSize ?? this.config.magazordOrderPollingPageSize,
        this.config.magazordOrderPollingPageSize,
      ),
      maxPages: Math.min(
        input.maxPages ?? this.config.magazordOrderPollingMaxPages,
        this.config.magazordOrderPollingMaxPages,
      ),
      maxOrders: Math.min(
        input.maxOrders ?? this.config.magazordOrderPollingMaxOrdersPerRun,
        this.config.magazordOrderPollingMaxOrdersPerRun,
      ),
      enqueueSyncToBling:
        input.enqueueSyncToBling ?? this.config.magazordOrderPollingEnqueueSyncToBling,
    };
  }

  private async fetchOrders(accountId: string, window: PollingWindow) {
    const orders: MagazordOrderRaw[] = [];
    let pageCount = 0;

    for (let page = 1; page <= window.maxPages && orders.length < window.maxOrders; page += 1) {
      const pageOrders = await this.ordersClient.listOrdersUpdatedAfter(
        accountId,
        window.windowStart,
        { page, limit: window.pageSize },
      );
      pageCount = page;
      orders.push(...pageOrders.slice(0, window.maxOrders - orders.length));
      if (pageOrders.length < window.pageSize || pageOrders.length === 0) break;
    }

    return { orders, pageCount };
  }

  private getOrderExternalId(order: MagazordOrderRaw): string | null {
    const record = order as ObjectRecord;
    const value = record.id ?? record.codigo ?? record.numeroPedido ?? record.numero;
    if (typeof value === 'string' || typeof value === 'number') {
      const normalized = String(value).trim();
      return normalized.length > 0 ? normalized : null;
    }
    return null;
  }

  private getOrderUpdatedAt(order: MagazordOrderRaw): Date | null {
    const record = order as ObjectRecord;
    const value = record.dataAtualizacao ?? record.updatedAt ?? record.alteradoEm ?? record.data;
    if (typeof value !== 'string' && !(value instanceof Date)) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }
}
