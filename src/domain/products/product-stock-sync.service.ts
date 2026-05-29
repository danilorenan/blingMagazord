import { Injectable } from '@nestjs/common';
import { ProductMapping, ProductVariationMapping } from '@prisma/client';
import { NotFoundDomainError } from '../../common/errors/domain-errors';
import { MagazordProductStocksClient } from '../../integrations/magazord/products/magazord-product-stocks.client';
import { BlingStockToCanonicalMapper } from '../../mappers/bling/bling-stock-to-canonical.mapper';
import { CanonicalStockToMagazordStockMapper } from '../../mappers/magazord/canonical-stock-to-magazord-stock.mapper';
import { IdempotencyService } from '../idempotency/idempotency.service';
import { SyncLogService } from '../sync/sync-log.service';
import { ProductMappingService } from './product-mapping.service';
import { calculateStockSourceHash, compareStockValues } from './product-stock-normalization';
import {
  ProductStockExternalSyncError,
  ProductStockParentNotSyncedError,
  ProductStockSyncNotReadyError,
  ProductStockVariationNotSyncedError,
} from './product-stock.errors';
import { ProductStockHistoryService } from './product-stock-history.service';
import {
  ProductStockPreparationResult,
  ProductStockSyncOptions,
  ProductStockSyncResult,
} from './product-stock-sync.types';
import { ProductVariationMappingService } from './product-variation-mapping.service';

const IDEMPOTENCY_SCOPE = 'PRODUCT_STOCK_SYNC';

@Injectable()
export class ProductStockSyncService {
  private readonly blingMapper = new BlingStockToCanonicalMapper();
  private readonly magazordMapper = new CanonicalStockToMagazordStockMapper();

  constructor(
    private readonly productMappings: ProductMappingService,
    private readonly variationMappings: ProductVariationMappingService,
    private readonly history: ProductStockHistoryService,
    private readonly magazordStocks: MagazordProductStocksClient,
    private readonly idempotency: IdempotencyService,
    private readonly syncLogs: SyncLogService,
  ) {}

  async prepareStockFromBlingProduct(
    accountId: string,
    rawBlingProduct: unknown,
  ): Promise<ProductStockPreparationResult> {
    const mapped = this.blingMapper.mapProductStock(accountId, rawBlingProduct);
    return this.prepareStockForSku(accountId, mapped.stock, mapped.warnings);
  }

