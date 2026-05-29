import { Injectable } from '@nestjs/common';
import { AttributeMapping, AttributeType, Prisma, SyncStatus } from '@prisma/client';
import { DatabaseService } from '../../database/database.service';
import { toOptionalPrismaJson } from '../../database/prisma-json';
import { calculateCatalogHash, normalizeAttributeName } from './catalog-normalization';
import { CatalogListFilters } from './catalog.types';

export interface UpsertAttributeMappingInput {
  blingAttributeId?: string;
  magazordAttributeId?: string;
  name: string;
  type?: AttributeType;
  values?: unknown;
  syncStatus?: SyncStatus;
  rawBlingPayload?: unknown;
  rawMagazordPayload?: unknown;
  sourceHash?: string;
  targetHash?: string;
}

@Injectable()
export class AttributeMappingService {
  constructor(private readonly database: DatabaseService) {}

  async upsertByBlingAttributeId(
    accountId: string,
    input: UpsertAttributeMappingInput & { blingAttributeId: string },
  ): Promise<AttributeMapping> {
    const existing = await this.database.attributeMapping.findFirst({
      where: { accountId, blingAttributeId: input.blingAttributeId },
    });
    if (existing) {
      return this.database.attributeMapping.update({
        where: { id: existing.id },
        data: this.toUpdateData(input),
      });
    }

    return this.upsertManualMapping(accountId, input);
  }

  async upsertByMagazordAttributeId(
    accountId: string,
    input: UpsertAttributeMappingInput & { magazordAttributeId: string },
  ): Promise<AttributeMapping> {
    const existing = await this.database.attributeMapping.findFirst({
      where: { accountId, magazordAttributeId: input.magazordAttributeId },
    });
    if (existing) {
      return this.database.attributeMapping.update({
        where: { id: existing.id },
        data: this.toUpdateData(input),
      });
    }

    return this.upsertManualMapping(accountId, input);
  }

  upsertManualMapping(
    accountId: string,
    input: UpsertAttributeMappingInput,
  ): Promise<AttributeMapping> {
    const normalizedName = normalizeAttributeName(input.name);
    return this.database.attributeMapping.upsert({
      where: { accountId_normalizedName: { accountId, normalizedName } },
      create: this.toCreateData(accountId, input),
      update: this.toUpdateData(input),
    });
  }

  findById(id: string): Promise<AttributeMapping | null> {
    return this.database.attributeMapping.findUnique({ where: { id } });
  }

  findByNormalizedName(
    accountId: string,
    normalizedName: string,
  ): Promise<AttributeMapping | null> {
    return this.database.attributeMapping.findUnique({
      where: { accountId_normalizedName: { accountId, normalizedName } },
    });
  }

  listByAccount(accountId: string, filters: CatalogListFilters = {}): Promise<AttributeMapping[]> {
    return this.database.attributeMapping.findMany({
      where: {
        accountId,
        ...(filters.status ? { syncStatus: filters.status as SyncStatus } : {}),
        ...(filters.search
          ? {
              OR: [
                { name: { contains: filters.search, mode: 'insensitive' } },
                { normalizedName: { contains: normalizeAttributeName(filters.search) } },
              ],
            }
          : {}),
      },
      orderBy: { normalizedName: 'asc' },
      take: filters.limit ?? 100,
      skip: filters.offset ?? 0,
    });
  }

  markSynced(id: string): Promise<AttributeMapping> {
    return this.database.attributeMapping.update({
      where: { id },
      data: { syncStatus: 'SYNCED', lastSyncedAt: new Date(), lastError: null },
    });
  }

  markError(id: string, error: string): Promise<AttributeMapping> {
    return this.database.attributeMapping.update({
      where: { id },
      data: { syncStatus: 'ERROR', lastError: error.slice(0, 2000) },
    });
  }

  private toCreateData(
    accountId: string,
    input: UpsertAttributeMappingInput,
  ): Prisma.AttributeMappingUncheckedCreateInput {
    const normalizedName = normalizeAttributeName(input.name);
    return {
      accountId,
      blingAttributeId: input.blingAttributeId,
      magazordAttributeId: input.magazordAttributeId,
      name: input.name,
      normalizedName,
      type: input.type ?? 'UNKNOWN',
      values: toOptionalPrismaJson(input.values),
      syncStatus: input.syncStatus ?? 'PENDING',
      sourceHash:
        input.sourceHash ?? calculateCatalogHash({ name: input.name, values: input.values }),
      targetHash: input.targetHash,
      rawBlingPayload: toOptionalPrismaJson(input.rawBlingPayload),
      rawMagazordPayload: toOptionalPrismaJson(input.rawMagazordPayload),
    };
  }

  private toUpdateData(
    input: UpsertAttributeMappingInput,
  ): Prisma.AttributeMappingUncheckedUpdateInput {
    return {
      blingAttributeId: input.blingAttributeId,
      magazordAttributeId: input.magazordAttributeId,
      name: input.name,
      normalizedName: normalizeAttributeName(input.name),
      type: input.type ?? 'UNKNOWN',
      values: toOptionalPrismaJson(input.values),
      syncStatus: input.syncStatus,
      sourceHash:
        input.sourceHash ?? calculateCatalogHash({ name: input.name, values: input.values }),
      targetHash: input.targetHash,
      rawBlingPayload: toOptionalPrismaJson(input.rawBlingPayload),
      rawMagazordPayload: toOptionalPrismaJson(input.rawMagazordPayload),
    };
  }
}
