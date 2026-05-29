import { Injectable } from '@nestjs/common';
import { AttributeMapping } from '@prisma/client';
import { NotFoundDomainError } from '../../common/errors/domain-errors';
import { AttributeMappingService } from '../catalog/attribute-mapping.service';
import { IdempotencyService } from '../idempotency/idempotency.service';
import { SyncLogService } from '../sync/sync-log.service';
import { MagazordProductVariationsClient } from '../../integrations/magazord/products/magazord-product-variations.client';
import { BlingProductToCanonicalMapper } from '../../mappers/bling/bling-product-to-canonical.mapper';
import { BlingVariationToCanonicalMapper } from '../../mappers/bling/bling-variation-to-canonical.mapper';
import { CanonicalVariationToMagazordVariationMapper } from '../../mappers/magazord/canonical-variation-to-magazord-variation.mapper';
import { calculateVariationSourceHash } from './product-variation-normalization';
import { ProductMappingService } from './product-mapping.service';
import {
  ProductVariationExternalSyncError,
  ProductVariationParentNotSyncedError,
  ProductVariationSyncNotReadyError,
} from './product-variation.errors';
import { ProductVariationMappingService } from './product-variation-mapping.service';
import {
  ProductVariationSyncOptions,
  ProductVariationSyncResult,
} from './product-variation-sync.types';

const IDEMPOTENCY_SCOPE = 'PRODUCT_VARIATION_SYNC';

@Injectable()
export class ProductVariationSyncService {
  private readonly productMapper = new BlingProductToCanonicalMapper();
  private readonly variationMapper = new BlingVariationToCanonicalMapper();
  private readonly magazordMapper = new CanonicalVariationToMagazordVariationMapper();

  constructor(
    private readonly productMappings: ProductMappingService,
    private readonly variationMappings: ProductVariationMappingService,
    private readonly attributes: AttributeMappingService,
    private readonly magazordVariations: MagazordProductVariationsClient,
    private readonly idempotency: IdempotencyService,
    private readonly syncLogs: SyncLogService,
  ) {}

  async dryRunSyncVariations(
    accountId: string,
    parentSku: string,
    options: ProductVariationSyncOptions = {},
  ) {
    const parent = await this.productMappings.findBySku(accountId, parentSku);
    if (!parent) throw new NotFoundDomainError('Product mapping not found');
    const variations = await this.variationMappings.listByProductMapping(parent.id);
    return Promise.all(
      variations.map((variation) =>
        this.dryRunSyncVariation(accountId, variation.variationSku, options),
      ),
    );
  }

