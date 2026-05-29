import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { z, ZodError } from 'zod';
import { ValidationDomainError } from '../common/errors/domain-errors';
import { ProductMappingService } from '../domain/products/product-mapping.service';
import { ProductVariationMappingService } from '../domain/products/product-variation-mapping.service';
import { ProductVariationPreparationService } from '../domain/products/product-variation-preparation.service';
import { ProductVariationReadinessService } from '../domain/products/product-variation-readiness.service';
import { ProductVariationSyncService } from '../domain/products/product-variation-sync.service';
import { ProductManualMappingParentNotFoundError } from '../domain/products/product-variation.errors';
import {
  ProductVariationDryRunRequestSchema,
  ProductVariationSyncRequestSchema,
} from '../integrations/magazord/products/magazord-variations.schemas';

const PrepareVariationsSchema = z.object({ product: z.unknown() });
const ManualVariationMappingSchema = z.object({
  variationSku: z.string().trim().min(1).max(128),
  blingVariationId: z.string().trim().min(1).max(128).optional(),
  magazordVariationId: z.string().trim().min(1).max(128).optional(),
  magazordProductId: z.string().trim().min(1).max(128).optional(),
  source: z.literal('MANUAL_REAL_ORDER_PREP').default('MANUAL_REAL_ORDER_PREP'),
  note: z.string().trim().max(500).optional(),
});
const VariationListQuerySchema = z.object({
  status: z.string().trim().min(1).optional(),
  search: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().positive().max(500).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

@Controller()
export class ProductVariationsAdminController {
  constructor(
    private readonly productMappings: ProductMappingService,
    private readonly variationMappings: ProductVariationMappingService,
    private readonly variationPreparation: ProductVariationPreparationService,
    private readonly variationReadiness: ProductVariationReadinessService,
    private readonly variationSync: ProductVariationSyncService,
  ) {}

  @Post('admin/bling/catalog/:accountId/products/:parentSku/variations/prepare')
  prepareVariations(
    @Param('accountId') accountId: string,
    @Param('parentSku') parentSku: string,
    @Body() body: unknown,
  ) {
    const parsedBody = parseInput(PrepareVariationsSchema, body);
    return this.variationPreparation.prepareVariationsFromBlingProduct(
      accountId,
      decodeURIComponent(parentSku),
      parsedBody.product,
    );
  }

  @Post('admin/products/:accountId/mappings/:parentSku/variations/manual')
  async upsertManualVariationMapping(
    @Param('accountId') accountId: string,
    @Param('parentSku') parentSku: string,
    @Body() body: unknown,
  ) {
    const parent = await this.productMappings.findBySku(accountId, decodeURIComponent(parentSku));
    if (!parent) {
      throw new ProductManualMappingParentNotFoundError();
    }
    const mapping = await this.variationMappings.upsertManualVariationMapping(
      accountId,
      parent,
      parseInput(ManualVariationMappingSchema, body),
    );
    return {
      mapping,
      manualMapping: true,
      writesPerformed: false,
      externalWritesPerformed: false,
    };
  }

  @Get('admin/products/:accountId/mappings/:parentSku/variations')
  async listVariations(
    @Param('accountId') accountId: string,
    @Param('parentSku') parentSku: string,
    @Query() query: unknown,
  ) {
    const parent = await this.productMappings.findBySku(accountId, decodeURIComponent(parentSku));
    if (!parent) {
      return [];
    }
    return this.variationMappings.listByProductMapping(
      parent.id,
      parseInput(VariationListQuerySchema, query),
    );
  }

  @Get('admin/products/:accountId/variations/:variationSku/readiness')
  getVariationReadiness(
    @Param('accountId') accountId: string,
    @Param('variationSku') variationSku: string,
  ) {
    return this.variationReadiness.getVariationReadiness(
      accountId,
      decodeURIComponent(variationSku),
    );
  }

  @Post('admin/products/:accountId/mappings/:parentSku/variations/dry-run-magazord')
  dryRunVariations(
    @Param('accountId') accountId: string,
    @Param('parentSku') parentSku: string,
    @Body() body: unknown,
  ) {
    return this.variationSync.dryRunSyncVariations(
      accountId,
      decodeURIComponent(parentSku),
      parseInput(ProductVariationDryRunRequestSchema, body),
    );
  }

  @Post('admin/products/:accountId/variations/:variationSku/dry-run-magazord')
  dryRunVariation(
    @Param('accountId') accountId: string,
    @Param('variationSku') variationSku: string,
    @Body() body: unknown,
  ) {
    return this.variationSync.dryRunSyncVariation(
      accountId,
      decodeURIComponent(variationSku),
      parseInput(ProductVariationDryRunRequestSchema, body),
    );
  }

  @Post('admin/products/:accountId/mappings/:parentSku/variations/sync-magazord')
  syncVariations(
    @Param('accountId') accountId: string,
    @Param('parentSku') parentSku: string,
    @Body() body: unknown,
  ) {
    return this.variationSync.syncVariations(
      accountId,
      decodeURIComponent(parentSku),
      parseInput(ProductVariationSyncRequestSchema, body),
    );
  }

  @Post('admin/products/:accountId/variations/:variationSku/sync-magazord')
  syncVariation(
    @Param('accountId') accountId: string,
    @Param('variationSku') variationSku: string,
    @Body() body: unknown,
  ) {
    return this.variationSync.syncVariation(
      accountId,
      decodeURIComponent(variationSku),
      parseInput(ProductVariationSyncRequestSchema, body),
    );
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
