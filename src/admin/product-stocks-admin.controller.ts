import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { z, ZodError } from 'zod';
import { ValidationDomainError } from '../common/errors/domain-errors';
import { ProductStockReadinessService } from '../domain/products/product-stock-readiness.service';
import { ProductStockSyncService } from '../domain/products/product-stock-sync.service';
import {
  ProductStockDryRunRequestSchema,
  ProductStockSyncRequestSchema,
} from '../integrations/magazord/products/magazord-stocks.schemas';

const PrepareStockSchema = z.object({ product: z.unknown() });

@Controller()
export class ProductStocksAdminController {
  constructor(
    private readonly stockSync: ProductStockSyncService,
    private readonly stockReadiness: ProductStockReadinessService,
  ) {}

  @Post('admin/products/:accountId/mappings/:sku/stock/prepare')
  prepareStock(@Param('accountId') accountId: string, @Body() body: unknown) {
    const parsedBody = parseInput(PrepareStockSchema, body);
    return this.stockSync.prepareStockFromBlingProduct(accountId, parsedBody.product);
  }

  @Post('admin/products/:accountId/mappings/:sku/stock/dry-run-magazord')
  dryRunProductStock(
    @Param('accountId') accountId: string,
    @Param('sku') sku: string,
    @Body() body: unknown,
  ) {
    return this.stockSync.dryRunSyncProductStock(
      accountId,
      decodeURIComponent(sku),
      parseInput(ProductStockDryRunRequestSchema, body),
    );
  }

  @Post('admin/products/:accountId/mappings/:sku/stock/sync-magazord')
  syncProductStock(
    @Param('accountId') accountId: string,
    @Param('sku') sku: string,
    @Body() body: unknown,
  ) {
    return this.stockSync.syncProductStock(
      accountId,
      decodeURIComponent(sku),
      parseInput(ProductStockSyncRequestSchema, body),
    );
  }

  @Get('admin/products/:accountId/mappings/:sku/stock/readiness')
  getProductStockReadiness(@Param('accountId') accountId: string, @Param('sku') sku: string) {
    return this.stockReadiness.getProductStockReadiness(accountId, decodeURIComponent(sku));
  }

  @Get('admin/products/:accountId/mappings/:sku/stock/history')
  getProductStockHistory(@Param('accountId') accountId: string, @Param('sku') sku: string) {
    return this.stockSync.getStockHistory(accountId, decodeURIComponent(sku));
  }

  @Post('admin/products/:accountId/variations/:variationSku/stock/dry-run-magazord')
  dryRunVariationStock(
    @Param('accountId') accountId: string,
    @Param('variationSku') variationSku: string,
    @Body() body: unknown,
  ) {
    return this.stockSync.dryRunSyncVariationStock(
      accountId,
      decodeURIComponent(variationSku),
      parseInput(ProductStockDryRunRequestSchema, body),
    );
  }

  @Post('admin/products/:accountId/variations/:variationSku/stock/sync-magazord')
  syncVariationStock(
    @Param('accountId') accountId: string,
    @Param('variationSku') variationSku: string,
    @Body() body: unknown,
  ) {
    return this.stockSync.syncVariationStock(
      accountId,
      decodeURIComponent(variationSku),
      parseInput(ProductStockSyncRequestSchema, body),
    );
  }

  @Get('admin/products/:accountId/variations/:variationSku/stock/readiness')
  getVariationStockReadiness(
    @Param('accountId') accountId: string,
    @Param('variationSku') variationSku: string,
  ) {
    return this.stockReadiness.getVariationStockReadiness(
      accountId,
      decodeURIComponent(variationSku),
    );
  }

  @Get('admin/products/:accountId/variations/:variationSku/stock/history')
  getVariationStockHistory(
    @Param('accountId') accountId: string,
    @Param('variationSku') variationSku: string,
  ) {
    return this.stockSync.getStockHistory(accountId, decodeURIComponent(variationSku));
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
