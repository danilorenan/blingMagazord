import { Body, Controller, Param, Post } from '@nestjs/common';
import { z, ZodError } from 'zod';
import { ValidationDomainError } from '../common/errors/domain-errors';
import { ProductSimpleSyncService } from '../domain/products/product-simple-sync.service';
import {
  ProductSimpleDryRunRequestSchema,
  ProductSimpleSyncRequestSchema,
} from '../integrations/magazord/products/magazord-products.schemas';

@Controller()
export class ProductSyncAdminController {
  constructor(private readonly productSimpleSync: ProductSimpleSyncService) {}

  @Post('admin/products/:accountId/mappings/:sku/dry-run-magazord-simple')
  dryRunSimpleProductSync(
    @Param('accountId') accountId: string,
    @Param('sku') sku: string,
    @Body() body: unknown,
  ) {
    const options = parseInput(ProductSimpleDryRunRequestSchema, body);
    return this.productSimpleSync.dryRunSyncSimpleProduct(
      accountId,
      decodeURIComponent(sku),
      options,
    );
  }

  @Post('admin/products/:accountId/mappings/:sku/sync-magazord-simple')
  syncSimpleProduct(
    @Param('accountId') accountId: string,
    @Param('sku') sku: string,
    @Body() body: unknown,
  ) {
    const options = parseInput(ProductSimpleSyncRequestSchema, body);
    return this.productSimpleSync.syncSimpleProduct(accountId, decodeURIComponent(sku), options);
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
