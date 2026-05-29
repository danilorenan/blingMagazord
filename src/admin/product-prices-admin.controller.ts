import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { z, ZodError } from 'zod';
import { ValidationDomainError } from '../common/errors/domain-errors';
import { ProductPriceReadinessService } from '../domain/products/product-price-readiness.service';
import { ProductPriceSyncService } from '../domain/products/product-price-sync.service';
import {
  ProductPriceDryRunRequestSchema,
  ProductPriceSyncRequestSchema,
} from '../integrations/magazord/products/magazord-prices.schemas';

const PreparePriceSchema = z.object({ product: z.unknown() });

@Controller()
export class ProductPricesAdminController {
  constructor(
    private readonly priceSync: ProductPriceSyncService,
    private readonly priceReadiness: ProductPriceReadinessService,
  ) {}

  @Post('admin/products/:accountId/mappings/:sku/price/prepare')
  preparePrice(@Param('accountId') accountId: string, @Body() body: unknown) {
    const parsedBody = parseInput(PreparePriceSchema, body);
    return this.priceSync.preparePriceFromBlingProduct(accountId, parsedBody.product);
  }

  @Post('admin/products/:accountId/mappings/:sku/price/dry-run-magazord')
  dryRunProductPrice(
    @Param('accountId') accountId: string,
    @Param('sku') sku: string,
    @Body() body: unknown,
  ) {
    return this.priceSync.dryRunSyncProductPrice(
      accountId,
      decodeURIComponent(sku),
      parseInput(ProductPriceDryRunRequestSchema, body),
    );
  }

  @Post('admin/products/:accountId/mappings/:sku/price/sync-magazord')
  syncProductPrice(
    @Param('accountId') accountId: string,
    @Param('sku') sku: string,
    @Body() body: unknown,
  ) {
    return this.priceSync.syncProductPrice(
      accountId,
      decodeURIComponent(sku),
      parseInput(ProductPriceSyncRequestSchema, body),
    );
  }

  @Get('admin/products/:accountId/mappings/:sku/price/readiness')
  getProductPriceReadiness(@Param('accountId') accountId: string, @Param('sku') sku: string) {
    return this.priceReadiness.getProductPriceReadiness(accountId, decodeURIComponent(sku));
  }

  @Get('admin/products/:accountId/mappings/:sku/price/history')
  getProductPriceHistory(@Param('accountId') accountId: string, @Param('sku') sku: string) {
    return this.priceSync.getPriceHistory(accountId, decodeURIComponent(sku));
  }

  @Post('admin/products/:accountId/variations/:variationSku/price/dry-run-magazord')
  dryRunVariationPrice(
    @Param('accountId') accountId: string,
    @Param('variationSku') variationSku: string,
    @Body() body: unknown,
  ) {
    return this.priceSync.dryRunSyncVariationPrice(
      accountId,
      decodeURIComponent(variationSku),
      parseInput(ProductPriceDryRunRequestSchema, body),
    );
  }

  @Post('admin/products/:accountId/variations/:variationSku/price/sync-magazord')
  syncVariationPrice(
    @Param('accountId') accountId: string,
    @Param('variationSku') variationSku: string,
    @Body() body: unknown,
  ) {
    return this.priceSync.syncVariationPrice(
      accountId,
      decodeURIComponent(variationSku),
      parseInput(ProductPriceSyncRequestSchema, body),
    );
  }

  @Get('admin/products/:accountId/variations/:variationSku/price/readiness')
  getVariationPriceReadiness(
    @Param('accountId') accountId: string,
    @Param('variationSku') variationSku: string,
  ) {
    return this.priceReadiness.getVariationPriceReadiness(
      accountId,
      decodeURIComponent(variationSku),
    );
  }

  @Get('admin/products/:accountId/variations/:variationSku/price/history')
  getVariationPriceHistory(
    @Param('accountId') accountId: string,
    @Param('variationSku') variationSku: string,
  ) {
    return this.priceSync.getPriceHistory(accountId, decodeURIComponent(variationSku));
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
