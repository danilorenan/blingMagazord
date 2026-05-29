import { Injectable } from '@nestjs/common';
import { CategoryAttributeMapping } from '@prisma/client';
import { DatabaseService } from '../../database/database.service';
import { toOptionalPrismaJson } from '../../database/prisma-json';

export interface UpsertCategoryAttributeInput {
  required?: boolean;
  position?: number;
  rawPayload?: unknown;
}

@Injectable()
export class CategoryAttributeMappingService {
  constructor(private readonly database: DatabaseService) {}

  upsertRelation(
    accountId: string,
    categoryMappingId: string,
    attributeMappingId: string,
    input: UpsertCategoryAttributeInput = {},
  ): Promise<CategoryAttributeMapping> {
    return this.database.categoryAttributeMapping.upsert({
      where: {
        categoryMappingId_attributeMappingId: {
          categoryMappingId,
          attributeMappingId,
        },
      },
      create: {
        accountId,
        categoryMappingId,
        attributeMappingId,
        required: input.required ?? false,
        position: input.position,
        rawPayload: toOptionalPrismaJson(input.rawPayload),
      },
      update: {
        required: input.required,
        position: input.position,
        rawPayload: toOptionalPrismaJson(input.rawPayload),
      },
    });
  }

  listByCategory(categoryMappingId: string): Promise<CategoryAttributeMapping[]> {
    return this.database.categoryAttributeMapping.findMany({
      where: { categoryMappingId },
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    });
  }

  listByAccount(accountId: string): Promise<CategoryAttributeMapping[]> {
    return this.database.categoryAttributeMapping.findMany({
      where: { accountId },
      orderBy: { createdAt: 'desc' },
    });
  }
}
