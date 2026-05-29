import { Injectable } from '@nestjs/common';
import { Prisma, ProductImageMapping, SyncStatus } from '@prisma/client';
import { DatabaseService } from '../../database/database.service';
import { toOptionalPrismaJson } from '../../database/prisma-json';
import { CanonicalProductImage } from './canonical-product.schema';
import { calculateImageSourceHash } from './product-image-normalization';

export interface ProductImageListFilters {
  status?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

@Injectable()
export class ProductImageMappingService {
  constructor(private readonly database: DatabaseService) {}

  async upsertFromCanonicalImage(
    accountId: string,
    productMappingId: string,
    canonicalImage: CanonicalProductImage,
    variationMappingId?: string,
  ): Promise<ProductImageMapping> {
    const existing = await this.findByNormalizedSourceUrl(
      accountId,
      productMappingId,
      canonicalImage.normalizedUrl,
    );
    const sourceHash = calculateImageSourceHash({
      normalizedUrl: canonicalImage.normalizedUrl,
      parentSku: canonicalImage.parentSku,
      variationSku: canonicalImage.variationSku,
      position: canonicalImage.position,
      isPrimary: canonicalImage.isPrimary,
      altText: canonicalImage.altText,
      mimeType: canonicalImage.mimeType,
      fileExtension: canonicalImage.fileExtension,
    });

    return this.database.productImageMapping.upsert({
      where: {
        accountId_productMappingId_normalizedSourceUrl: {
          accountId,
          productMappingId,
          normalizedSourceUrl: canonicalImage.normalizedUrl,
        },
      },
      create: {
        accountId,
        productMappingId,
        variationMappingId,
        blingImageId: canonicalImage.externalId,
        sourceUrl: canonicalImage.url,
        normalizedSourceUrl: canonicalImage.normalizedUrl,
        sourceHash,
        position: canonicalImage.position,
        isPrimary: canonicalImage.isPrimary,
        altText: canonicalImage.altText,
        mimeType: canonicalImage.mimeType,
        fileExtension: canonicalImage.fileExtension,
        width: canonicalImage.width,
        height: canonicalImage.height,
        sizeBytes: canonicalImage.sizeBytes,
        syncStatus: 'PENDING',
        rawBlingPayload: toOptionalPrismaJson(canonicalImage.rawPayload),
      },
      update: {
        variationMappingId,
        blingImageId: canonicalImage.externalId,
        sourceUrl: canonicalImage.url,
        sourceHash,
        position: canonicalImage.position,
        isPrimary: canonicalImage.isPrimary,
        altText: canonicalImage.altText,
        mimeType: canonicalImage.mimeType,
        fileExtension: canonicalImage.fileExtension,
        width: canonicalImage.width,
        height: canonicalImage.height,
        sizeBytes: canonicalImage.sizeBytes,
        syncStatus: existing?.sourceHash === sourceHash ? existing.syncStatus : 'PENDING',
        lastError: null,
        rawBlingPayload: toOptionalPrismaJson(canonicalImage.rawPayload),
      },
    });
  }

  findById(id: string): Promise<ProductImageMapping | null> {
    return this.database.productImageMapping.findUnique({ where: { id } });
  }

  findByProductMapping(
    productMappingId: string,
    filters: ProductImageListFilters = {},
  ): Promise<ProductImageMapping[]> {
    return this.database.productImageMapping.findMany({
      where: this.buildWhere({ productMappingId }, filters),
      orderBy: [{ position: 'asc' }, { updatedAt: 'desc' }],
      take: filters.limit ?? 100,
      skip: filters.offset ?? 0,
    });
  }

  findByVariationMapping(
    variationMappingId: string,
    filters: ProductImageListFilters = {},
  ): Promise<ProductImageMapping[]> {
    return this.database.productImageMapping.findMany({
      where: this.buildWhere({ variationMappingId }, filters),
      orderBy: [{ position: 'asc' }, { updatedAt: 'desc' }],
      take: filters.limit ?? 100,
      skip: filters.offset ?? 0,
    });
  }

  findByNormalizedSourceUrl(
    accountId: string,
    productMappingId: string,
    normalizedSourceUrl: string,
  ): Promise<ProductImageMapping | null> {
    return this.database.productImageMapping.findUnique({
      where: {
        accountId_productMappingId_normalizedSourceUrl: {
          accountId,
          productMappingId,
          normalizedSourceUrl,
        },
      },
    });
  }

  listByAccount(
    accountId: string,
    filters: ProductImageListFilters = {},
  ): Promise<ProductImageMapping[]> {
    return this.database.productImageMapping.findMany({
      where: this.buildWhere({ accountId }, filters),
      orderBy: [{ updatedAt: 'desc' }, { position: 'asc' }],
      take: filters.limit ?? 100,
      skip: filters.offset ?? 0,
    });
  }

  updateMagazordImageId(id: string, magazordImageId: string): Promise<ProductImageMapping> {
    return this.database.productImageMapping.update({ where: { id }, data: { magazordImageId } });
  }

  updateSourceHash(id: string, sourceHash: string): Promise<ProductImageMapping> {
    return this.database.productImageMapping.update({ where: { id }, data: { sourceHash } });
  }

  updateTargetHash(id: string, targetHash: string): Promise<ProductImageMapping> {
    return this.database.productImageMapping.update({ where: { id }, data: { targetHash } });
  }

  markSynced(id: string): Promise<ProductImageMapping> {
    return this.database.productImageMapping.update({
      where: { id },
      data: { syncStatus: 'SYNCED', lastSyncedAt: new Date(), lastError: null },
    });
  }

  markSkipped(id: string): Promise<ProductImageMapping> {
    return this.database.productImageMapping.update({
      where: { id },
      data: { syncStatus: 'SKIPPED', lastError: null },
    });
  }

  markError(id: string, error: string): Promise<ProductImageMapping> {
    return this.database.productImageMapping.update({
      where: { id },
      data: { syncStatus: 'ERROR', lastError: error.slice(0, 2000) },
    });
  }

  markSyncedWithMagazordResult(
    id: string,
    input: { magazordImageId: string; targetHash: string; rawMagazordPayload?: unknown },
  ): Promise<ProductImageMapping> {
    return this.database.productImageMapping.update({
      where: { id },
      data: {
        magazordImageId: input.magazordImageId,
        targetHash: input.targetHash,
        rawMagazordPayload: toOptionalPrismaJson(input.rawMagazordPayload),
        syncStatus: 'SYNCED',
        lastSyncedAt: new Date(),
        lastError: null,
      },
    });
  }

  private buildWhere(
    base: Prisma.ProductImageMappingWhereInput,
    filters: ProductImageListFilters,
  ): Prisma.ProductImageMappingWhereInput {
    return {
      ...base,
      ...(filters.status ? { syncStatus: filters.status as SyncStatus } : {}),
      ...(filters.search
        ? {
            OR: [
              { sourceUrl: { contains: filters.search, mode: 'insensitive' } },
              { blingImageId: { contains: filters.search, mode: 'insensitive' } },
              { magazordImageId: { contains: filters.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
  }
}
