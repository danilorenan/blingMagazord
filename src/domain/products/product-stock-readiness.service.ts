import { Injectable } from '@nestjs/common';
import { BlingStockToCanonicalMapper } from '../../mappers/bling/bling-stock-to-canonical.mapper';
import { ProductMappingService } from './product-mapping.service';
import { ProductStockHistoryService } from './product-stock-history.service';
import { ProductVariationMappingService } from './product-variation-mapping.service';

@Injectable()
export class ProductStockReadinessService {
  private readonly mapper = new BlingStockToCanonicalMapper();

  constructor(
    private readonly productMappings: ProductMappingService,
    private readonly variationMappings: ProductVariationMappingService,
    private readonly history: ProductStockHistoryService,
  ) {}

  async getProductStockReadiness(accountId: string, sku: string) {
    const mapping = await this.productMappings.findBySku(accountId, sku);
    const latest = await this.history.findLatest(accountId, sku);
    const warnings: string[] = [];
    let hasValidStock = false;
    if (mapping?.rawBlingPayload) {
      try {
        this.mapper.mapProductStock(accountId, mapping.rawBlingPayload);
        hasValidStock = true;
      } catch {
        warnings.push('STOCK_INVALID_OR_MISSING');
      }
    } else {
      warnings.push('RAW_BLING_PAYLOAD_MISSING');
    }

    return {
      sku,
      isVariation: false,
      hasProductMapping: Boolean(mapping),
      hasVariationMapping: false,
      hasMagazordProductId: Boolean(mapping?.magazordProductId),
      hasMagazordVariationId: false,
      hasValidStock,
      lastStockSynced: latest?.newStock ? Number(latest.newStock) : null,
      lastStockSyncAt: latest?.createdAt,
      readyForMagazordStockSync: Boolean(mapping?.magazordProductId && hasValidStock),
      warnings,
      lastError: latest?.error ?? mapping?.lastError ?? null,
    };
  }

  async getVariationStockReadiness(accountId: string, variationSku: string) {
    const variation = await this.variationMappings.findByVariationSku(accountId, variationSku);
    const productMapping = variation
      ? await this.productMappings.findBySku(accountId, variation.parentSku)
      : null;
    const latest = await this.history.findLatest(accountId, variationSku);
    const warnings: string[] = [];
    let hasValidStock = false;
    if (variation?.rawBlingPayload) {
      try {
        this.mapper.mapVariationStock(accountId, variation.parentSku, variation.rawBlingPayload);
        hasValidStock = true;
      } catch {
        warnings.push('STOCK_INVALID_OR_MISSING');
      }
    } else {
      warnings.push('RAW_BLING_PAYLOAD_MISSING');
    }

    return {
      sku: variationSku,
      isVariation: true,
      hasProductMapping: Boolean(productMapping),
      hasVariationMapping: Boolean(variation),
      hasMagazordProductId: Boolean(productMapping?.magazordProductId),
      hasMagazordVariationId: Boolean(variation?.magazordVariationId),
      hasValidStock,
      lastStockSynced: latest?.newStock ? Number(latest.newStock) : null,
      lastStockSyncAt: latest?.createdAt,
      readyForMagazordStockSync: Boolean(
        productMapping?.magazordProductId && variation?.magazordVariationId && hasValidStock,
      ),
      warnings,
      lastError: latest?.error ?? variation?.lastError ?? null,
    };
  }
}
