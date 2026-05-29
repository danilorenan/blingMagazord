import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { z, ZodError } from 'zod';
import { ValidationDomainError } from '../common/errors/domain-errors';
import { ProductImageMappingService } from '../domain/products/product-image-mapping.service';
import { ProductImagePreparationService } from '../domain/products/product-image-preparation.service';
import { ProductImageReadinessService } from '../domain/products/product-image-readiness.service';
import { ProductImageSyncService } from '../domain/products/product-image-sync.service';
import { ProductMappingService } from '../domain/products/product-mapping.service';
import {
  ProductImageDryRunRequestSchema,
  ProductImageSyncRequestSchema,
} from '../integrations/magazord/products/magazord-images.schemas';

const PrepareImagesSchema = z.object({ product: z.unknown() });
const ImageListQuerySchema = z.object({
  status: z.string().trim().min(1).optional(),
  search: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().positive().max(500).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

@Controller()
export class ProductImagesAdminController {
  constructor(
    private readonly productMappings: ProductMappingService,
    private readonly imageMappings: ProductImageMappingService,
    private readonly imagePreparation: ProductImagePreparationService,
    private readonly imageReadiness: ProductImageReadinessService,
    private readonly imageSync: ProductImageSyncService,
  ) {}

  @Post('admin/bling/catalog/:accountId/products/:parentSku/images/prepare')
  prepareImages(
    @Param('accountId') accountId: string,
    @Param('parentSku') parentSku: string,
    @Body() body: unknown,
  ) {
    const parsedBody = parseInput(PrepareImagesSchema, body);
    return this.imagePreparation.prepareImagesFromBlingProduct(
      accountId,
      decodeURIComponent(parentSku),
      parsedBody.product,
    );
  }

  @Get('admin/products/:accountId/mappings/:parentSku/images')
  async listImages(
    @Param('accountId') accountId: string,
    @Param('parentSku') parentSku: string,
    @Query() query: unknown,
  ) {
    const parent = await this.productMappings.findBySku(accountId, decodeURIComponent(parentSku));
    if (!parent) return [];
    return this.imageMappings.findByProductMapping(
      parent.id,
      parseInput(ImageListQuerySchema, query),
    );
  }

  @Get('admin/products/:accountId/images/:imageMappingId/readiness')
  getImageReadiness(
    @Param('accountId') accountId: string,
    @Param('imageMappingId') imageMappingId: string,
  ) {
    return this.imageReadiness.getImageReadiness(accountId, imageMappingId);
  }

  @Post('admin/products/:accountId/mappings/:parentSku/images/dry-run-magazord')
  dryRunImages(
    @Param('accountId') accountId: string,
    @Param('parentSku') parentSku: string,
    @Body() body: unknown,
  ) {
    return this.imageSync.dryRunSyncImages(
      accountId,
      decodeURIComponent(parentSku),
      parseInput(ProductImageDryRunRequestSchema, body),
    );
  }

  @Post('admin/products/:accountId/images/:imageMappingId/dry-run-magazord')
  dryRunImage(
    @Param('accountId') accountId: string,
    @Param('imageMappingId') imageMappingId: string,
    @Body() body: unknown,
  ) {
    return this.imageSync.dryRunSyncImage(
      accountId,
      imageMappingId,
      parseInput(ProductImageDryRunRequestSchema, body),
    );
  }

  @Post('admin/products/:accountId/mappings/:parentSku/images/sync-magazord')
  syncImages(
    @Param('accountId') accountId: string,
    @Param('parentSku') parentSku: string,
    @Body() body: unknown,
  ) {
    return this.imageSync.syncImages(
      accountId,
      decodeURIComponent(parentSku),
      parseInput(ProductImageSyncRequestSchema, body),
    );
  }

  @Post('admin/products/:accountId/images/:imageMappingId/sync-magazord')
  syncImage(
    @Param('accountId') accountId: string,
    @Param('imageMappingId') imageMappingId: string,
    @Body() body: unknown,
  ) {
    return this.imageSync.syncImage(
      accountId,
      imageMappingId,
      parseInput(ProductImageSyncRequestSchema, body),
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
