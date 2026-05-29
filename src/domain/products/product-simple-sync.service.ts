import { Injectable } from '@nestjs/common';
import { NotFoundDomainError } from '../../common/errors/domain-errors';
import { CatalogResolverService } from '../catalog/catalog-resolver.service';
import { IdempotencyService } from '../idempotency/idempotency.service';
import { SyncLogService } from '../sync/sync-log.service';
import { MagazordAuthService } from '../../integrations/magazord/auth/magazord-auth.service';
import { MagazordProductsClient } from '../../integrations/magazord/products/magazord-products.client';
import { CanonicalProductToMagazordSimpleProductMapper } from '../../mappers/magazord/canonical-product-to-magazord-simple-product.mapper';
import { BlingProductToCanonicalMapper } from '../../mappers/bling/bling-product-to-canonical.mapper';
import { calculateProductSourceHash } from './product-normalization';
import { ProductMappingService } from './product-mapping.service';
import {
  ProductSimpleSyncNotReadyError,
  ProductSimpleSyncExternalError,
} from './product-simple-sync.errors';
import { ProductSimpleSyncOptions, ProductSimpleSyncResult } from './product-simple-sync.types';

const IDEMPOTENCY_SCOPE = 'PRODUCT_SIMPLE_SYNC';

@Injectable()
export class ProductSimpleSyncService {
  private readonly blingMapper = new BlingProductToCanonicalMapper();
  private readonly magazordMapper = new CanonicalProductToMagazordSimpleProductMapper();

  constructor(
    private readonly productMappings: ProductMappingService,
    private readonly catalogResolver: CatalogResolverService,
    private readonly magazordAuth: MagazordAuthService,
    private readonly magazordProducts: MagazordProductsClient,
    private readonly idempotency: IdempotencyService,
    private readonly syncLogs: SyncLogService,
  ) {}

  async dryRunSyncSimpleProduct(
    accountId: string,
    sku: string,
    options: ProductSimpleSyncOptions = {},
  ): Promise<ProductSimpleSyncResult> {
    const startedAt = Date.now();
    const built = await this.buildPayloadForSku(accountId, sku, options);

    return {
      sku: built.mapping.sku,
      productMappingId: built.mapping.id,
      blingProductId: built.mapping.blingProductId,
      magazordProductId: built.mapping.magazordProductId,
      action: 'DRY_RUN',
      status: built.ready ? 'READY' : 'NOT_READY',
      ready: built.ready,
      warnings: built.warnings,
      errors: [],
      missingRequirements: built.missingRequirements,
      payloadPreview: built.payload,
      durationMs: Date.now() - startedAt,
    };
  }

