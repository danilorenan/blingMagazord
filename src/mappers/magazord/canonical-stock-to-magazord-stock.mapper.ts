import { ProductMapping, ProductVariationMapping } from '@prisma/client';
import { CanonicalProductStock } from '../../domain/products/canonical-product.schema';
import { ProductStockDataValidationError } from '../../domain/products/product-stock.errors';
import { MagazordStockPayload } from '../../integrations/magazord/products/magazord-stocks.types';

export interface CanonicalStockToMagazordStockResult {
  payload: MagazordStockPayload;
  warnings: string[];
  missingRequirements: string[];
}

export class CanonicalStockToMagazordStockMapper {
  map(
    stock: CanonicalProductStock,
    productMapping: ProductMapping,
    variationMapping?: ProductVariationMapping | null,
  ): CanonicalStockToMagazordStockResult {
    if (!stock.sku) throw new ProductStockDataValidationError('Product SKU is required');
    if (stock.quantity < 0) {
      throw new ProductStockDataValidationError('Product stock must be non-negative');
    }

    const missingRequirements: string[] = [];
    if (!productMapping.magazordProductId) missingRequirements.push('MAGAZORD_PRODUCT_ID_MISSING');
    if (stock.variationSku && !variationMapping?.magazordVariationId) {
      missingRequirements.push('MAGAZORD_VARIATION_ID_MISSING');
    }

    const payload: MagazordStockPayload = stripUndefined({
      productId: productMapping.magazordProductId ?? '',
      variationId: stock.variationSku
        ? (variationMapping?.magazordVariationId ?? undefined)
        : undefined,
      sku: stock.sku,
      quantity: stock.quantity,
      availableQuantity: stock.availableQuantity,
      warehouseId: stock.warehouseId,
      active: stock.active,
    });

    return {
      payload,
      warnings: [],
      missingRequirements,
    };
  }
}

function stripUndefined<T extends Record<string, unknown>>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined)) as T;
}
