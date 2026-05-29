import { Injectable } from '@nestjs/common';
import { CategoryMapping, Prisma, SyncStatus } from '@prisma/client';
import { DatabaseService } from '../../database/database.service';
import { toOptionalPrismaJson } from '../../database/prisma-json';
import {
  calculateCatalogHash,
  normalizeCatalogName,
  normalizeCategoryPath,
} from './catalog-normalization';
import { CatalogListFilters } from './catalog.types';

export interface UpsertCategoryMappingInput {
  blingCategoryId?: string;
  magazordCategoryId?: string;
  parentBlingCategoryId?: string;
  parentMagazordCategoryId?: string;
  name: string;
  path?: string;
  syncStatus?: SyncStatus;
  rawBlingPayload?: unknown;
  rawMagazordPayload?: unknown;
  sourceHash?: string;
  targetHash?: string;
}

@Injectable()
export class CategoryMappingService {
  constructor(private readonly database: DatabaseService) {}

  async upsertByBlingCategoryId(
    accountId: string,
    input: UpsertCategoryMappingInput & { blingCategoryId: string },
  ): Promise<CategoryMapping> {
    return this.database.categoryMapping.upsert({
      where: { accountId_blingCategoryId: { accountId, blingCategoryId: input.blingCategoryId } },
      create: this.toCreateData(accountId, input),
      update: this.toUpdateData(input),
    });
  }

  async upsertByMagazordCategoryId(
    accountId: string,
    input: UpsertCategoryMappingInput & { magazordCategoryId: string },
  ): Promise<CategoryMapping> {
    return this.database.categoryMapping.upsert({
      where: {
        accountId_magazordCategoryId: { accountId, magazordCategoryId: input.magazordCategoryId },
      },
      create: this.toCreateData(accountId, input),
      update: this.toUpdateData(input),
    });
  }

  async upsertManualMapping(
    accountId: string,
    input: UpsertCategoryMappingInput,
  ): Promise<CategoryMapping> {
    if (input.blingCategoryId) {
      return this.upsertByBlingCategoryId(accountId, {
        ...input,
        blingCategoryId: input.blingCategoryId,
      });
    }

    if (input.magazordCategoryId) {
      return this.upsertByMagazordCategoryId(accountId, {
        ...input,
        magazordCategoryId: input.magazordCategoryId,
      });
    }

    const normalizedPath = normalizeCategoryPath(input.path ?? input.name);
    return this.database.categoryMapping.upsert({
      where: { accountId_normalizedPath: { accountId, normalizedPath } },
      create: this.toCreateData(accountId, input),
      update: this.toUpdateData(input),
    });
  }

  findById(id: string): Promise<CategoryMapping | null> {
    return this.database.categoryMapping.findUnique({ where: { id } });
  }

  findByBlingCategoryId(
    accountId: string,
    blingCategoryId: string,
  ): Promise<CategoryMapping | null> {
    return this.database.categoryMapping.findUnique({
      where: { accountId_blingCategoryId: { accountId, blingCategoryId } },
    });
  }

  findByMagazordCategoryId(
    accountId: string,
    magazordCategoryId: string,
  ): Promise<CategoryMapping | null> {
    return this.database.categoryMapping.findUnique({
      where: { accountId_magazordCategoryId: { accountId, magazordCategoryId } },
    });
  }

  findByNormalizedPath(accountId: string, normalizedPath: string): Promise<CategoryMapping | null> {
    return this.database.categoryMapping.findUnique({
      where: { accountId_normalizedPath: { accountId, normalizedPath } },
    });
  }

  listByAccount(accountId: string, filters: CatalogListFilters = {}): Promise<CategoryMapping[]> {
    const where: Prisma.CategoryMappingWhereInput = {
      accountId,
      ...(filters.status ? { syncStatus: filters.status as SyncStatus } : {}),
      ...(filters.search
        ? {
            OR: [
              { name: { contains: filters.search, mode: 'insensitive' } },
              { path: { contains: filters.search, mode: 'insensitive' } },
              { normalizedName: { contains: normalizeCatalogName(filters.search) } },
            ],
          }
        : {}),
    };

    return this.database.categoryMapping.findMany({
      where,
      orderBy: [{ normalizedPath: 'asc' }, { normalizedName: 'asc' }],
      take: filters.limit ?? 100,
      skip: filters.offset ?? 0,
    });
  }

  async markSynced(id: string): Promise<CategoryMapping> {
    return this.database.categoryMapping.update({
      where: { id },
      data: { syncStatus: 'SYNCED', lastSyncedAt: new Date(), lastError: null },
    });
  }

  async markError(id: string, error: string): Promise<CategoryMapping> {
    return this.database.categoryMapping.update({
      where: { id },
      data: { syncStatus: 'ERROR', lastError: error.slice(0, 2000) },
    });
  }

  private toCreateData(
    accountId: string,
    input: UpsertCategoryMappingInput,
  ): Prisma.CategoryMappingUncheckedCreateInput {
    const normalizedName = normalizeCatalogName(input.name);
    const normalizedPath = normalizeCategoryPath(input.path ?? input.name);

    return {
      accountId,
      blingCategoryId: input.blingCategoryId,
      magazordCategoryId: input.magazordCategoryId,
      parentBlingCategoryId: input.parentBlingCategoryId,
      parentMagazordCategoryId: input.parentMagazordCategoryId,
      name: input.name,
      path: input.path,
      normalizedName,
      normalizedPath,
      syncStatus: input.syncStatus ?? 'PENDING',
      sourceHash: input.sourceHash ?? calculateCatalogHash({ name: input.name, path: input.path }),
      targetHash: input.targetHash,
      rawBlingPayload: toOptionalPrismaJson(input.rawBlingPayload),
      rawMagazordPayload: toOptionalPrismaJson(input.rawMagazordPayload),
    };
  }

  private toUpdateData(
    input: UpsertCategoryMappingInput,
  ): Prisma.CategoryMappingUncheckedUpdateInput {
    const normalizedName = normalizeCatalogName(input.name);
    const normalizedPath = normalizeCategoryPath(input.path ?? input.name);

    return {
      blingCategoryId: input.blingCategoryId,
      magazordCategoryId: input.magazordCategoryId,
      parentBlingCategoryId: input.parentBlingCategoryId,
      parentMagazordCategoryId: input.parentMagazordCategoryId,
      name: input.name,
      path: input.path,
      normalizedName,
      normalizedPath,
      syncStatus: input.syncStatus,
      sourceHash: input.sourceHash ?? calculateCatalogHash({ name: input.name, path: input.path }),
      targetHash: input.targetHash,
      rawBlingPayload: toOptionalPrismaJson(input.rawBlingPayload),
      rawMagazordPayload: toOptionalPrismaJson(input.rawMagazordPayload),
    };
  }
}
