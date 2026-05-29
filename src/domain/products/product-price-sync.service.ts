import { Injectable } from '@nestjs/common';
import { ProductMapping, ProductVariationMapping } from '@prisma/client';
import { NotFoundDomainError } from '../../common/errors/domain-errors';
import { MagazordProductPricesClient } from '../../integrations/magazord/products/magazord-product-prices.client';
import { BlingPriceToCanonicalMapper } from '../../mappers/bling/bling-price-to-canonical.mapper';
import { CanonicalPriceToMagazordPriceMapper } from '../../mappers/magazord/canonical-price-to-magazord-price.mapper';
import { IdempotencyService } from '../idempotency/idempotency.service';
import { SyncLogService } from '../sync/sync-log.service';
import { ProductMappingService } from './product-mapping.service';
import { calculatePriceSourceHash, comparePriceValues } from './product-price-normalization';
import {
  ProductPriceExternalSyncError,
  ProductPriceParentNotSyncedError,
  ProductPriceSyncNotReadyError,
  ProductPriceVariationNotSyncedError,
} from './product-price.errors';
import { ProductPriceHistoryService } from './product-price-history.service';
import {
  ProductPricePreparationResult,
  ProductPriceSyncOptions,
  ProductPriceSyncResult,
} from './product-price-sync.types';
import { ProductVariationMappingService } from './product-variation-mapping.service';

const IDEMPOTENCY_SCOPE = 'PRODUCT_PRICE_SYNC';

@Injectable()
export class ProductPriceSyncService {
  private readonly blingMapper = new BlingPriceToCanonicalMapper();
  private readonly magazordMapper = new CanonicalPriceToMagazordPriceMapper();

  constructor(
    private readonly productMappings: ProductMappingService,
    private readonly variationMappings: ProductVariationMappingService,
    private readonly history: ProductPriceHistoryService,
    private readonly magazordPrices: MagazordProductPricesClient,
    private readonly idempotency: IdempotencyService,
    private readonly syncLogs: SyncLogService,
  ) {}

  async preparePriceFromBlingProduct(
    accountId: string,
    rawBlingProduct: unknown,
  ): Promise<ProductPricePreparationResult> {
    const mapped = this.blingMapper.mapProductPrice(accountId, rawBlingProduct);
    return this.preparePriceForSku(accountId, mapped.price, mapped.warnings);
  }

  async preparePriceForSku(
    accountId: string,
    canonicalPrice: ReturnType<BlingPriceToCanonicalMapper['mapProductPrice']>['price'],
    warnings: string[] = [],
  ): Promise<ProductPricePreparationResult> {
    const mapping = canonicalPrice.variationSku
      ? await this.variationMappings.findByVariationSku(accountId, canonicalPrice.variationSku)
      : await this.productMappings.findBySku(accountId, canonicalPrice.sku);
    const productMapping = canonicalPrice.variationSku
      ? await this.productMappings.findBySku(accountId, canonicalPrice.sku)
      : mapping;
    const sourceHash = calculatePriceSourceHash(canonicalPrice);
    return {
      sku: canonicalPrice.sku,
      variationSku: canonicalPrice.variationSku,
      productMappingId: productMapping?.id,
      variationMappingId: canonicalPrice.variationSku ? mapping?.id : undefined,
      price: canonicalPrice.price,
      promotionalPrice: canonicalPrice.promotionalPrice,
      costPrice: canonicalPrice.costPrice,
      currency: canonicalPrice.currency,
      sourceHash,
      readyForPriceSync: Boolean(
        canonicalPrice.variationSku
          ? productMapping &&
              mapping &&
              'magazordVariationId' in mapping &&
              mapping.magazordVariationId
          : productMapping &&
              'magazordProductId' in productMapping &&
              productMapping.magazordProductId,
      ),
      warnings,
      errors: [],
    };
  }

  dryRunSyncProductPrice(accountId: string, sku: string, options: ProductPriceSyncOptions = {}) {
    return this.dryRun(accountId, sku, false, options);
  }

  syncProductPrice(accountId: string, sku: string, options: ProductPriceSyncOptions = {}) {
    return this.sync(accountId, sku, false, options);
  }

  dryRunSyncVariationPrice(
    accountId: string,
    variationSku: string,
    options: ProductPriceSyncOptions = {},
  ) {
    return this.dryRun(accountId, variationSku, true, options);
  }

  syncVariationPrice(
    accountId: string,
    variationSku: string,
    options: ProductPriceSyncOptions = {},
  ) {
    return this.sync(accountId, variationSku, true, options);
  }

