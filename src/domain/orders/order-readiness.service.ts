import { Injectable } from '@nestjs/common';
import { OrderMapping } from '@prisma/client';
import { OrderItemMappingService } from './order-item-mapping.service';
import { OrderMappingService, OrderMappingListFilters } from './order-mapping.service';
import { OrderNotFoundError } from './order.errors';

export interface OrderReadiness {
  orderMappingId: string;
  magazordOrderId: string;
  orderNumber?: string | null;
  hasCustomer: boolean;
  hasCustomerDocument: boolean;
  hasValidAddress: boolean;
  hasItems: boolean;
  allItemsHaveSku: boolean;
  allItemsResolved: boolean;
  hasTotals: boolean;
  hasPayment: boolean;
  hasBlingOrderId: boolean;
  readyForBlingOrderSync: boolean;
  warnings: string[];
  blockers: string[];
  lastError?: string | null;
}

@Injectable()
export class OrderReadinessService {
  constructor(
    private readonly orders: OrderMappingService,
    private readonly items: OrderItemMappingService,
  ) {}

  async getOrderReadiness(accountId: string, magazordOrderId: string): Promise<OrderReadiness> {
    const order = await this.orders.getByMagazordOrderId(accountId, magazordOrderId);
    return this.buildReadiness(order);
  }

  async getOrderReadinessByMappingId(orderMappingId: string): Promise<OrderReadiness> {
    const order = await this.orders.findById(orderMappingId);
    if (!order) throw new OrderNotFoundError();
    return this.buildReadiness(order);
  }

  async listOrderPreparationStatus(
    accountId: string,
    filters: OrderMappingListFilters = {},
  ): Promise<OrderReadiness[]> {
    const orders = await this.orders.listByAccount(accountId, filters);
    return Promise.all(orders.map((order) => this.buildReadiness(order)));
  }

  private async buildReadiness(order: OrderMapping): Promise<OrderReadiness> {
    const items = await this.items.listByOrder(order.id);
    const hasItems = items.length > 0;
    const allItemsHaveSku = hasItems && items.every((item) => item.sku.trim().length > 0);
    const allItemsResolved =
      hasItems && items.every((item) => Boolean(item.productMappingId ?? item.variationMappingId));
    const status = order.status.toUpperCase();
    const hasCustomer = Boolean(order.customerName);
    const hasCustomerDocument = Boolean(order.customerDocument);
    const hasTotals = order.totalAmount !== null;
    const blockers = [
      ...(!hasCustomer ? ['CUSTOMER_NAME_MISSING'] : []),
      ...(!hasItems ? ['ORDER_ITEMS_MISSING'] : []),
      ...(hasItems && !allItemsHaveSku ? ['ITEM_SKU_MISSING'] : []),
      ...(hasItems && !allItemsResolved ? ['ITEM_PRODUCT_MAPPING_MISSING'] : []),
      ...(!hasTotals ? ['ORDER_TOTAL_MISSING'] : []),
      ...(status === 'CANCELLED' ? ['ORDER_CANCELLED'] : []),
    ];
    const warnings = [
      ...(!hasCustomerDocument ? ['CUSTOMER_DOCUMENT_MISSING'] : []),
      ...(!hasValidAddress(order) ? ['ADDRESS_MINIMUM_FIELDS_NOT_VERIFIED'] : []),
      ...(!hasPayment(order) ? ['PAYMENT_NOT_PREPARED_IN_MAPPING'] : []),
    ];

    return {
      orderMappingId: order.id,
      magazordOrderId: order.magazordOrderId,
      orderNumber: order.magazordOrderNumber,
      hasCustomer,
      hasCustomerDocument,
      hasValidAddress: hasValidAddress(order),
      hasItems,
      allItemsHaveSku,
      allItemsResolved,
      hasTotals,
      hasPayment: hasPayment(order),
      hasBlingOrderId: Boolean(order.blingOrderId),
      readyForBlingOrderSync: blockers.length === 0,
      warnings,
      blockers,
      lastError: order.lastError,
    };
  }
}

function hasValidAddress(order: OrderMapping): boolean {
  return order.rawMagazordOrder !== null;
}

function hasPayment(order: OrderMapping): boolean {
  const raw = order.rawMagazordOrder;
  return (
    raw !== null &&
    typeof raw === 'object' &&
    ('pagamento' in raw || 'pagamentos' in raw || 'payment' in raw || 'payments' in raw)
  );
}
