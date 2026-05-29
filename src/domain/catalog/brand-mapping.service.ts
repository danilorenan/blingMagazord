import { Injectable } from '@nestjs/common';
import { BrandMapping, Prisma, SyncStatus } from '@prisma/client';
import { DatabaseService } from '../../database/database.service';
import { toOptionalPrismaJson } from '../../database/prisma-json';
import { calculateCatalogHash, normalizeCatalogName } from './catalog-normalization';
import { CatalogListFilters } from './catalog.types';

export interface UpsertBrandMappingInput {
  blingBrandId?: string;
  magazordBrandId?: string;
  name: string;
  syncStatus?: SyncStatus;
  rawBlingPayload?: unknown;
  rawMagazordPayload?: unknown;
  sourceHash?: string;
  targetHash?: string;
}

@Injectable()
export class BrandMappingService {
  constructor(private readonly database: DatabaseService) {}

  async upsertByBlingBrandId(
    accountId: string,
    input: UpsertBrandMappingInput & { blingBrandId: string },
  ): Promise<BrandMapping> {
    const existing = await this.findByBlingBrandId(accountId, input.blingBrandId);
    if (existing) {
      return this.database.brandMapping.update({
        where: { id: existing.id },
        data: this.toUpdateData(input),
      });
    }

    return this.upsertByNormalizedName(accountId, input);
  }

  async upsertByMagazordBrandId(
    accountId: string,
    input: UpsertBrandMappingInput & { magazordBrandId: string },
  ): Promise<BrandMapping> {
    const existing = await this.findByMagazordBrandId(accountId, input.magazordBrandId);
    if (existing) {
      return this.database.brandMapping.update({
        where: { id: existing.id },
        data: this.toUpdateData(input),
      });
    }

    return this.upsertByNormalizedName(accountId, input);
  }

  upsertManualMapping(accountId: string, input: UpsertBrandMappingInput): Promise<BrandMapping> {
    return this.upsertByNormalizedName(accountId, input);
  }

  findById(id: string): Promise<BrandMapping | null> {
    return this.database.brandMapping.findUnique({ where: { id } });
  }

  findByBlingBrandId(accountId: string, blingBrandId: string): Promise<BrandMapping | null> {
    return this.database.brandMapping.findFirst({ where: { accountId, blingBrandId } });
  }

  findByMagazordBrandId(accountId: string, magazordBrandId: string): Promise<BrandMapping | null> {
    return this.database.brandMapping.findFirst({ where: { accountId, magazordBrandId } });
  }

  findByNormalizedName(accountId: string, normalizedName: string): Promise<BrandMapping | null> {
    return this.database.brandMapping.findUnique({
      where: { accountId_normalizedName: { accountId, normalizedName } },
    });
  }

  listByAccount(accountId: string, filters: CatalogListFilters = {}): Promise<BrandMapping[]> {
    return this.database.brandMapping.findMany({
      where: {
        accountId,
        ...(filters.status ? { syncStatus: filters.status as SyncStatus } : {}),
        ...(filters.search
          ? {
              OR: [
                { name: { contains: filters.search, mode: 'insensitive' } },
                { normalizedName: { contains: normalizeCatalogName(filters.search) } },
              ],
            }
          : {}),
      },
      orderBy: { normalizedName: 'asc' },
      take: filters.limit ?? 100,
      skip: filters.offset ?? 0,
    });
  }

  markSynced(id: string): Promise<BrandMapping> {
    return this.database.brandMapping.update({
      where: { id },
      data: { syncStatus: 'SYNCED', lastSyncedAt: new Date(), lastError: null },
    });
  }

  markError(id: string, error: string): Promise<BrandMapping> {
    return this.database.brandMapping.update({
      where: { id },
      data: { syncStatus: 'ERROR', lastError: error.slice(0, 2000) },
    });
  }

  private upsertByNormalizedName(
    accountId: string,
    input: UpsertBrandMappingInput,
  ): Promise<BrandMapping> {
    const normalizedName = normalizeCatalogName(input.name);
    return this.database.brandMapping.upsert({
      where: { accountId_normalizedName: { accountId, normalizedName } },
      create: this.toCreateData(accountId, input),
      update: this.toUpdateData(input),
    });
  }

  private toCreateData(
    accountId: string,
    input: UpsertBrandMappingInput,
  ): Prisma.BrandMappingUncheckedCreateInput {
    const normalizedName = normalizeCatalogName(input.name);
    return {
      accountId,
      blingBrandId: input.blingBrandId,
      magazordBrandId: input.magazordBrandId,
      name: input.name,
      normalizedName,
      syncStatus: input.syncStatus ?? 'PENDING',
      sourceHash: input.sourceHash ?? calculateCatalogHash({ name: input.name }),
      targetHash: input.targetHash,
      rawBlingPayload: toOptionalPrismaJson(input.rawBlingPayload),
      rawMagazordPayload: toOptionalPrismaJson(input.rawMagazordPayload),
    };
  }

  private toUpdateData(input: UpsertBrandMappingInput): Prisma.BrandMappingUncheckedUpdateInput {
    return {
      blingBrandId: input.blingBrandId,
      magazordBrandId: input.magazordBrandId,
      name: input.name,
      normalizedName: normalizeCatalogName(input.name),
      syncStatus: input.syncStatus,
      sourceHash: input.sourceHash ?? calculateCatalogHash({ name: input.name }),
      targetHash: input.targetHash,
      rawBlingPayload: toOptionalPrismaJson(input.rawBlingPayload),
      rawMagazordPayload: toOptionalPrismaJson(input.rawMagazordPayload),
    };
  }
}
