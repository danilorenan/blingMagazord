import { Injectable } from '@nestjs/common';
import { Prisma, ProductMapping, SyncStatus } from '@prisma/client';
import { DatabaseService } from '../../database/database.service';
import { toOptionalPrismaJson } from '../../database/prisma-json';
import { CanonicalProduct } from './canonical-product.schema';
import {
  BlingProductMappingConflictError,
  ProductManualMappingInvalidPayloadError,
  ProductManualMappingUnsafePayloadError,
} from './product.errors';
import { calculateProductSourceHash } from './product-normalization';

export interface ProductMappingListFilters {
  status?: string;
  search?: string;
  ready?: boolean;
  limit?: number;
  offset?: number;
}

export interface ManualProductMappingInput {
  sku: string;
  blingProductId?: string;
  magazordProductId?: string;
  source?: string;
  note?: string;
}

@Injectable()
export class ProductMappingService {
  constructor(private readonly database: DatabaseService) {}

  async upsertFromCanonicalProduct(
    accountId: string,
    canonicalProduct: CanonicalProduct,
  ): Promise<ProductMapping> {
    const existing = await this.findBySku(accountId, canonicalProduct.sku);
    if (
      existing?.blingProductId &&
      canonicalProduct.externalId &&
      existing.blingProductId !== canonicalProduct.externalId
    ) {
      throw new BlingProductMappingConflictError();
    }

    const sourceHash = calculateProductSourceHash({
      externalId: canonicalProduct.externalId,
      sku: canonicalProduct.sku,
      name: canonicalProduct.name,
      description: canonicalProduct.description,
      shortDescription: canonicalProduct.shortDescription,
      type: canonicalProduct.type,
      active: canonicalProduct.active,
      brand: canonicalProduct.brand,
      category: canonicalProduct.category,
      price: canonicalProduct.price,
      promotionalPrice: canonicalProduct.promotionalPrice,
      costPrice: canonicalProduct.costPrice,
      stock: canonicalProduct.stock,
      ean: canonicalProduct.ean,
      ncm: canonicalProduct.ncm,
      cest: canonicalProduct.cest,
      weight: canonicalProduct.weight,
      dimensions: canonicalProduct.dimensions,
      unit: canonicalProduct.unit,
      images: canonicalProduct.images,
      variations: canonicalProduct.variations,
    });

    return this.database.productMapping.upsert({
      where: { accountId_sku: { accountId, sku: canonicalProduct.sku } },
      create: {
        accountId,
        sku: canonicalProduct.sku,
        blingProductId: canonicalProduct.externalId,
        productType: canonicalProduct.type,
        syncStatus: 'PENDING',
        sourceHash,
        rawBlingPayload: toOptionalPrismaJson(canonicalProduct.rawPayload),
      },
      update: {
        blingProductId: canonicalProduct.externalId,
        productType: canonicalProduct.type,
        syncStatus: existing?.sourceHash === sourceHash ? existing.syncStatus : 'PENDING',
        lastError: null,
        sourceHash,
        rawBlingPayload: toOptionalPrismaJson(canonicalProduct.rawPayload),
      },
    });
  }

  async upsertManualMapping(
    accountId: string,
    input: ManualProductMappingInput,
  ): Promise<ProductMapping> {
    const sanitizedInput = sanitizeManualProductMappingInput(input);
    const metadata = buildManualMappingMetadata(sanitizedInput);

    return this.database.productMapping.upsert({
      where: { accountId_sku: { accountId, sku: sanitizedInput.sku } },
      create: {
        accountId,
        sku: sanitizedInput.sku,
        blingProductId: sanitizedInput.blingProductId,
        magazordProductId: sanitizedInput.magazordProductId,
        syncStatus: 'SKIPPED',
        lastError: null,
        rawBlingPayload: sanitizedInput.blingProductId ? toOptionalPrismaJson(metadata) : undefined,
        rawMagazordPayload: sanitizedInput.magazordProductId
          ? toOptionalPrismaJson(metadata)
          : undefined,
      },
      update: {
        ...(sanitizedInput.blingProductId !== undefined
          ? { blingProductId: sanitizedInput.blingProductId }
          : {}),
        ...(sanitizedInput.magazordProductId !== undefined
          ? { magazordProductId: sanitizedInput.magazordProductId }
          : {}),
        syncStatus: 'SKIPPED',
        lastError: null,
        ...(sanitizedInput.blingProductId !== undefined
          ? { rawBlingPayload: toOptionalPrismaJson(metadata) }
          : {}),
        ...(sanitizedInput.magazordProductId !== undefined
          ? { rawMagazordPayload: toOptionalPrismaJson(metadata) }
          : {}),
      },
    });
  }

