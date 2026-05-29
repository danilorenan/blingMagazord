import { Injectable } from '@nestjs/common';
import { Prisma, ProductMapping, ProductVariationMapping, SyncStatus } from '@prisma/client';
import { DatabaseService } from '../../database/database.service';
import { toOptionalPrismaJson } from '../../database/prisma-json';
import { CanonicalProductVariation } from './canonical-product.schema';
import {
  ProductManualMappingInvalidPayloadError,
  ProductManualMappingUnsafePayloadError,
} from './product.errors';
import { ProductVariationMappingConflictError } from './product-variation.errors';
import { calculateVariationSourceHash } from './product-variation-normalization';

export interface ProductVariationListFilters {
  status?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface ManualProductVariationMappingInput {
  variationSku: string;
  blingVariationId?: string;
  magazordVariationId?: string;
  magazordProductId?: string;
  source?: string;
  note?: string;
}

@Injectable()
export class ProductVariationMappingService {
  constructor(private readonly database: DatabaseService) {}

  async upsertFromCanonicalVariation(
    accountId: string,
    productMappingId: string,
    canonicalVariation: CanonicalProductVariation,
  ): Promise<ProductVariationMapping> {
    const existing = await this.findByVariationSku(accountId, canonicalVariation.sku);
    if (
      existing?.blingVariationId &&
      canonicalVariation.externalId &&
      existing.blingVariationId !== canonicalVariation.externalId
    ) {
      throw new ProductVariationMappingConflictError();
    }

    const sourceHash = calculateVariationSourceHash({
      externalId: canonicalVariation.externalId,
      parentSku: canonicalVariation.parentSku,
      sku: canonicalVariation.sku,
      name: canonicalVariation.name,
      attributes: canonicalVariation.attributes,
      price: canonicalVariation.price,
      costPrice: canonicalVariation.costPrice,
      stock: canonicalVariation.stock,
      ean: canonicalVariation.ean,
      ncm: canonicalVariation.ncm,
      cest: canonicalVariation.cest,
      weight: canonicalVariation.weight,
      dimensions: canonicalVariation.dimensions,
      active: canonicalVariation.active,
    });

    return this.database.productVariationMapping.upsert({
      where: { accountId_variationSku: { accountId, variationSku: canonicalVariation.sku } },
      create: {
        accountId,
        productMappingId,
        parentSku: canonicalVariation.parentSku,
        variationSku: canonicalVariation.sku,
        blingVariationId: canonicalVariation.externalId,
        attributes: toOptionalPrismaJson(canonicalVariation.attributes),
        syncStatus: 'PENDING',
        sourceHash,
        rawBlingPayload: toOptionalPrismaJson(canonicalVariation.rawPayload),
      },
      update: {
        productMappingId,
        parentSku: canonicalVariation.parentSku,
        blingVariationId: canonicalVariation.externalId,
        attributes: toOptionalPrismaJson(canonicalVariation.attributes),
        syncStatus: existing?.sourceHash === sourceHash ? existing.syncStatus : 'PENDING',
        lastError: null,
        sourceHash,
        rawBlingPayload: toOptionalPrismaJson(canonicalVariation.rawPayload),
      },
    });
  }

