import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { z, ZodError } from 'zod';
import { ValidationDomainError } from '../common/errors/domain-errors';
import { ProductMappingService } from '../domain/products/product-mapping.service';
import { ProductPreparationService } from '../domain/products/product-preparation.service';
import { ProductReadinessService } from '../domain/products/product-readiness.service';
import { BlingProductsReadClient } from '../integrations/bling/products/bling-products-read.client';
import { BlingProductToCanonicalMapper } from '../mappers/bling/bling-product-to-canonical.mapper';
import { SecretRedactionService } from '../security/secret-redaction.service';

const PrepareProductSchema = z.object({
  product: z.unknown(),
});

const ManualProductMappingSchema = z.object({
  sku: z.string().trim().min(1).max(128),
  blingProductId: z.string().trim().min(1).max(128).optional(),
  magazordProductId: z.string().trim().min(1).max(128).optional(),
  source: z.literal('MANUAL_REAL_ORDER_PREP').default('MANUAL_REAL_ORDER_PREP'),
  note: z.string().trim().max(500).optional(),
});

const ProductListQuerySchema = z.object({
  status: z.string().trim().min(1).optional(),
  search: z.string().trim().min(1).optional(),
  ready: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  limit: z.coerce.number().int().positive().max(500).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

const FetchProductQuerySchema = z.object({
  format: z.enum(['raw', 'canonical']).default('raw'),
});

@Controller()
export class BlingCatalogAdminController {
  private readonly mapper = new BlingProductToCanonicalMapper();

  constructor(
    private readonly productsReadClient: BlingProductsReadClient,
    private readonly productPreparation: ProductPreparationService,
    private readonly productMappings: ProductMappingService,
    private readonly productReadiness: ProductReadinessService,
    private readonly redaction: SecretRedactionService,
  ) {}

  @Get('admin/bling/catalog/:accountId/products/:blingProductId')
  async getBlingProduct(
    @Param('accountId') accountId: string,
    @Param('blingProductId') blingProductId: string,
    @Query() query: unknown,
  ) {
    const parsedQuery = parseInput(FetchProductQuerySchema, query);
    const rawProduct = await this.productsReadClient.getProductById(accountId, blingProductId);

    if (parsedQuery.format === 'canonical') {
      const { product, warnings } = this.mapper.mapProduct(accountId, rawProduct);
      return { product, warnings };
    }

    return { product: this.redaction.redact(rawProduct) };
  }

  @Post('admin/bling/catalog/:accountId/products/prepare')
  prepareBlingProduct(@Param('accountId') accountId: string, @Body() body: unknown) {
    const parsedBody = parseInput(PrepareProductSchema, body);
    return this.productPreparation.prepareBlingProduct(accountId, parsedBody.product);
  }

  @Post('admin/products/:accountId/mappings/manual')
  async upsertManualProductMapping(@Param('accountId') accountId: string, @Body() body: unknown) {
    const mapping = await this.productMappings.upsertManualMapping(
      accountId,
      parseInput(ManualProductMappingSchema, body),
    );
    return {
      mapping: this.redaction.redact(mapping),
      manualMapping: true,
      writesPerformed: false,
      externalWritesPerformed: false,
    };
  }

  @Get('admin/products/:accountId/mappings')
  listProductMappings(@Param('accountId') accountId: string, @Query() query: unknown) {
    return this.productMappings.listByAccount(accountId, parseInput(ProductListQuerySchema, query));
  }

  @Get('admin/products/:accountId/mappings/:sku/readiness')
  getProductReadiness(@Param('accountId') accountId: string, @Param('sku') sku: string) {
    return this.productReadiness.getProductReadiness(accountId, decodeURIComponent(sku));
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