  async dryRunSyncVariation(
    accountId: string,
    variationSku: string,
    options: ProductVariationSyncOptions = {},
  ): Promise<ProductVariationSyncResult> {
    const startedAt = Date.now();
    const built = await this.buildPayloadForVariation(accountId, variationSku, options);
    return {
      parentSku: built.variationMapping.parentSku,
      variationSku: built.variationMapping.variationSku,
      productMappingId: built.parentMapping.id,
      variationMappingId: built.variationMapping.id,
      blingVariationId: built.variationMapping.blingVariationId,
      magazordProductId: built.parentMapping.magazordProductId,
      magazordVariationId: built.variationMapping.magazordVariationId,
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

  async syncVariations(
    accountId: string,
    parentSku: string,
    options: ProductVariationSyncOptions = {},
  ) {
    const parent = await this.productMappings.findBySku(accountId, parentSku);
    if (!parent) throw new NotFoundDomainError('Product mapping not found');
    const variations = await this.variationMappings.listByProductMapping(parent.id);
    const results: ProductVariationSyncResult[] = [];
    for (const variation of variations) {
      results.push(await this.syncVariation(accountId, variation.variationSku, options));
    }
    return results;
  }

  async syncVariation(
    accountId: string,
    variationSku: string,
    options: ProductVariationSyncOptions = {},
  ): Promise<ProductVariationSyncResult> {
    const startedAt = Date.now();
    const idempotencyKey = this.idempotency.buildKey({
      accountId,
      scope: IDEMPOTENCY_SCOPE,
      entity: 'ProductVariationMapping',
      externalId: variationSku,
    });
    await this.idempotency.acquireLock({
      accountId,
      scope: IDEMPOTENCY_SCOPE,
      entity: 'ProductVariationMapping',
      externalId: variationSku,
      metadata: { variationSku },
    });

    try {
      const built = await this.buildPayloadForVariation(accountId, variationSku, options);
      if (!built.parentMapping.magazordProductId) {
        throw new ProductVariationParentNotSyncedError();
      }
      if (!built.ready) throw new ProductVariationSyncNotReadyError(built.missingRequirements);

      const targetHash = calculateVariationSourceHash(built.payload);
      if (
        !options.force &&
        built.variationMapping.magazordVariationId &&
        built.variationMapping.targetHash === targetHash
      ) {
        await this.variationMappings.markSkipped(built.variationMapping.id);
        await this.idempotency.markCompleted({
          accountId,
          scope: IDEMPOTENCY_SCOPE,
          key: idempotencyKey,
          metadata: { variationSku, action: 'SKIPPED' },
        });
        return this.toResult(built, 'SKIPPED', 'SKIPPED', Date.now() - startedAt);
      }

      const result = await this.magazordVariations.upsertVariation(
        accountId,
        built.parentMapping.magazordProductId,
        built.payload,
        { existingMagazordVariationId: built.variationMapping.magazordVariationId ?? undefined },
      );

      await this.variationMappings.markSyncedWithMagazordResult(built.variationMapping.id, {
        magazordVariationId: result.magazordVariationId,
        targetHash,
        rawMagazordPayload: result.response.rawPayload,
      });
      await this.syncLogs.logSuccess({
        accountId,
        entity: 'ProductVariationMapping',
        entityId: built.variationMapping.id,
        action: 'product_variation_sync_succeeded',
        direction: 'BLING_TO_MAGAZORD',
        message: 'Product variation synchronized to Magazord',
        requestPayload: { variationSku, payload: built.payload },
        responsePayload: { action: result.action, magazordVariationId: result.magazordVariationId },
      });
      await this.idempotency.markCompleted({
        accountId,
        scope: IDEMPOTENCY_SCOPE,
        key: idempotencyKey,
        metadata: { variationSku, action: result.action },
      });
      return this.toResult(
        {
          ...built,
          variationMapping: {
            ...built.variationMapping,
            magazordVariationId: result.magazordVariationId,
          },
        },
        result.action,
        'SYNCED',
        Date.now() - startedAt,
      );
    } catch (error) {
      await this.idempotency.markFailed({
        accountId,
        scope: IDEMPOTENCY_SCOPE,
        key: idempotencyKey,
        metadata: { variationSku, error: error instanceof Error ? error.name : 'UNKNOWN_ERROR' },
      });
      await this.syncLogs.logError({
        accountId,
        entity: 'ProductVariationMapping',
        entityId: variationSku,
        action: 'product_variation_sync_failed',
        direction: 'BLING_TO_MAGAZORD',
        message: error instanceof Error ? error.message : 'Product variation sync failed',
        errorCode: error instanceof Error ? error.name : 'UNKNOWN_ERROR',
        retryable: error instanceof ProductVariationExternalSyncError,
      });
      throw error;
    }
  }

  async validateReadyForVariationSync(
    accountId: string,
    variationSku: string,
    options: ProductVariationSyncOptions = {},
  ) {
    const built = await this.buildPayloadForVariation(accountId, variationSku, options);
    return {
      ready: built.ready,
      missingRequirements: built.missingRequirements,
      warnings: built.warnings,
    };
  }

  async buildPayloadForVariation(
    accountId: string,
    variationSku: string,
    options: ProductVariationSyncOptions = {},
  ) {
    const variationMapping = await this.variationMappings.findByVariationSku(
      accountId,
      variationSku,
    );
    if (!variationMapping) throw new NotFoundDomainError('Product variation mapping not found');
    const parentMapping = await this.productMappings.findBySku(
      accountId,
      variationMapping.parentSku,
    );
    if (!parentMapping) throw new NotFoundDomainError('Product mapping not found');
    if (!parentMapping.rawBlingPayload || !variationMapping.rawBlingPayload) {
      throw new ProductVariationSyncNotReadyError(['RAW_BLING_PAYLOAD_MISSING']);
    }

    const { product } = this.productMapper.mapProduct(accountId, parentMapping.rawBlingPayload);
    const {
      variation,
      attributes: normalizedAttributes,
      warnings: mapperWarnings,
    } = this.variationMapper.mapVariation(accountId, product, variationMapping.rawBlingPayload);
    const attributeMappings: AttributeMapping[] = [];
    for (const attribute of normalizedAttributes) {
      const mapping = await this.attributes.findByNormalizedName(
        accountId,
        attribute.normalizedName,
      );
      if (mapping) attributeMappings.push(mapping);
    }
    const mapped = this.magazordMapper.map(
      variation,
      parentMapping,
      variationMapping,
      attributeMappings,
      options,
    );
    const missingRequirements = [
      ...mapped.missingRequirements,
      ...(!parentMapping.magazordProductId ? ['PARENT_MAGAZORD_PRODUCT_ID_MISSING'] : []),
    ];
    return {
      parentMapping,
      variationMapping,
      variation,
      payload: mapped.payload,
      ready: missingRequirements.length === 0,
      warnings: Array.from(new Set([...mapperWarnings, ...mapped.warnings])),
      missingRequirements: Array.from(new Set(missingRequirements)),
    };
  }

  private toResult(
    built: Awaited<ReturnType<ProductVariationSyncService['buildPayloadForVariation']>>,
    action: ProductVariationSyncResult['action'],
    status: string,
    durationMs: number,
  ): ProductVariationSyncResult {
    return {
      parentSku: built.variationMapping.parentSku,
      variationSku: built.variationMapping.variationSku,
      productMappingId: built.parentMapping.id,
      variationMappingId: built.variationMapping.id,
      blingVariationId: built.variationMapping.blingVariationId,
      magazordProductId: built.parentMapping.magazordProductId,
      magazordVariationId: built.variationMapping.magazordVariationId,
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