  async upsertManualVariationMapping(
    accountId: string,
    parent: ProductMapping,
    input: ManualProductVariationMappingInput,
  ): Promise<ProductVariationMapping> {
    const sanitizedInput = sanitizeManualVariationMappingInput(input);
    const metadata = buildManualVariationMappingMetadata(sanitizedInput);

    if (
      sanitizedInput.magazordProductId &&
      parent.magazordProductId !== sanitizedInput.magazordProductId
    ) {
      await this.database.productMapping.update({
        where: { id: parent.id },
        data: { magazordProductId: sanitizedInput.magazordProductId },
      });
    }

    return this.database.productVariationMapping.upsert({
      where: {
        accountId_variationSku: { accountId, variationSku: sanitizedInput.variationSku },
      },
      create: {
        accountId,
        productMappingId: parent.id,
        parentSku: parent.sku,
        variationSku: sanitizedInput.variationSku,
        blingVariationId: sanitizedInput.blingVariationId,
        magazordVariationId: sanitizedInput.magazordVariationId,
        syncStatus: 'SKIPPED',
        lastError: null,
        rawBlingPayload: sanitizedInput.blingVariationId
          ? toOptionalPrismaJson(metadata)
          : undefined,
        rawMagazordPayload: sanitizedInput.magazordVariationId
          ? toOptionalPrismaJson(metadata)
          : undefined,
      },
      update: {
        productMappingId: parent.id,
        parentSku: parent.sku,
        ...(sanitizedInput.blingVariationId !== undefined
          ? { blingVariationId: sanitizedInput.blingVariationId }
          : {}),
        ...(sanitizedInput.magazordVariationId !== undefined
          ? { magazordVariationId: sanitizedInput.magazordVariationId }
          : {}),
        syncStatus: 'SKIPPED',
        lastError: null,
        ...(sanitizedInput.blingVariationId !== undefined
          ? { rawBlingPayload: toOptionalPrismaJson(metadata) }
          : {}),
        ...(sanitizedInput.magazordVariationId !== undefined
          ? { rawMagazordPayload: toOptionalPrismaJson(metadata) }
          : {}),
      },
    });
  }

  findByVariationSku(
    accountId: string,
    variationSku: string,
  ): Promise<ProductVariationMapping | null> {
    return this.database.productVariationMapping.findUnique({
      where: { accountId_variationSku: { accountId, variationSku } },
    });
  }

  findById(id: string): Promise<ProductVariationMapping | null> {
    return this.database.productVariationMapping.findUnique({ where: { id } });
  }

  findByBlingVariationId(
    accountId: string,
    blingVariationId: string,
  ): Promise<ProductVariationMapping | null> {
    return this.database.productVariationMapping.findFirst({
      where: { accountId, blingVariationId },
    });
  }

  findByMagazordVariationId(
    accountId: string,
    magazordVariationId: string,
  ): Promise<ProductVariationMapping | null> {
    return this.database.productVariationMapping.findFirst({
      where: { accountId, magazordVariationId },
    });
  }

  listByProductMapping(
    productMappingId: string,
    filters: ProductVariationListFilters = {},
  ): Promise<ProductVariationMapping[]> {
    return this.database.productVariationMapping.findMany({
      where: this.buildWhere({ productMappingId }, filters),
      orderBy: [{ updatedAt: 'desc' }, { variationSku: 'asc' }],
      take: filters.limit ?? 100,
      skip: filters.offset ?? 0,
    });
  }

  listByAccount(
    accountId: string,
    filters: ProductVariationListFilters = {},
  ): Promise<ProductVariationMapping[]> {
    return this.database.productVariationMapping.findMany({
      where: this.buildWhere({ accountId }, filters),
      orderBy: [{ updatedAt: 'desc' }, { variationSku: 'asc' }],
      take: filters.limit ?? 100,
      skip: filters.offset ?? 0,
    });
  }

  updateMagazordVariationId(
    id: string,
    magazordVariationId: string,
  ): Promise<ProductVariationMapping> {
    return this.database.productVariationMapping.update({
      where: { id },
      data: { magazordVariationId },
    });
  }

  updateSourceHash(id: string, sourceHash: string): Promise<ProductVariationMapping> {
    return this.database.productVariationMapping.update({ where: { id }, data: { sourceHash } });
  }

  updateTargetHash(id: string, targetHash: string): Promise<ProductVariationMapping> {
    return this.database.productVariationMapping.update({ where: { id }, data: { targetHash } });
  }

  markSynced(id: string): Promise<ProductVariationMapping> {
    return this.database.productVariationMapping.update({
      where: { id },
      data: { syncStatus: 'SYNCED', lastSyncedAt: new Date(), lastError: null },
    });
  }

  markSkipped(id: string): Promise<ProductVariationMapping> {
    return this.database.productVariationMapping.update({
      where: { id },
      data: { syncStatus: 'SKIPPED', lastError: null },
    });
  }