  async getPriceHistory(accountId: string, sku: string) {
    return this.history.listBySku(accountId, sku);
  }

  async validateReadyForPriceSync(accountId: string, sku: string, isVariation = false) {
    const built = await this.buildPayloadForPrice(accountId, sku, { isVariation });
    return {
      ready: built.ready,
      missingRequirements: built.missingRequirements,
      warnings: built.warnings,
    };
  }

  async buildPayloadForPrice(
    accountId: string,
    sku: string,
    options: { isVariation?: boolean } = {},
  ) {
    const isVariation = options.isVariation ?? false;
    let productMapping: ProductMapping | null;
    let variationMapping: ProductVariationMapping | null = null;
    let raw: unknown;
    if (isVariation) {
      variationMapping = await this.variationMappings.findByVariationSku(accountId, sku);
      if (!variationMapping) throw new NotFoundDomainError('Product variation mapping not found');
      productMapping = await this.productMappings.findBySku(accountId, variationMapping.parentSku);
      raw = variationMapping.rawBlingPayload;
    } else {
      productMapping = await this.productMappings.findBySku(accountId, sku);
      raw = productMapping?.rawBlingPayload;
    }
    if (!productMapping) throw new NotFoundDomainError('Product mapping not found');
    if (!raw) throw new ProductPriceSyncNotReadyError(['RAW_BLING_PAYLOAD_MISSING']);

    const parentPrice =
      variationMapping && productMapping.rawBlingPayload
        ? this.blingMapper.mapProductPrice(accountId, productMapping.rawBlingPayload).price
        : undefined;
    const mapped = variationMapping
      ? this.blingMapper.mapVariationPrice(accountId, variationMapping.parentSku, raw, parentPrice)
      : this.blingMapper.mapProductPrice(accountId, raw);
    const price = mapped.price;
    const payloadResult = this.magazordMapper.map(price, productMapping, variationMapping);
    const sourceHash = calculatePriceSourceHash(price);
    const targetHash = calculatePriceSourceHash(payloadResult.payload);
    const latest = await this.history.findLatest(accountId, price.sku);
    const unchanged = Boolean(
      latest?.targetHash === targetHash ||
      (latest &&
        comparePriceValues(Number(latest.newPrice), price.price) &&
        comparePriceValues(
          latest.newPromotionalPrice ? Number(latest.newPromotionalPrice) : null,
          price.promotionalPrice ?? null,
        )),
    );
    const missingRequirements = [...payloadResult.missingRequirements];
    return {
      price,
      productMapping,
      variationMapping,
      payload: payloadResult.payload,
      sourceHash,
      targetHash,
      latest,
      unchanged,
      ready: missingRequirements.length === 0,
      warnings: Array.from(new Set([...mapped.warnings, ...payloadResult.warnings])),
      missingRequirements,
    };
  }

  private async dryRun(
    accountId: string,
    sku: string,
    isVariation: boolean,
    options: ProductPriceSyncOptions,
  ): Promise<ProductPriceSyncResult> {
    void options;
    const startedAt = Date.now();
    const built = await this.buildPayloadForPrice(accountId, sku, { isVariation });
    return {
      ...this.toResult(
        built,
        built.unchanged ? 'SKIPPED' : 'DRY_RUN',
        built.ready ? 'READY' : 'NOT_READY',
        Date.now() - startedAt,
      ),
      payloadPreview: built.payload,
    };
  }

