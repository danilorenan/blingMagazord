import { Injectable } from '@nestjs/common';
import { SyncLogService } from '../sync/sync-log.service';
import { MagazordOrderToCanonicalMapper } from '../../mappers/magazord/magazord-order-to-canonical.mapper';
import { calculateOrderSourceHash } from './order-normalization';
import { OrderItemMappingService } from './order-item-mapping.service';
import { OrderMappingService } from './order-mapping.service';
import { OrderReadinessService } from './order-readiness.service';

export interface OrderPreparationResult {
  orderMappingId: string;
  magazordOrderId: string;
  orderNumber?: string | null;
  status: string;
  itemCount: number;
  unresolvedItemCount: number;
  readyForBlingOrderSync: boolean;
  warnings: string[];
  errors: string[];
  sourceHash: string;
}

@Injectable()
export class OrderPreparationService {
  private readonly mapper = new MagazordOrderToCanonicalMapper();

  constructor(
    private readonly orderMappings: OrderMappingService,
    private readonly itemMappings: OrderItemMappingService,
    private readonly readiness: OrderReadinessService,
    private readonly syncLogs: SyncLogService,
  ) {}

  async prepareMagazordOrder(
    accountId: string,
    rawMagazordOrder: unknown,
  ): Promise<OrderPreparationResult> {
    await this.syncLogs.logInfo({
      accountId,
      entity: 'OrderMapping',
      action: 'magazord_order_preparation_started',
      direction: 'MAGAZORD_TO_BLING',
      message: 'Magazord order preparation started',
    });
    try {
      const mapped = this.mapper.mapOrder(accountId, rawMagazordOrder);
      const order = await this.orderMappings.upsertFromCanonicalOrder(accountId, mapped.order);
      const items = await this.itemMappings.upsertItemsForOrder(
        accountId,
        order.id,
        mapped.order.items,
      );
      await this.orderMappings.markPrepared(order.id);
      const readiness = await this.readiness.getOrderReadinessByMappingId(order.id);
      const unresolvedItemCount = items.filter(
        (item) => !item.productMappingId && !item.variationMappingId,
      ).length;
      const sourceHash = calculateOrderSourceHash(mapped.order);
      const result = {
        orderMappingId: order.id,
        magazordOrderId: mapped.order.externalId,
        orderNumber: mapped.order.orderNumber ?? mapped.order.number,
        status: mapped.order.status,
        itemCount: items.length,
        unresolvedItemCount,
        readyForBlingOrderSync: readiness.readyForBlingOrderSync,
        warnings: [...mapped.warnings, ...readiness.warnings, ...readiness.blockers],
        errors: [],
        sourceHash,
      };
      await this.syncLogs.logSuccess({
        accountId,
        entity: 'OrderMapping',
        entityId: mapped.order.externalId,
        action: 'magazord_order_preparation_succeeded',
        direction: 'MAGAZORD_TO_BLING',
        message: 'Magazord order preparation succeeded',
        responsePayload: result,
      });
      return result;
    } catch (error) {
      await this.syncLogs.logError({
        accountId,
        entity: 'OrderMapping',
        action: 'magazord_order_preparation_failed',
        direction: 'MAGAZORD_TO_BLING',
        message: error instanceof Error ? error.message : 'Magazord order preparation failed',
      });
      throw error;
    }
  }

  prepareMagazordOrders(
    accountId: string,
    rawOrders: unknown[],
  ): Promise<OrderPreparationResult[]> {
    return Promise.all(rawOrders.map((order) => this.prepareMagazordOrder(accountId, order)));
  }
}