  async prepareStockForSku(
    accountId: string,
    canonicalStock: ReturnType<BlingStockToCanonicalMapper['mapProductStock']>['stock'],
    warnings: string[] = [],
  ): Promise<ProductStockPreparationResult> {
    const mapping = canonicalStock.variationSku
      ? await this.variationMappings.findByVariationSku(accountId, canonicalStock.variationSku)
      : await this.productMappings.findBySku(accountId, canonicalStock.sku);
    const productMapping = canonicalStock.variationSku
      ? mapping && 'parentSku' in mapping
        ? await this.productMappings.findBySku(accountId, mapping.parentSku)
        : null
      : mapping;
    const sourceHash = calculateStockSourceHash(canonicalStock);
    return {
      sku: canonicalStock.sku,
      variationSku: canonicalStock.variationSku,
      productMappingId: productMapping?.id,
      variationMappingId: canonicalStock.variationSku ? mapping?.id : undefined,
      quantity: canonicalStock.quantity,
      reservedQuantity: canonicalStock.reservedQuantity ?? null,
      availableQuantity: canonicalStock.availableQuantity ?? null,
      warehouseId: canonicalStock.warehouseId ?? null,
      sourceHash,
      readyForStockSync: Boolean(
        canonicalStock.variationSku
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

  dryRunSyncProductStock(accountId: string, sku: string, options: ProductStockSyncOptions = {}) {
    return this.dryRun(accountId, sku, false, options);
  }

  syncProductStock(accountId: string, sku: string, options: ProductStockSyncOptions = {}) {
    return this.sync(accountId, sku, false, options);
  }

  dryRunSyncVariationStock(
    accountId: string,
    variationSku: string,
    options: ProductStockSyncOptions = {},
  ) {
    return this.dryRun(accountId, variationSku, true, options);
  }

  syncVariationStock(
    accountId: string,
    variationSku: string,
    options: ProductStockSyncOptions = {},
  ) {
    return this.sync(accountId, variationSku, true, options);
  }

  async getStockHistory(accountId: string, sku: string) {
    return this.history.listBySku(accountId, sku);
  }

  async validateReadyForStockSync(accountId: string, sku: string, isVariation = false) {
    const built = await this.buildPayloadForStock(accountId, sku, { isVariation });
    return {
      ready: built.ready,
      missingRequirements: built.missingRequirements,
      warnings: built.warnings,
    };
  }

  async buildPayloadForStock(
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
    if (!raw) throw new ProductStockSyncNotReadyError(['RAW_BLING_PAYLOAD_MISSING']);

    const mapped = variationMapping
      ? this.blingMapper.mapVariationStock(accountId, variationMapping.parentSku, raw)
      : this.blingMapper.mapProductStock(accountId, raw);
    const stock = mapped.stock;
    const payloadResult = this.magazordMapper.map(stock, productMapping, variationMapping);
    const sourceHash = calculateStockSourceHash(stock);
    const targetHash = calculateStockSourceHash(payloadResult.payload);
    const latest = await this.history.findLatest(accountId, stock.sku);
    const unchanged = Boolean(
      latest?.targetHash === targetHash ||
      (latest &&
        compareStockValues(Number(latest.newStock), stock.quantity) &&
        compareStockValues(
          latest.availableStock ? Number(latest.availableStock) : null,
          stock.availableQuantity ?? null,
        )),
    );
    const missingRequirements = [...payloadResult.missingRequirements];
    return {
      stock,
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
    options: ProductStockSyncOptions,
  ): Promise<ProductStockSyncResult> {
    void options;
    const startedAt = Date.now();
    const built = await this.buildPayloadForStock(accountId, sku, { isVariation });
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
    options: ProductStockSyncOptions,
  ): Promise<ProductStockSyncResult> {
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
      const built = await this.buildPayloadForStock(accountId, sku, { isVariation });
      if (!built.productMapping.magazordProductId) throw new ProductStockParentNotSyncedError();
      if (isVariation && !built.variationMapping?.magazordVariationId) {
        throw new ProductStockVariationNotSyncedError();
      }
      if (!built.ready) throw new ProductStockSyncNotReadyError(built.missingRequirements);

      if (!options.force && built.unchanged) {
        await this.createHistory(built, 'SKIPPED', 'SKIPPED');
        await this.syncLogs.logInfo({
          accountId,
          entity: isVariation ? 'ProductVariationMapping' : 'ProductMapping',
          entityId: built.variationMapping?.id ?? built.productMapping.id,
          action: 'product_stock_sync_skipped',
          direction: 'BLING_TO_MAGAZORD',
          message: 'Product stock sync skipped because stock did not change',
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

      const response = await this.magazordStocks.upsertStock(accountId, built.payload);
      await this.createHistory(built, 'UPDATED', 'SYNCED', response.rawPayload);
      await this.syncLogs.logSuccess({
        accountId,
        entity: isVariation ? 'ProductVariationMapping' : 'ProductMapping',
        entityId: built.variationMapping?.id ?? built.productMapping.id,
        action: 'product_stock_sync_succeeded',
        direction: 'BLING_TO_MAGAZORD',
        message: 'Product stock synchronized to Magazord',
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
        action: 'product_stock_sync_failed',
        direction: 'BLING_TO_MAGAZORD',
        message: error instanceof Error ? error.message : 'Product stock sync failed',
        errorCode: error instanceof Error ? error.name : 'UNKNOWN_ERROR',
        retryable: error instanceof ProductStockExternalSyncError,
      });
      throw error;
    }
  }

  private createHistory(
    built: Awaited<ReturnType<ProductStockSyncService['buildPayloadForStock']>>,
    action: string,
    status: 'SYNCED' | 'SKIPPED' | 'ERROR',
    rawPayload?: unknown,
  ) {
    return this.history.create({
      accountId: built.stock.accountId,
      sku: built.stock.sku,
      productMappingId: built.productMapping.id,
      variationMappingId: built.variationMapping?.id,
      oldStock: built.latest?.newStock ? Number(built.latest.newStock) : null,
      newStock: built.stock.quantity,
      reservedStock: built.stock.reservedQuantity ?? null,
      availableStock: built.stock.availableQuantity ?? null,
      warehouseId: built.stock.warehouseId ?? null,
      warehouseName: built.stock.warehouseName ?? null,
      status,
      action,
      sourceHash: built.sourceHash,
      targetHash: built.targetHash,
      rawPayload,
    });
  }

  private toResult(
    built: Awaited<ReturnType<ProductStockSyncService['buildPayloadForStock']>>,
    action: ProductStockSyncResult['action'],
    status: string,
    durationMs: number,
  ): ProductStockSyncResult {
    return {
      sku: built.stock.sku,
      isVariation: Boolean(built.stock.variationSku),
      productMappingId: built.productMapping.id,
      variationMappingId: built.variationMapping?.id,
      magazordProductId: built.productMapping.magazordProductId,
      magazordVariationId: built.variationMapping?.magazordVariationId,
      oldStock: built.latest?.newStock ? Number(built.latest.newStock) : null,
      newStock: built.stock.quantity,
      availableStock: built.stock.availableQuantity ?? null,
      warehouseId: built.stock.warehouseId ?? null,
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