  private async sync(
    accountId: string,
    sku: string,
    isVariation: boolean,
    options: ProductPriceSyncOptions,
  ): Promise<ProductPriceSyncResult> {
    const startedAt = Date.now();
    const idempotencyKey = this.idempotency.buildKey({
      accountId,
      scope: IDEMPOTENCY_SCOPE,
      entity: isVariation ? 'ProductVariationMapping' : 'ProductMapping',
      externalId: sku,
    });
    await this.idempotency.acquireLock({
      accountId,
      scope: IDEMPOTENCY_SCOPE,
      entity: isVariation ? 'ProductVariationMapping' : 'ProductMapping',
      externalId: sku,
      metadata: { sku, isVariation },
    });

    try {
      const built = await this.buildPayloadForPrice(accountId, sku, { isVariation });
      if (!built.productMapping.magazordProductId) throw new ProductPriceParentNotSyncedError();
      if (isVariation && !built.variationMapping?.magazordVariationId) {
        throw new ProductPriceVariationNotSyncedError();
      }
      if (!built.ready) throw new ProductPriceSyncNotReadyError(built.missingRequirements);

      if (!options.force && built.unchanged) {
        await this.createHistory(built, 'SKIPPED', 'SKIPPED');
        await this.syncLogs.logInfo({
          accountId,
          entity: isVariation ? 'ProductVariationMapping' : 'ProductMapping',
          entityId: built.variationMapping?.id ?? built.productMapping.id,
          action: 'product_price_sync_skipped',
          direction: 'BLING_TO_MAGAZORD',
          message: 'Product price sync skipped because price did not change',
          requestPayload: { sku, isVariation },
          responsePayload: { targetHash: built.targetHash },
        });
        await this.idempotency.markCompleted({
          accountId,
          scope: IDEMPOTENCY_SCOPE,
          key: idempotencyKey,
          metadata: { sku, isVariation, action: 'SKIPPED' },
        });
        return this.toResult(built, 'SKIPPED', 'SKIPPED', Date.now() - startedAt);
      }

      const response = await this.magazordPrices.upsertPrice(accountId, built.payload);
      await this.createHistory(built, 'UPDATED', 'SYNCED', response.rawPayload);
      await this.syncLogs.logSuccess({
        accountId,
        entity: isVariation ? 'ProductVariationMapping' : 'ProductMapping',
        entityId: built.variationMapping?.id ?? built.productMapping.id,
        action: 'product_price_sync_succeeded',
        direction: 'BLING_TO_MAGAZORD',
        message: 'Product price synchronized to Magazord',
        requestPayload: { sku, isVariation, payload: built.payload },
        responsePayload: response.rawPayload,
      });
      await this.idempotency.markCompleted({
        accountId,
        scope: IDEMPOTENCY_SCOPE,
        key: idempotencyKey,
        metadata: { sku, isVariation, action: 'UPDATED' },
      });
      return this.toResult(built, 'UPDATED', 'SYNCED', Date.now() - startedAt);
    } catch (error) {
      await this.idempotency.markFailed({
        accountId,
        scope: IDEMPOTENCY_SCOPE,
        key: idempotencyKey,
        metadata: {
          sku,
          isVariation,
          error: error instanceof Error ? error.name : 'UNKNOWN_ERROR',
        },
      });
      await this.syncLogs.logError({
        accountId,
        entity: isVariation ? 'ProductVariationMapping' : 'ProductMapping',
        entityId: sku,
        action: 'product_price_sync_failed',
        direction: 'BLING_TO_MAGAZORD',
        message: error instanceof Error ? error.message : 'Product price sync failed',
        errorCode: error instanceof Error ? error.name : 'UNKNOWN_ERROR',
        retryable: error instanceof ProductPriceExternalSyncError,
      });
      throw error;
    }
  }

  private createHistory(
    built: Awaited<ReturnType<ProductPriceSyncService['buildPayloadForPrice']>>,
    action: string,
    status: 'SYNCED' | 'SKIPPED' | 'ERROR',
    rawPayload?: unknown,
  ) {
    return this.history.create({
      accountId: built.price.accountId,
      sku: built.price.sku,
      productMappingId: built.productMapping.id,
      variationMappingId: built.variationMapping?.id,
      oldPrice: built.latest?.newPrice ? Number(built.latest.newPrice) : null,
      newPrice: built.price.price,
      oldPromotionalPrice: built.latest?.newPromotionalPrice
        ? Number(built.latest.newPromotionalPrice)
        : null,
      newPromotionalPrice: built.price.promotionalPrice ?? null,
      oldCostPrice: built.latest?.newCostPrice ? Number(built.latest.newCostPrice) : null,
      newCostPrice: built.price.costPrice ?? null,
      currency: built.price.currency,
      status,
      action,
      sourceHash: built.sourceHash,
      targetHash: built.targetHash,
      rawPayload,
    });
  }

  private toResult(
    built: Awaited<ReturnType<ProductPriceSyncService['buildPayloadForPrice']>>,
    action: ProductPriceSyncResult['action'],
    status: string,
    durationMs: number,
  ): ProductPriceSyncResult {
    return {
      sku: built.price.sku,
      isVariation: Boolean(built.price.variationSku),
      productMappingId: built.productMapping.id,
      variationMappingId: built.variationMapping?.id,
      magazordProductId: built.productMapping.magazordProductId,
      magazordVariationId: built.variationMapping?.magazordVariationId,
      oldPrice: built.latest?.newPrice ? Number(built.latest.newPrice) : null,
      newPrice: built.price.price,
      promotionalPrice: built.price.promotionalPrice ?? null,
      currency: built.price.currency,
      action,
      status,
      ready: built.ready,
      warnings: built.warnings,
      errors: [],
      missingRequirements: built.missingRequirements,
      durationMs,
    };
  }
}
