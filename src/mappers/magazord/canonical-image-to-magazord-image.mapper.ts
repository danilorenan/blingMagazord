import { ProductImageMapping, ProductMapping, ProductVariationMapping } from '@prisma/client';
import { ValidationDomainError } from '../../common/errors/domain-errors';
import { MagazordProductImagePayloadSchema } from '../../integrations/magazord/products/magazord-images.schemas';
import { MagazordProductImagePayload } from '../../integrations/magazord/products/magazord-images.types';

export interface CanonicalImageToMagazordResult {
  payload: MagazordProductImagePayload;
  warnings: string[];
  missingRequirements: string[];
}

export class CanonicalImageToMagazordImageMapper {
  map(
    imageMapping: ProductImageMapping,
    parentMapping: ProductMapping,
    variationMapping?: ProductVariationMapping | null,
  ): CanonicalImageToMagazordResult {
    const warnings: string[] = [];
    const missingRequirements: string[] = [];

    if (!parentMapping.magazordProductId) {
      missingRequirements.push('PARENT_MAGAZORD_PRODUCT_ID_MISSING');
    }
    if (!imageMapping.normalizedSourceUrl.trim()) {
      throw new ValidationDomainError('Product image URL is required');
    }
    if (imageMapping.variationMappingId && !variationMapping?.magazordVariationId) {
      missingRequirements.push('VARIATION_MAGAZORD_ID_MISSING');
    }

    const payload = removeUndefined({
      productId: parentMapping.magazordProductId ?? '',
      variationId: variationMapping?.magazordVariationId ?? undefined,
      url: imageMapping.normalizedSourceUrl,
      position: imageMapping.position,
      principal: imageMapping.isPrimary,
      altText: imageMapping.altText ?? undefined,
      mimeType: imageMapping.mimeType ?? undefined,
    });

    return {
      payload:
        missingRequirements.length === 0
          ? MagazordProductImagePayloadSchema.parse(payload)
          : payload,
      warnings,
      missingRequirements,
    };
  }
}

function removeUndefined<T extends Record<string, unknown>>(value: T): T {
  return Object.fromEntries(
    Object.entries(value).filter(([, entryValue]) => entryValue !== undefined),
  ) as T;
}
