import { Injectable } from '@nestjs/common';
import { NotFoundDomainError } from '../../common/errors/domain-errors';
import { BlingPriceToCanonicalMapper } from '../../mappers/bling/bling-price-to-canonical.mapper';
import { ProductMappingService } from './product-mapping.service';
import { ProductVariationMappingService } from './product-variation-mapping.service';
import { ProductPriceHistoryService } from './product-price-history.service';

export interface ProductPriceReadiness {
  sku: string;
  isVariation: boolean;
  hasProductMapping: boolean;
  hasVariationMapping: boolean;
  hasMagazordProductId: boolean;
  hasMagazordVariationId: boolean;
  hasValidPrice: boolean;
  lastPriceSynced?: number | null;
  lastPriceSyncAt?: Date | null;
  readyForMagazordPriceSync: boolean;
  warnings: string[];
  lastError?: string | null;
}

@Injectable()
export class ProductPriceReadinessService {
  private readonly mapper = new BlingPriceToCanonicalMapper();

  constructor(
    private readonly productMappings: ProductMappingService,
    private readonly variationMappings: ProductVariationMappingService,
    private readonly history: ProductPriceHistoryService,
  ) {}

  async getProductPriceReadiness(accountId: string, sku: string): Promise<ProductPriceReadiness> {
    const mapping = await this.productMappings.findBySku(accountId, sku);
    if (!mapping) throw new NotFoundDomainError('Product mapping not found');
    const warnings: string[] = [];
    let hasValidPrice = false;
    if (!mapping.rawBlingPayload) warnings.push('RAW_BLING_PAYLOAD_MISSING');
    else {
      this.mapper.mapProductPrice(accountId, mapping.rawBlingPayload);
      hasValidPrice = true;
    }
    const latest = await this.history.findLatest(accountId, sku);
    return {
      sku,
      isVariation: false,
      hasProductMapping: true,
      hasVariationMapping: false,
      hasMagazordProductId: Boolean(mapping.magazordProductId),
      hasMagazordVariationId: false,
      hasValidPrice,
      lastPriceSynced: latest?.newPrice ? Number(latest.newPrice) : null,
      lastPriceSyncAt: latest?.createdAt,
      readyForMagazordPriceSync: Boolean(mapping.magazordProductId && hasValidPrice),
      warnings: [
        ...warnings,
        ...(!mapping.magazordProductId ? ['MAGAZORD_PRODUCT_ID_MISSING'] : []),
      ],
      lastError: latest?.error,
    };
  }

  async getVariationPriceReadiness(
    accountId: string,
    variationSku: string,
  ): Promise<ProductPriceReadiness> {
    const variation = await this.variationMappings.findByVariationSku(accountId, variationSku);
    if (!variation) throw new NotFoundDomainError('Product variation mapping not found');
    const parent = await this.productMappings.findBySku(accountId, variation.parentSku);
    if (!parent) throw new NotFoundDomainError('Product mapping not found');
    const warnings: string[] = [];
    let hasValidPrice = false;
    if (!variation.rawBlingPayload) warnings.push('RAW_BLING_PAYLOAD_MISSING');
    else {
      const parentPrice = parent.rawBlingPayload
        ? this.mapper.mapProductPrice(accountId, parent.rawBlingPayload).price
        : undefined;
      this.mapper.mapVariationPrice(
        accountId,
        variation.parentSku,
        variation.rawBlingPayload,
        parentPrice,
      );
      hasValidPrice = true;
    }
    const latest = await this.history.findLatest(accountId, variationSku);
    return {
      sku: variationSku,
      isVariation: true,
      hasProductMapping: true,
      hasVariationMapping: true,
      hasMagazordProductId: Boolean(parent.magazordProductId),
      hasMagazordVariationId: Boolean(variation.magazordVariationId),
      hasValidPrice,
      lastPriceSynced: latest?.newPrice ? Number(latest.newPrice) : null,
      lastPriceSyncAt: latest?.createdAt,
      readyForMagazordPriceSync: Boolean(
        parent.magazordProductId && variation.magazordVariationId && hasValidPrice,
      ),
      warnings: [
        ...warnings,
        ...(!parent.magazordProductId ? ['MAGAZORD_PRODUCT_ID_MISSING'] : []),
        ...(!variation.magazordVariationId ? ['MAGAZORD_VARIATION_ID_MISSING'] : []),
      ],
      lastError: latest?.error,
    };
  }
}
