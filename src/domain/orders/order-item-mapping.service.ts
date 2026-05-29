import { Injectable } from '@nestjs/common';
import { OrderItemMapping, Prisma } from '@prisma/client';
import { maskSensitiveData } from '../../common/utils/mask-sensitive-data';
import { DatabaseService } from '../../database/database.service';
import { toOptionalPrismaJson } from '../../database/prisma-json';
import { ProductMappingService } from '../products/product-mapping.service';
import { ProductVariationMappingService } from '../products/product-variation-mapping.service';
import { CanonicalOrderItem } from './canonical-order.schema';
import { OrderItemSkuMissingError } from './order.errors';

export interface ResolvedOrderItemMappings {
  productMappingId?: string;
  variationMappingId?: string;
}

@Injectable()
export class OrderItemMappingService {
  constructor(
    private readonly database: DatabaseService,
    private readonly productMappings: ProductMappingService,
    private readonly variationMappings: ProductVariationMappingService,
  ) {}

  async upsertItemsForOrder(
    accountId: string,
    orderMappingId: string,
    canonicalItems: CanonicalOrderItem[],
  ): Promise<OrderItemMapping[]> {
    const results: OrderItemMapping[] = [];
    for (const [index, item] of canonicalItems.entries()) {
      if (!item.sku) throw new OrderItemSkuMissingError();
      const resolved = await this.resolveItemProductMappings(accountId, item);
      const externalItemId = item.externalItemId ?? item.externalId;
      const existing = externalItemId
        ? await this.database.orderItemMapping.findFirst({
            where: { orderMappingId, externalItemId },
          })
        : await this.database.orderItemMapping.findFirst({
            where: { orderMappingId, sku: item.sku, position: index },
          });
      const data = {
        accountId,
        orderMappingId,
        externalItemId,
        sku: item.sku,
        productMappingId: resolved.productMappingId,
        variationMappingId: resolved.variationMappingId,
        name: item.name,
        position: index,
        magazordItemId: externalItemId,
        quantity: new Prisma.Decimal(item.quantity),
        unitPrice: new Prisma.Decimal(item.unitPrice),
        discount: new Prisma.Decimal(item.discount),
        total: new Prisma.Decimal(item.total),
        rawPayload: toOptionalPrismaJson(maskSensitiveData(item.rawPayload)),
      };
      results.push(
        existing
          ? await this.database.orderItemMapping.update({ where: { id: existing.id }, data })
          : await this.database.orderItemMapping.create({ data }),
      );
    }
    return results;
  }

  listByOrder(orderMappingId: string): Promise<OrderItemMapping[]> {
    return this.database.orderItemMapping.findMany({
      where: { orderMappingId },
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async resolveItemProductMappings(
    accountId: string,
    item: Pick<CanonicalOrderItem, 'sku'>,
  ): Promise<ResolvedOrderItemMappings> {
    const variation = await this.variationMappings.findByVariationSku(accountId, item.sku);
    if (variation)
      return { variationMappingId: variation.id, productMappingId: variation.productMappingId };
    const product = await this.productMappings.findBySku(accountId, item.sku);
    return product ? { productMappingId: product.id } : {};
  }

  markItemError(id: string, error: string): Promise<OrderItemMapping> {
    return this.database.orderItemMapping.update({
      where: { id },
      data: {
        rawPayload: toOptionalPrismaJson({ error: maskSensitiveData(error).slice(0, 1000) }),
      },
    });
  }
}
