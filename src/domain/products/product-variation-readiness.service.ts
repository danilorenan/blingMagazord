import { Injectable } from '@nestjs/common';
import { ProductVariationMapping } from '@prisma/client';
import { NotFoundDomainError } from '../../common/errors/domain-errors';
import { ProductMappingService } from './product-mapping.service';
import { ProductVariationMappingService } from './product-variation-mapping.service';

export interface ProductVariationReadiness {
  variationSku: string;
  hasSku: boolean;
  hasAttributes: boolean;
  hasParentProductMapping: boolean;
  hasParentMagazordProductId: boolean;
  hasMagazordVariationId: boolean;
  readyForMagazordVariationSync: boolean;
  warnings: string[];
  lastSyncedAt?: Date | null;
  lastError?: string | null;
}

@Injectable()
export class ProductVariationReadinessService {
  constructor(
    private readonly productMappings: ProductMappingService,
    private readonly variationMappings: ProductVariationMappingService,
  ) {}

  async getVariationReadiness(
    accountId: string,
    variationSku: string,
  ): Promise<ProductVariationReadiness> {
    const variation = await this.variationMappings.findByVariationSku(accountId, variationSku);
    if (!variation) throw new NotFoundDomainError('Product variation mapping not found');
    return this.buildReadiness(variation);
  }

  async buildReadiness(variation: ProductVariationMapping): Promise<ProductVariationReadiness> {
    const parent = await this.productMappings.findBySku(variation.accountId, variation.parentSku);
    const hasAttributes =
      isRecord(variation.attributes) && Object.keys(variation.attributes).length > 0;
    const warnings = [
      ...(!parent ? ['PARENT_PRODUCT_MAPPING_MISSING'] : []),
      ...(parent && !parent.magazordProductId ? ['PARENT_MAGAZORD_PRODUCT_ID_MISSING'] : []),
      ...(!hasAttributes ? ['VARIATION_ATTRIBUTES_MISSING'] : []),
    ];
    return {
      variationSku: variation.variationSku,
      hasSku: Boolean(variation.variationSku),
      hasAttributes,
      hasParentProductMapping: Boolean(parent),
      hasParentMagazordProductId: Boolean(parent?.magazordProductId),
      hasMagazordVariationId: Boolean(variation.magazordVariationId),
      readyForMagazordVariationSync: Boolean(variation.variationSku && parent?.magazordProductId),
      warnings,
      lastSyncedAt: variation.lastSyncedAt,
      lastError: variation.lastError,
    };
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