  async syncSimpleProduct(
    accountId: string,
    sku: string,
    options: ProductSimpleSyncOptions = {},
  ): Promise<ProductSimpleSyncResult> {
    const startedAt = Date.now();
    const idempotencyKey = this.idempotency.buildKey({
      accountId,
      scope: IDEMPOTENCY_SCOPE,
      entity: 'ProductMapping',
      externalId: sku,
    });

    await this.idempotency.acquireLock({
      accountId,
      scope: IDEMPOTENCY_SCOPE,
      entity: 'ProductMapping',
      externalId: sku,
      metadata: { sku },
    });

    try {
      const built = await this.buildPayloadForSku(accountId, sku, options);
      if (!built.ready) {
        throw new ProductSimpleSyncNotReadyError(built.missingRequirements);
      }

      const targetHash = calculateProductSourceHash(built.payload);
      if (
        !options.force &&
        built.mapping.magazordProductId &&
        built.mapping.targetHash === targetHash
      ) {
        await this.productMappings.markSkipped(built.mapping.id);
        await this.syncLogs.logInfo({
          accountId,
          entity: 'ProductMapping',
          entityId: built.mapping.id,
          action: 'product_simple_sync_skipped',
          direction: 'BLING_TO_MAGAZORD',
          message: 'Simple product sync skipped because payload hash did not change',
          requestPayload: { sku },
          responsePayload: { targetHash },
        });
        await this.idempotency.markCompleted({
          accountId,
          scope: IDEMPOTENCY_SCOPE,
          key: idempotencyKey,
          metadata: { sku, action: 'SKIPPED' },
        });

        return {
          sku: built.mapping.sku,
          productMappingId: built.mapping.id,
          blingProductId: built.mapping.blingProductId,
          magazordProductId: built.mapping.magazordProductId,
          action: 'SKIPPED',
          status: 'SKIPPED',
          ready: true,
          warnings: built.warnings,
          errors: [],
          missingRequirements: [],
          durationMs: Date.now() - startedAt,
        };
      }

      const result = await this.magazordProducts.upsertSimpleProduct(accountId, built.payload, {
        existingMagazordProductId: built.mapping.magazordProductId ?? undefined,
      });

      await this.productMappings.markSyncedWithMagazordResult(built.mapping.id, {
        magazordProductId: result.magazordProductId,
        targetHash,
        rawMagazordPayload: result.response.rawPayload,
      });
      await this.syncLogs.logSuccess({
        accountId,
        entity: 'ProductMapping',
        entityId: built.mapping.id,
        action: 'product_simple_sync_succeeded',
        direction: 'BLING_TO_MAGAZORD',
        message: 'Simple product synchronized to Magazord',
        requestPayload: { sku, payload: built.payload },
        responsePayload: {
          action: result.action,
          magazordProductId: result.magazordProductId,
        },
      });
      await this.idempotency.markCompleted({
        accountId,
        scope: IDEMPOTENCY_SCOPE,
        key: idempotencyKey,
        metadata: { sku, action: result.action },
      });

      return {
        sku: built.mapping.sku,
        productMappingId: built.mapping.id,
        blingProductId: built.mapping.blingProductId,
        magazordProductId: result.magazordProductId,
        action: result.action,
        status: 'SYNCED',
        ready: true,
        warnings: built.warnings,
        errors: [],
        missingRequirements: [],
        durationMs: Date.now() - startedAt,
      };
    } catch (error) {
      await this.idempotency.markFailed({
        accountId,
        scope: IDEMPOTENCY_SCOPE,
        key: idempotencyKey,
        metadata: { sku, error: error instanceof Error ? error.name : 'UNKNOWN_ERROR' },
      });
      await this.syncLogs.logError({
        accountId,
        entity: 'ProductMapping',
        entityId: sku,
        action: 'product_simple_sync_failed',
        direction: 'BLING_TO_MAGAZORD',
        message: error instanceof Error ? error.message : 'Simple product sync failed',
        errorCode: error instanceof Error ? error.name : 'UNKNOWN_ERROR',
        retryable: error instanceof ProductSimpleSyncExternalError,
      });

      throw error;
    }
  }

  async validateReadyForSimpleSync(
    accountId: string,
    sku: string,
    options: ProductSimpleSyncOptions = {},
  ): Promise<{ ready: boolean; missingRequirements: string[]; warnings: string[] }> {
    const built = await this.buildPayloadForSku(accountId, sku, options);
    return {
      ready: built.ready,
      missingRequirements: built.missingRequirements,
      warnings: built.warnings,
    };
  }

  async buildPayloadForSku(accountId: string, sku: string, options: ProductSimpleSyncOptions = {}) {
    const mapping = await this.productMappings.findBySku(accountId, sku);
    if (!mapping) {
      throw new NotFoundDomainError('Product mapping not found');
    }
    if (!mapping.rawBlingPayload) {
      throw new ProductSimpleSyncNotReadyError(['RAW_BLING_PAYLOAD_MISSING']);
    }

    const accountReadiness = await this.magazordAuth.validateMagazordReadiness(accountId);
    const { product, warnings: mapperWarnings } = this.blingMapper.mapProduct(
      accountId,
      mapping.rawBlingPayload,
    );
    const [categoryResult, brandResult] = await Promise.all([
      this.catalogResolver.resolveCategoryForProduct(
        accountId,
        extractCategoryReference(mapping.rawBlingPayload, product.category),
      ),
      this.catalogResolver.resolveBrandForProduct(accountId, { name: product.brand }),
    ]);
    const mapped = this.magazordMapper.map(
      product,
      mapping,
      categoryResult.mapping,
      brandResult.mapping,
      options,
    );
    const missingRequirements = [
      ...mapped.missingRequirements,
      ...(!accountReadiness.readyForMagazordApi ? ['MAGAZORD_ACCOUNT_NOT_READY'] : []),
    ];
    const warnings = Array.from(
      new Set([...mapperWarnings, ...mapped.warnings, ...accountReadiness.warnings]),
    );

    return {
      mapping,
      product,
      payload: mapped.payload,
      ready: missingRequirements.length === 0,
      warnings,
      missingRequirements,
    };
  }
}

function extractCategoryReference(raw: unknown, categoryName: string | undefined) {
  const category = isRecord(raw) ? raw.categoria : undefined;
  if (isRecord(category)) {
    const id = category.id;
    return {
      blingCategoryId: typeof id === 'string' || typeof id === 'number' ? String(id) : undefined,
      name: categoryName,
      path: categoryName,
    };
  }

  return {
    name: categoryName,
    path: categoryName,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
