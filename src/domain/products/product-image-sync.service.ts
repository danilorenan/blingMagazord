import { Injectable } from '@nestjs/common';
import { NotFoundDomainError } from '../../common/errors/domain-errors';
import { MagazordProductImagesClient } from '../../integrations/magazord/products/magazord-product-images.client';
import { CanonicalImageToMagazordImageMapper } from '../../mappers/magazord/canonical-image-to-magazord-image.mapper';
import { IdempotencyService } from '../idempotency/idempotency.service';
import { SyncLogService } from '../sync/sync-log.service';
import {
  calculateImageSourceHash,
  sanitizeImageUrlForLogs,
  validateImageUrl,
} from './product-image-normalization';
import {
  ProductImageExternalSyncError,
  ProductImageInvalidUrlError,
  ProductImageParentNotSyncedError,
  ProductImageSyncNotReadyError,
} from './product-image.errors';
import { ProductImageMappingService } from './product-image-mapping.service';
import { ProductImageSyncOptions, ProductImageSyncResult } from './product-image-sync.types';
import { ProductMappingService } from './product-mapping.service';
import { ProductVariationMappingService } from './product-variation-mapping.service';

const IDEMPOTENCY_SCOPE = 'PRODUCT_IMAGE_SYNC';

@Injectable()
export class ProductImageSyncService {
  private readonly mapper = new CanonicalImageToMagazordImageMapper();

  constructor(
    private readonly productMappings: ProductMappingService,
    private readonly imageMappings: ProductImageMappingService,
    private readonly variationMappings: ProductVariationMappingService,
    private readonly magazordImages: MagazordProductImagesClient,
    private readonly idempotency: IdempotencyService,
    private readonly syncLogs: SyncLogService,
  ) {}

  async dryRunSyncImages(
    accountId: string,
    parentSku: string,
    options: ProductImageSyncOptions = {},
  ): Promise<ProductImageSyncResult[]> {
    const parent = await this.productMappings.findBySku(accountId, parentSku);
    if (!parent) throw new NotFoundDomainError('Product mapping not found');
    const images = await this.imageMappings.findByProductMapping(parent.id);
    return Promise.all(images.map((image) => this.dryRunSyncImage(accountId, image.id, options)));
  }

  async dryRunSyncImage(
    accountId: string,
    imageMappingId: string,
    options: ProductImageSyncOptions = {},
  ): Promise<ProductImageSyncResult> {
    void options;
    const startedAt = Date.now();
    const built = await this.buildPayloadForImage(accountId, imageMappingId);
    return {
      ...this.toResult(
        built,
        'DRY_RUN',
        built.ready ? 'READY' : 'NOT_READY',
        Date.now() - startedAt,
      ),
      payloadPreview: built.payload,
    };
  }

  async syncImages(
    accountId: string,
    parentSku: string,
    options: ProductImageSyncOptions = {},
  ): Promise<ProductImageSyncResult[]> {
    const parent = await this.productMappings.findBySku(accountId, parentSku);
    if (!parent) throw new NotFoundDomainError('Product mapping not found');
    const images = await this.imageMappings.findByProductMapping(parent.id);
    const results: ProductImageSyncResult[] = [];
    for (const image of images) {
      results.push(await this.syncImage(accountId, image.id, options));
    }
    return results;
  }

