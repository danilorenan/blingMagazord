import { Injectable } from '@nestjs/common';
import { ProductImageMapping } from '@prisma/client';
import { NotFoundDomainError } from '../../common/errors/domain-errors';
import { validateImageUrl } from './product-image-normalization';
import { ProductImageMappingService } from './product-image-mapping.service';
import { ProductMappingService } from './product-mapping.service';
import { ProductVariationMappingService } from './product-variation-mapping.service';

export interface ProductImageReadiness {
  imageMappingId: string;
  sourceUrl: string;
  hasValidUrl: boolean;
  hasProductMapping: boolean;
  hasParentMagazordProductId: boolean;
  hasVariationMapping: boolean;
  hasMagazordVariationId: boolean;
  hasMagazordImageId: boolean;
  readyForMagazordImageSync: boolean;
  warnings: string[];
  lastSyncedAt?: Date | null;
  lastError?: string | null;
}

@Injectable()
export class ProductImageReadinessService {
  constructor(
    private readonly productMappings: ProductMappingService,
    private readonly imageMappings: ProductImageMappingService,
    private readonly variationMappings: ProductVariationMappingService,
  ) {}

  async getImageReadiness(
    accountId: string,
    imageMappingId: string,
  ): Promise<ProductImageReadiness> {
    const image = await this.imageMappings.findById(imageMappingId);
    if (image?.accountId !== accountId)
      throw new NotFoundDomainError('Product image mapping not found');
    return this.buildReadiness(image);
  }

  async buildReadiness(image: ProductImageMapping): Promise<ProductImageReadiness> {
    const parent = await this.productMappings.findBySku(
      image.accountId,
      await this.resolveParentSku(image),
    );
    const variation = image.variationMappingId
      ? await this.variationMappings.findById(image.variationMappingId)
      : null;
    const hasValidUrl = validateImageUrl(image.normalizedSourceUrl);
    const warnings = [
      ...(!hasValidUrl ? ['IMAGE_URL_INVALID'] : []),
      ...(!parent ? ['PARENT_PRODUCT_MAPPING_MISSING'] : []),
      ...(parent && !parent.magazordProductId ? ['PARENT_MAGAZORD_PRODUCT_ID_MISSING'] : []),
      ...(image.variationMappingId && !variation ? ['VARIATION_MAPPING_MISSING'] : []),
      ...(variation && !variation.magazordVariationId ? ['VARIATION_MAGAZORD_ID_MISSING'] : []),
    ];
    return {
      imageMappingId: image.id,
      sourceUrl: image.sourceUrl,
      hasValidUrl,
      hasProductMapping: Boolean(parent),
      hasParentMagazordProductId: Boolean(parent?.magazordProductId),
      hasVariationMapping: Boolean(image.variationMappingId),
      hasMagazordVariationId: Boolean(variation?.magazordVariationId),
      hasMagazordImageId: Boolean(image.magazordImageId),
      readyForMagazordImageSync: Boolean(
        hasValidUrl &&
        parent?.magazordProductId &&
        (!image.variationMappingId || variation?.magazordVariationId),
      ),
      warnings,
      lastSyncedAt: image.lastSyncedAt,
      lastError: image.lastError,
    };
  }

  private async resolveParentSku(image: ProductImageMapping): Promise<string> {
    const parent = await this.productMappings.findById(image.productMappingId);
    if (!parent) throw new NotFoundDomainError('Product mapping not found');
    return parent.sku;
  }
}