  findBySku(accountId: string, sku: string): Promise<ProductMapping | null> {
    return this.database.productMapping.findUnique({
      where: { accountId_sku: { accountId, sku } },
    });
  }

  findById(id: string): Promise<ProductMapping | null> {
    return this.database.productMapping.findUnique({ where: { id } });
  }

  findByBlingProductId(accountId: string, blingProductId: string): Promise<ProductMapping | null> {
    return this.database.productMapping.findFirst({
      where: { accountId, blingProductId },
    });
  }

  findByMagazordProductId(
    accountId: string,
    magazordProductId: string,
  ): Promise<ProductMapping | null> {
    return this.database.productMapping.findFirst({
      where: { accountId, magazordProductId },
    });
  }

  listByAccount(
    accountId: string,
    filters: ProductMappingListFilters = {},
  ): Promise<ProductMapping[]> {
    const where: Prisma.ProductMappingWhereInput = {
      accountId,
      ...(filters.status ? { syncStatus: filters.status as SyncStatus } : {}),
      ...(filters.search
        ? {
            OR: [
              { sku: { contains: filters.search, mode: 'insensitive' } },
              { blingProductId: { contains: filters.search, mode: 'insensitive' } },
              { magazordProductId: { contains: filters.search, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(filters.ready === true ? { magazordProductId: { not: null } } : {}),
    };

    return this.database.productMapping.findMany({
      where,
      orderBy: [{ updatedAt: 'desc' }, { sku: 'asc' }],
      take: filters.limit ?? 100,
      skip: filters.offset ?? 0,
    });
  }

  markSynced(id: string): Promise<ProductMapping> {
    return this.database.productMapping.update({
      where: { id },
      data: { syncStatus: 'SYNCED', lastSyncedAt: new Date(), lastError: null },
    });
  }

  markError(id: string, error: string): Promise<ProductMapping> {
    return this.database.productMapping.update({
      where: { id },
      data: { syncStatus: 'ERROR', lastError: error.slice(0, 2000) },
    });
  }

  updateMagazordProductId(id: string, magazordProductId: string): Promise<ProductMapping> {
    return this.database.productMapping.update({
      where: { id },
      data: { magazordProductId },
    });
  }

  updateSourceHash(id: string, sourceHash: string): Promise<ProductMapping> {
    return this.database.productMapping.update({
      where: { id },
      data: { sourceHash },
    });
  }

  updateTargetHash(id: string, targetHash: string): Promise<ProductMapping> {
    return this.database.productMapping.update({
      where: { id },
      data: { targetHash },
    });
  }

  markSkipped(id: string): Promise<ProductMapping> {
    return this.database.productMapping.update({
      where: { id },
      data: { syncStatus: 'SKIPPED', lastError: null },
    });
  }

  markSyncedWithMagazordResult(
    id: string,
    input: {
      magazordProductId: string;
      targetHash: string;
      rawMagazordPayload?: unknown;
    },
  ): Promise<ProductMapping> {
    return this.database.productMapping.update({
      where: { id },
      data: {
        magazordProductId: input.magazordProductId,
        targetHash: input.targetHash,
        rawMagazordPayload: toOptionalPrismaJson(input.rawMagazordPayload),
        syncStatus: 'SYNCED',
        lastSyncedAt: new Date(),
        lastError: null,
      },
    });
  }
}

function sanitizeManualProductMappingInput(
  input: ManualProductMappingInput,
): Required<Pick<ManualProductMappingInput, 'sku' | 'source'>> &
  Omit<ManualProductMappingInput, 'sku' | 'source'> {
  const sanitized = {
    sku: sanitizeRequiredText(input.sku, 'sku', 128),
    blingProductId: sanitizeOptionalText(input.blingProductId, 'blingProductId', 128),
    magazordProductId: sanitizeOptionalText(input.magazordProductId, 'magazordProductId', 128),
    source: sanitizeOptionalText(input.source, 'source', 80) ?? 'MANUAL_REAL_ORDER_PREP',
    note: sanitizeOptionalText(input.note, 'note', 500),
  };

  if (!sanitized.blingProductId && !sanitized.magazordProductId) {
    throw new ProductManualMappingInvalidPayloadError(
      'At least one external product identifier is required',
    );
  }

  return sanitized;
}

function buildManualMappingMetadata(input: ManualProductMappingInput) {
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
