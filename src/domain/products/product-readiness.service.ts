import { Injectable } from '@nestjs/common';
import { ProductMapping } from '@prisma/client';
import { NotFoundDomainError } from '../../common/errors/domain-errors';
import { BlingProductToCanonicalMapper } from '../../mappers/bling/bling-product-to-canonical.mapper';
import { CatalogResolverService } from '../catalog/catalog-resolver.service';
import { ProductMappingListFilters, ProductMappingService } from './product-mapping.service';
import { ProductImageMappingService } from './product-image-mapping.service';
import { ProductVariationMappingService } from './product-variation-mapping.service';

export interface ProductReadiness {
  sku: string;
  blingProductId?: string | null;
  magazordProductId?: string | null;
  hasProductMapping: boolean;
  hasBlingProductId: boolean;
  hasSku: boolean;
  hasName: boolean;
  hasCategoryMapping: boolean;
  hasMagazordCategoryId: boolean;
  hasBrandMapping: boolean;
  hasMagazordBrandId: boolean;
  hasMagazordProductId: boolean;
  hasRequiredFields: boolean;
  readyForMagazordSync: boolean;
  readyForMagazordSimpleSync: boolean;
  hasVariations: boolean;
  variationCount: number;
  syncedVariationCount: number;
  unsyncedVariationCount: number;
  readyForVariationSync: boolean;
  variationWarnings: string[];
  imageCount: number;
  syncedImageCount: number;
  unsyncedImageCount: number;
  primaryImageReady: boolean;
  imageWarnings: string[];
  warnings: string[];
  lastSyncedAt?: Date | null;
  lastError?: string | null;
}

@Injectable()
export class ProductReadinessService {
  private readonly mapper = new BlingProductToCanonicalMapper();

  constructor(
    private readonly productMappings: ProductMappingService,
    private readonly catalogResolver: CatalogResolverService,
    private readonly variationMappings?: ProductVariationMappingService,
    private readonly imageMappings?: ProductImageMappingService,
  ) {}

  async getProductReadiness(accountId: string, sku: string): Promise<ProductReadiness> {
    const mapping = await this.productMappings.findBySku(accountId, sku);
    if (!mapping) {
      throw new NotFoundDomainError('Product mapping not found');
    }

    return this.buildReadiness(accountId, mapping);
  }

  async listProductPreparationStatus(
    accountId: string,
    filters: ProductMappingListFilters = {},
  ): Promise<ProductReadiness[]> {
    const mappings = await this.productMappings.listByAccount(accountId, filters);
    return Promise.all(mappings.map((mapping) => this.buildReadiness(accountId, mapping)));
  }

  private async buildReadiness(
    accountId: string,
    mapping: ProductMapping,
  ): Promise<ProductReadiness> {
    const warnings: string[] = [];
    let hasRequiredFields = Boolean(mapping.sku && mapping.blingProductId);
    let hasName = false;
    let hasCategoryMapping = false;
    let hasMagazordCategoryId = false;
    let hasBrandMapping = false;
    let hasMagazordBrandId = false;

    if (!mapping.rawBlingPayload) {
      warnings.push('RAW_BLING_PAYLOAD_MISSING');
    } else {
      const { product, warnings: mapperWarnings } = this.mapper.mapProduct(
        accountId,
        mapping.rawBlingPayload,
      );
      hasRequiredFields = Boolean(product.sku && product.name && product.externalId);
      warnings.push(...mapperWarnings);

      const [categoryResult, brandResult] = await Promise.all([
        this.catalogResolver.resolveCategoryForProduct(
          accountId,
          extractCategoryReference(mapping.rawBlingPayload, product.category),
        ),
        this.catalogResolver.resolveBrandForProduct(accountId, { name: product.brand }),
      ]);

      hasCategoryMapping = categoryResult.resolved;
      hasMagazordCategoryId = Boolean(categoryResult.mapping?.magazordCategoryId);
      hasBrandMapping = brandResult.resolved;
      hasMagazordBrandId = Boolean(brandResult.mapping?.magazordBrandId);
      hasName = Boolean(product.name);
    }

    if (!hasCategoryMapping) {
      warnings.push('CATEGORY_MAPPING_MISSING');
    }
    if (!hasBrandMapping) {
      warnings.push('BRAND_MAPPING_MISSING');
    }
    const variations = this.variationMappings
      ? await this.variationMappings.listByProductMapping(mapping.id)
      : [];
    const syncedVariationCount = variations.filter(
      (variation) => variation.magazordVariationId,
    ).length;
    const variationWarnings = [
      ...(variations.length === 0 ? ['VARIATIONS_MISSING'] : []),
      ...(!mapping.magazordProductId && variations.length > 0
        ? ['PARENT_MAGAZORD_PRODUCT_ID_MISSING']
        : []),
    ];
    const images = this.imageMappings
      ? await this.imageMappings.findByProductMapping(mapping.id)
      : [];
    const syncedImageCount = images.filter((image) => image.magazordImageId).length;
    const primaryImageReady = images.some(
      (image) => image.isPrimary && Boolean(mapping.magazordProductId),
    );
    const imageWarnings = [
      ...(images.length === 0 ? ['IMAGES_MISSING'] : []),
      ...(images.length > 0 && !mapping.magazordProductId
        ? ['PARENT_MAGAZORD_PRODUCT_ID_MISSING']
        : []),
      ...(images.length > 0 && !images.some((image) => image.isPrimary)
        ? ['PRIMARY_IMAGE_MISSING']
        : []),
    ];

    return {
      sku: mapping.sku,
      blingProductId: mapping.blingProductId,
      magazordProductId: mapping.magazordProductId,
      hasProductMapping: true,
      hasBlingProductId: Boolean(mapping.blingProductId),
      hasSku: Boolean(mapping.sku),
      hasName,
      hasCategoryMapping,
      hasMagazordCategoryId,
      hasBrandMapping,
      hasMagazordBrandId,
      hasMagazordProductId: Boolean(mapping.magazordProductId),
      hasRequiredFields,
      readyForMagazordSync: hasRequiredFields && hasCategoryMapping && hasBrandMapping,
      readyForMagazordSimpleSync: hasRequiredFields && hasCategoryMapping && hasMagazordCategoryId,
      hasVariations: variations.length > 0,
      variationCount: variations.length,
      syncedVariationCount,
      unsyncedVariationCount: variations.length - syncedVariationCount,
      readyForVariationSync: Boolean(mapping.magazordProductId && variations.length > 0),
      variationWarnings,
      imageCount: images.length,
      syncedImageCount,
      unsyncedImageCount: images.length - syncedImageCount,
      primaryImageReady,
      imageWarnings,
      warnings: Array.from(new Set(warnings)),
      lastSyncedAt: mapping.lastSyncedAt,
      lastError: mapping.lastError,
    };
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
