import { ProductMapping, ProductVariationMapping } from '@prisma/client';
import { ValidationDomainError } from '../../common/errors/domain-errors';
import { CanonicalProductPrice } from '../../domain/products/canonical-product.schema';
import { MagazordPricePayloadSchema } from '../../integrations/magazord/products/magazord-prices.schemas';
import { MagazordPricePayload } from '../../integrations/magazord/products/magazord-prices.types';

export interface CanonicalPriceToMagazordResult {
  payload: MagazordPricePayload;
  warnings: string[];
  missingRequirements: string[];
}

export class CanonicalPriceToMagazordPriceMapper {
  map(
    price: CanonicalProductPrice,
    productMapping: ProductMapping,
    variationMapping?: ProductVariationMapping | null,
  ): CanonicalPriceToMagazordResult {
    const missingRequirements: string[] = [];
    if (!productMapping.magazordProductId) missingRequirements.push('MAGAZORD_PRODUCT_ID_MISSING');
    if (price.variationSku && !variationMapping?.magazordVariationId) {
      missingRequirements.push('MAGAZORD_VARIATION_ID_MISSING');
    }
    if (price.price < 0) throw new ValidationDomainError('Product price cannot be negative');

    const payload = removeUndefined({
      productId: productMapping.magazordProductId ?? '',
      variationId: variationMapping?.magazordVariationId ?? undefined,
      sku: price.sku,
      price: price.price,
      promotionalPrice: price.promotionalPrice,
      currency: price.currency,
      active: price.active,
    });

    return {
      payload:
        missingRequirements.length === 0 ? MagazordPricePayloadSchema.parse(payload) : payload,
      warnings: [],
      missingRequirements,
    };
  }
}

function removeUndefined<T extends Record<string, unknown>>(value: T): T {
  return Object.fromEntries(
    Object.entries(value).filter(([, entryValue]) => entryValue !== undefined),
  ) as T;
}
