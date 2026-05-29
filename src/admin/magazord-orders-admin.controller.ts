import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { z, ZodError } from 'zod';
import { ValidationDomainError } from '../common/errors/domain-errors';
import { OrderBlingSyncService } from '../domain/orders/order-bling-sync.service';
import { OrderItemMappingService } from '../domain/orders/order-item-mapping.service';
import {
  OrderMappingListFilters,
  OrderMappingService,
} from '../domain/orders/order-mapping.service';
import { OrderPreparationService } from '../domain/orders/order-preparation.service';
import { OrderReadinessService } from '../domain/orders/order-readiness.service';
import {
  OrderBlingDryRunRequestSchema,
  OrderBlingSyncRequestSchema,
} from '../integrations/bling/orders/bling-orders.schemas';
import { MagazordOrdersClient } from '../integrations/magazord/orders/magazord-orders.client';

const PrepareOrderSchema = z.object({
  order: z.unknown(),
});

const OrderListQuerySchema = z.object({
  status: z.string().trim().min(1).optional(),
  syncStatus: z.string().trim().min(1).optional(),
  search: z.string().trim().min(1).optional(),
  ready: z.coerce.boolean().optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

@Controller()
export class MagazordOrdersAdminController {
  constructor(
    private readonly preparation: OrderPreparationService,
    private readonly orderMappings: OrderMappingService,
    private readonly itemMappings: OrderItemMappingService,
    private readonly readiness: OrderReadinessService,
    private readonly magazordOrders: MagazordOrdersClient,
    private readonly orderBlingSync: OrderBlingSyncService,
  ) {}

  @Post('admin/magazord/orders/:accountId/prepare')
  async prepareOrder(@Param('accountId') accountId: string, @Body() body: unknown) {
    const parsed = parseInput(PrepareOrderSchema, body);
    return this.preparation.prepareMagazordOrder(accountId, parsed.order);
  }

  @Get('admin/orders/:accountId/mappings')
  listOrders(@Param('accountId') accountId: string, @Query() query: unknown) {
    const filters: OrderMappingListFilters = parseInput(OrderListQuerySchema, query);
    return this.orderMappings.listByAccount(accountId, filters);
  }

  @Get('admin/orders/:accountId/mappings/:magazordOrderId')
  getOrder(
    @Param('accountId') accountId: string,
    @Param('magazordOrderId') magazordOrderId: string,
  ) {
    return this.orderMappings.getByMagazordOrderId(accountId, decodeURIComponent(magazordOrderId));
  }

  @Get('admin/orders/:accountId/mappings/:magazordOrderId/items')
  async getOrderItems(
    @Param('accountId') accountId: string,
    @Param('magazordOrderId') magazordOrderId: string,
  ) {
    const order = await this.orderMappings.getByMagazordOrderId(
      accountId,
      decodeURIComponent(magazordOrderId),
    );
    return this.itemMappings.listByOrder(order.id);
  }

  @Get('admin/orders/:accountId/mappings/:magazordOrderId/readiness')
  getOrderReadiness(
    @Param('accountId') accountId: string,
    @Param('magazordOrderId') magazordOrderId: string,
  ) {
    return this.readiness.getOrderReadiness(accountId, decodeURIComponent(magazordOrderId));
  }

  @Post('admin/orders/:accountId/mappings/:magazordOrderId/dry-run-bling')
  dryRunBlingOrderSync(
    @Param('accountId') accountId: string,
    @Param('magazordOrderId') magazordOrderId: string,
    @Body() body: unknown,
  ) {
    const options = parseInput(OrderBlingDryRunRequestSchema, body);
    return this.orderBlingSync.dryRunSyncOrderToBling(
      accountId,
      decodeURIComponent(magazordOrderId),
      options,
    );
  }

  @Post('admin/orders/:accountId/mappings/:magazordOrderId/sync-bling')
  syncBlingOrder(
    @Param('accountId') accountId: string,
    @Param('magazordOrderId') magazordOrderId: string,
    @Body() body: unknown,
  ) {
    const options = parseInput(OrderBlingSyncRequestSchema, body);
    return this.orderBlingSync.syncOrderToBling(
      accountId,
      decodeURIComponent(magazordOrderId),
      options,
    );
  }

  @Get('admin/orders/:accountId/mappings/:magazordOrderId/bling-payload-preview')
  blingPayloadPreview(
    @Param('accountId') accountId: string,
    @Param('magazordOrderId') magazordOrderId: string,
  ) {
    return this.orderBlingSync.dryRunSyncOrderToBling(
      accountId,
      decodeURIComponent(magazordOrderId),
    );
  }

  @Get('admin/magazord/orders/:accountId/:magazordOrderId')
  getMagazordOrder(
    @Param('accountId') accountId: string,
    @Param('magazordOrderId') magazordOrderId: string,
  ) {
    return this.magazordOrders.getOrderById(accountId, decodeURIComponent(magazordOrderId));
  }
}

function parseInput<T>(schema: z.ZodType<T>, value: unknown): T {
  try {
    return schema.parse(value);
  } catch (error) {
    if (error instanceof ZodError) {
      throw new ValidationDomainError('Invalid request payload', { issues: error.issues });
    }
    throw error;
  }
}
