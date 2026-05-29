import { Injectable } from '@nestjs/common';
import { CatalogResolverService } from '../catalog/catalog-resolver.service';
import { SyncLogService } from '../sync/sync-log.service';
import { BlingProductToCanonicalMapper } from '../../mappers/bling/bling-product-to-canonical.mapper';
import { ProductMappingService } from './product-mapping.service';

export interface ProductPreparationResult {
  productMappingId: string;
  sku: string;
  blingProductId: string;
  status: string;
  readyForMagazordSync: boolean;
  missingCategoryMapping: boolean;
  missingBrandMapping: boolean;
  warnings: string[];
  errors: string[];
}

@Injectable()
export class ProductPreparationService {
  private readonly mapper = new BlingProductToCanonicalMapper();

  constructor(
    private readonly productMappings: ProductMappingService,
    private readonly catalogResolver: CatalogResolverService,
    private readonly syncLogs: SyncLogService,
  ) {}

  async prepareBlingProduct(
    accountId: string,
    rawBlingProduct: unknown,
  ): Promise<ProductPreparationResult> {
    try {
      const { product, warnings } = this.mapper.mapProduct(accountId, rawBlingProduct);
      const categoryReference = extractCategoryReference(rawBlingProduct, product.category);
      const [categoryResult, brandResult] = await Promise.all([
        this.catalogResolver.resolveCategoryForProduct(accountId, categoryReference),
        this.catalogResolver.resolveBrandForProduct(accountId, {
          name: product.brand,
        }),
      ]);

      const mapping = await this.productMappings.upsertFromCanonicalProduct(accountId, product);
      const missingCategoryMapping = !categoryResult.resolved;
      const missingBrandMapping = !brandResult.resolved;
      const allWarnings = [
        ...warnings,
        ...(missingCategoryMapping ? ['CATEGORY_MAPPING_MISSING'] : []),
        ...(missingBrandMapping ? ['BRAND_MAPPING_MISSING'] : []),
      ];

      await this.syncLogs.logSuccess({
        accountId,
        entity: 'ProductMapping',
        entityId: mapping.id,
        action: 'bling_product_preparation_succeeded',
        direction: 'BLING_TO_MAGAZORD',
        message: 'Bling product prepared locally for future Magazord sync',
        requestPayload: { sku: product.sku, blingProductId: product.externalId },
        responsePayload: { readyForMagazordSync: allWarnings.length === 0, warnings: allWarnings },
      });

      return {
        productMappingId: mapping.id,
        sku: product.sku,
        blingProductId: product.externalId,
        status: mapping.syncStatus,
        readyForMagazordSync: !missingCategoryMapping && !missingBrandMapping,
        missingCategoryMapping,
        missingBrandMapping,
        warnings: allWarnings,
        errors: [],
      };
    } catch (error) {
      await this.syncLogs.logError({
        accountId,
        entity: 'ProductMapping',
        action: 'bling_product_preparation_failed',
        direction: 'BLING_TO_MAGAZORD',
        message: error instanceof Error ? error.message : 'Bling product preparation failed',
        errorCode: error instanceof Error ? error.name : 'UNKNOWN_ERROR',
        retryable: false,
      });
      throw error;
    }
  }
}

function extractCategoryReference(raw: unknown, categoryName: string | undefined) {
  const category = isRecord(raw) ? raw.categoria : undefined;
  if (isRecord(category)) {
    const id = category.id;
    return {
      blingCategoryId: typeof id === 'string' || typeof id === 'number' ? String(id) : undefined,
      name: categoryName,
      path: categoryName,
    };
  }

  return {
    name: categoryName,
    path: categoryName,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