  async syncImage(
    accountId: string,
    imageMappingId: string,
    options: ProductImageSyncOptions = {},
  ): Promise<ProductImageSyncResult> {
    const startedAt = Date.now();
    const idempotencyKey = this.idempotency.buildKey({
      accountId,
      scope: IDEMPOTENCY_SCOPE,
      entity: 'ProductImageMapping',
      externalId: imageMappingId,
    });
    await this.idempotency.acquireLock({
      accountId,
      scope: IDEMPOTENCY_SCOPE,
      entity: 'ProductImageMapping',
      externalId: imageMappingId,
      metadata: { imageMappingId },
    });

    try {
      const built = await this.buildPayloadForImage(accountId, imageMappingId);
      if (!built.parentMapping.magazordProductId) throw new ProductImageParentNotSyncedError();
      if (!validateImageUrl(built.imageMapping.normalizedSourceUrl)) {
        throw new ProductImageInvalidUrlError();
      }
      if (!built.ready) throw new ProductImageSyncNotReadyError(built.missingRequirements);

      const targetHash = calculateImageSourceHash(built.payload);
      if (
        !options.force &&
        built.imageMapping.magazordImageId &&
        built.imageMapping.targetHash === targetHash
      ) {
        await this.imageMappings.markSkipped(built.imageMapping.id);
        await this.idempotency.markCompleted({
          accountId,
          scope: IDEMPOTENCY_SCOPE,
          key: idempotencyKey,
          metadata: { imageMappingId, action: 'SKIPPED' },
        });
        return this.toResult(built, 'SKIPPED', 'SKIPPED', Date.now() - startedAt);
      }

      const result = await this.magazordImages.upsertImage(
        accountId,
        built.parentMapping.magazordProductId,
        built.payload,
        { existingMagazordImageId: built.imageMapping.magazordImageId ?? undefined },
      );
      await this.imageMappings.markSyncedWithMagazordResult(built.imageMapping.id, {
        magazordImageId: result.magazordImageId,
        targetHash,
        rawMagazordPayload: result.response.rawPayload,
      });
      await this.syncLogs.logSuccess({
        accountId,
        entity: 'ProductImageMapping',
        entityId: built.imageMapping.id,
        action: 'product_image_sync_succeeded',
        direction: 'BLING_TO_MAGAZORD',
        message: 'Product image synchronized to Magazord',
        requestPayload: {
          imageMappingId,
          sourceUrl: sanitizeImageUrlForLogs(built.imageMapping.sourceUrl),
        },
        responsePayload: { action: result.action, magazordImageId: result.magazordImageId },
      });
      await this.idempotency.markCompleted({
        accountId,
        scope: IDEMPOTENCY_SCOPE,
        key: idempotencyKey,
        metadata: { imageMappingId, action: result.action },
      });
      return this.toResult(
        {
          ...built,
          imageMapping: { ...built.imageMapping, magazordImageId: result.magazordImageId },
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
        metadata: { imageMappingId, error: error instanceof Error ? error.name : 'UNKNOWN_ERROR' },
      });
      await this.syncLogs.logError({
        accountId,
        entity: 'ProductImageMapping',
        entityId: imageMappingId,
        action: 'product_image_sync_failed',
        direction: 'BLING_TO_MAGAZORD',
        message: error instanceof Error ? error.message : 'Product image sync failed',
        errorCode: error instanceof Error ? error.name : 'UNKNOWN_ERROR',
        retryable: error instanceof ProductImageExternalSyncError,
      });
      throw error;
    }
  }

  async buildPayloadForImage(accountId: string, imageMappingId: string) {
    const imageMapping = await this.imageMappings.findById(imageMappingId);
    if (imageMapping?.accountId !== accountId) {
      throw new NotFoundDomainError('Product image mapping not found');
    }
    const parentMapping = await this.productMappings.findById(imageMapping.productMappingId);
    if (!parentMapping) throw new NotFoundDomainError('Product mapping not found');
    const variationMapping = imageMapping.variationMappingId
      ? await this.variationMappings.findById(imageMapping.variationMappingId)
      : null;
    const mapped = this.mapper.map(imageMapping, parentMapping, variationMapping);
    const missingRequirements = [
      ...mapped.missingRequirements,
      ...(!validateImageUrl(imageMapping.normalizedSourceUrl) ? ['IMAGE_URL_INVALID'] : []),
    ];
    return {
      parentMapping,
      imageMapping,
      variationMapping,
      payload: mapped.payload,
      ready: missingRequirements.length === 0,
      warnings: Array.from(new Set(mapped.warnings)),
      missingRequirements: Array.from(new Set(missingRequirements)),
    };
  }

  private toResult(
    built: Awaited<ReturnType<ProductImageSyncService['buildPayloadForImage']>>,
    action: ProductImageSyncResult['action'],
    status: string,
    durationMs: number,
  ): ProductImageSyncResult {
    return {
      parentSku: built.parentMapping.sku,
      imageMappingId: built.imageMapping.id,
      productMappingId: built.parentMapping.id,
      variationMappingId: built.imageMapping.variationMappingId,
      magazordProductId: built.parentMapping.magazordProductId,
      magazordVariationId: built.variationMapping?.magazordVariationId,
      magazordImageId: built.imageMapping.magazordImageId,
      sourceUrl: built.imageMapping.sourceUrl,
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
