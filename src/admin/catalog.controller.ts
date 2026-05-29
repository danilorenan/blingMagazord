import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { z, ZodError } from 'zod';
import { ValidationDomainError } from '../common/errors/domain-errors';
import { AttributeMappingService } from '../domain/catalog/attribute-mapping.service';
import { BrandMappingService } from '../domain/catalog/brand-mapping.service';
import {
  ManualAttributeMappingSchema,
  ManualBrandMappingSchema,
  ManualCategoryMappingSchema,
} from '../domain/catalog/catalog.schemas';
import { CatalogReadiness } from '../domain/catalog/catalog.types';
import { CategoryMappingService } from '../domain/catalog/category-mapping.service';

const ListQuerySchema = z.object({
  status: z.string().trim().min(1).optional(),
  search: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().positive().max(500).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

@Controller('admin/catalog/:accountId')
export class AdminCatalogController {
  constructor(
    private readonly categories: CategoryMappingService,
    private readonly brands: BrandMappingService,
    private readonly attributes: AttributeMappingService,
  ) {}

  @Get('categories')
  listCategories(@Param('accountId') accountId: string, @Query() query: unknown) {
    return this.categories.listByAccount(accountId, parseInput(ListQuerySchema, query));
  }

  @Post('categories/manual-mapping')
  upsertCategory(@Param('accountId') accountId: string, @Body() body: unknown) {
    return this.categories.upsertManualMapping(
      accountId,
      parseInput(ManualCategoryMappingSchema, body),
    );
  }

  @Get('brands')
  listBrands(@Param('accountId') accountId: string, @Query() query: unknown) {
    return this.brands.listByAccount(accountId, parseInput(ListQuerySchema, query));
  }

  @Post('brands/manual-mapping')
  upsertBrand(@Param('accountId') accountId: string, @Body() body: unknown) {
    return this.brands.upsertManualMapping(accountId, parseInput(ManualBrandMappingSchema, body));
  }

  @Get('attributes')
  listAttributes(@Param('accountId') accountId: string, @Query() query: unknown) {
    return this.attributes.listByAccount(accountId, parseInput(ListQuerySchema, query));
  }

  @Post('attributes/manual-mapping')
  upsertAttribute(@Param('accountId') accountId: string, @Body() body: unknown) {
    return this.attributes.upsertManualMapping(
      accountId,
      parseInput(ManualAttributeMappingSchema, body),
    );
  }

  @Get('readiness')
  async readiness(@Param('accountId') accountId: string): Promise<CatalogReadiness> {
    const [allCategories, allBrands, allAttributes] = await Promise.all([
      this.categories.listByAccount(accountId, { limit: 500 }),
      this.brands.listByAccount(accountId, { limit: 500 }),
      this.attributes.listByAccount(accountId, { limit: 500 }),
    ]);

    const warnings: string[] = [];
    if (allCategories.length === 0) {
      warnings.push('No category mappings configured');
    }
    if (allBrands.length === 0) {
      warnings.push('No brand mappings configured');
    }

    return {
      accountId,
      categoryMappings: allCategories.length,
      brandMappings: allBrands.length,
      attributeMappings: allAttributes.length,
      readyForProductSync: allCategories.length > 0,
      warnings,
    };
  }
}

function parseInput<T>(schema: z.ZodType<T>, value: unknown): T {
  try {
    return schema.parse(value);
  } catch (error) {
    if (error instanceof ZodError) {
      throw new ValidationDomainError('Invalid request payload', { issues: error.issues });
    }
    throw error;
  }
}