  markError(id: string, error: string): Promise<ProductVariationMapping> {
    return this.database.productVariationMapping.update({
      where: { id },
      data: { syncStatus: 'ERROR', lastError: error.slice(0, 2000) },
    });
  }

  markSyncedWithMagazordResult(
    id: string,
    input: { magazordVariationId: string; targetHash: string; rawMagazordPayload?: unknown },
  ): Promise<ProductVariationMapping> {
    return this.database.productVariationMapping.update({
      where: { id },
      data: {
        magazordVariationId: input.magazordVariationId,
        targetHash: input.targetHash,
        rawMagazordPayload: toOptionalPrismaJson(input.rawMagazordPayload),
        syncStatus: 'SYNCED',
        lastSyncedAt: new Date(),
        lastError: null,
      },
    });
  }

  private buildWhere(
    base: Prisma.ProductVariationMappingWhereInput,
    filters: ProductVariationListFilters,
  ): Prisma.ProductVariationMappingWhereInput {
    return {
      ...base,
      ...(filters.status ? { syncStatus: filters.status as SyncStatus } : {}),
      ...(filters.search
        ? {
            OR: [
              { variationSku: { contains: filters.search, mode: 'insensitive' } },
              { blingVariationId: { contains: filters.search, mode: 'insensitive' } },
              { magazordVariationId: { contains: filters.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
  }
}

function sanitizeManualVariationMappingInput(
  input: ManualProductVariationMappingInput,
): Required<Pick<ManualProductVariationMappingInput, 'variationSku' | 'source'>> &
  Omit<ManualProductVariationMappingInput, 'variationSku' | 'source'> {
  const sanitized = {
    variationSku: sanitizeRequiredText(input.variationSku, 'variationSku', 128),
    blingVariationId: sanitizeOptionalText(input.blingVariationId, 'blingVariationId', 128),
    magazordVariationId: sanitizeOptionalText(
      input.magazordVariationId,
      'magazordVariationId',
      128,
    ),
    magazordProductId: sanitizeOptionalText(input.magazordProductId, 'magazordProductId', 128),
    source: sanitizeOptionalText(input.source, 'source', 80) ?? 'MANUAL_REAL_ORDER_PREP',
    note: sanitizeOptionalText(input.note, 'note', 500),
  };

  if (!sanitized.blingVariationId && !sanitized.magazordVariationId) {
    throw new ProductManualMappingInvalidPayloadError(
      'At least one external variation identifier is required',
    );
  }

  return sanitized;
}

function buildManualVariationMappingMetadata(input: ManualProductVariationMappingInput) {
  return {
    source: input.source ?? 'MANUAL_REAL_ORDER_PREP',
    note: input.note,
    manualMapping: true,
    externalWritesPerformed: false,
    writesPerformed: false,
  };
}

function sanitizeRequiredText(value: string | undefined, field: string, maxLength: number): string {
  const sanitized = sanitizeOptionalText(value, field, maxLength);
  if (!sanitized) {
    throw new ProductManualMappingInvalidPayloadError(`${field} is required`);
  }
  return sanitized;
}

function sanitizeOptionalText(
  value: string | undefined,
  field: string,
  maxLength: number,
): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  const sanitized = value.trim();
  if (!sanitized) {
    return undefined;
  }
  if (sanitized.length > maxLength) {
    throw new ProductManualMappingInvalidPayloadError(`${field} is too long`);
  }
  assertSafeManualMappingText(sanitized);
  return sanitized;
}

function assertSafeManualMappingText(value: string): void {
  const forbiddenPatterns = [
    /access_token/i,
    /refresh_token/i,
    /client_secret/i,
    /authorization/i,
    /bearer\s+[a-z0-9._-]+/i,
    /x-admin-api-key/i,
    /api[_ -]?key/i,
    /api[_ -]?secret/i,
    /admin_auth_api_key_hash/i,
    /encryption_key/i,
    /magazordApiToken/i,
    /magazordApiSecret/i,
    /password/i,
    /senha/i,
    /<\s*(xml|nfe|procNFe|NFe)/i,
  ];

  if (forbiddenPatterns.some((pattern) => pattern.test(value))) {
    throw new ProductManualMappingUnsafePayloadError();
  }
}
