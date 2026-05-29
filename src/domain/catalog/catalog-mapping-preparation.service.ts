import { Injectable } from '@nestjs/common';
import { AttributeMapping, BrandMapping, CategoryMapping } from '@prisma/client';
import { SyncLogService } from '../sync/sync-log.service';
import {
  calculateCatalogHash,
  normalizeAttributeName,
  normalizeCatalogName,
  normalizeCategoryPath,
} from './catalog-normalization';
import { AttributeMappingService } from './attribute-mapping.service';
import { BrandMappingService } from './brand-mapping.service';
import { CategoryMappingService } from './category-mapping.service';
import { CanonicalAttribute, CanonicalBrand, CanonicalCategory } from './catalog.schemas';

@Injectable()
export class CatalogMappingPreparationService {
  constructor(
    private readonly categories: CategoryMappingService,
    private readonly brands: BrandMappingService,
    private readonly attributes: AttributeMappingService,
    private readonly syncLogs: SyncLogService,
  ) {}

  async prepareCategoryMapping(
    accountId: string,
    category: CanonicalCategory,
  ): Promise<CategoryMapping> {
    const normalizedPath = category.path
      ? normalizeCategoryPath(category.path)
      : normalizeCategoryPath(category.name);
    const mapping = await this.categories.upsertManualMapping(accountId, {
      blingCategoryId: category.externalSource === 'BLING' ? category.externalId : undefined,
      magazordCategoryId: category.externalSource === 'MAGAZORD' ? category.externalId : undefined,
      parentBlingCategoryId:
        category.externalSource === 'BLING' ? category.parentExternalId : undefined,
      parentMagazordCategoryId:
        category.externalSource === 'MAGAZORD' ? category.parentExternalId : undefined,
      name: category.name,
      path: normalizedPath,
      sourceHash: calculateCatalogHash({
        externalSource: category.externalSource,
        externalId: category.externalId,
        name: category.name,
        path: normalizedPath,
      }),
      rawBlingPayload: category.externalSource === 'BLING' ? category.rawPayload : undefined,
      rawMagazordPayload: category.externalSource === 'MAGAZORD' ? category.rawPayload : undefined,
    });

    await this.syncLogs.logInfo({
      accountId,
      entity: 'CategoryMapping',
      entityId: mapping.id,
      action: 'catalog_category_mapping_updated',
      direction: 'INTERNAL',
      message: 'Category mapping prepared',
      requestPayload: { externalSource: category.externalSource, externalId: category.externalId },
    });

    return mapping;
  }

  async prepareBrandMapping(accountId: string, brand: CanonicalBrand): Promise<BrandMapping> {
    const mapping = await this.brands.upsertManualMapping(accountId, {
      blingBrandId: brand.externalSource === 'BLING' ? brand.externalId : undefined,
      magazordBrandId: brand.externalSource === 'MAGAZORD' ? brand.externalId : undefined,
      name: brand.name,
      sourceHash: calculateCatalogHash({
        externalSource: brand.externalSource,
        externalId: brand.externalId,
        normalizedName: normalizeCatalogName(brand.name),
      }),
      rawBlingPayload: brand.externalSource === 'BLING' ? brand.rawPayload : undefined,
      rawMagazordPayload: brand.externalSource === 'MAGAZORD' ? brand.rawPayload : undefined,
    });

    await this.syncLogs.logInfo({
      accountId,
      entity: 'BrandMapping',
      entityId: mapping.id,
      action: 'catalog_brand_mapping_updated',
      direction: 'INTERNAL',
      message: 'Brand mapping prepared',
      requestPayload: { externalSource: brand.externalSource, externalId: brand.externalId },
    });

    return mapping;
  }

  async prepareAttributeMapping(
    accountId: string,
    attribute: CanonicalAttribute,
  ): Promise<AttributeMapping> {
    const mapping = await this.attributes.upsertManualMapping(accountId, {
      blingAttributeId: attribute.externalSource === 'BLING' ? attribute.externalId : undefined,
      magazordAttributeId:
        attribute.externalSource === 'MAGAZORD' ? attribute.externalId : undefined,
      name: attribute.name,
      type: attribute.type,
      values: attribute.values,
      sourceHash: calculateCatalogHash({
        externalSource: attribute.externalSource,
        externalId: attribute.externalId,
        normalizedName: normalizeAttributeName(attribute.name),
        values: attribute.values,
      }),
      rawBlingPayload: attribute.externalSource === 'BLING' ? attribute.rawPayload : undefined,
      rawMagazordPayload:
        attribute.externalSource === 'MAGAZORD' ? attribute.rawPayload : undefined,
    });

    await this.syncLogs.logInfo({
      accountId,
      entity: 'AttributeMapping',
      entityId: mapping.id,
      action: 'catalog_attribute_mapping_updated',
      direction: 'INTERNAL',
      message: 'Attribute mapping prepared',
      requestPayload: {
        externalSource: attribute.externalSource,
        externalId: attribute.externalId,
      },
    });

    return mapping;
  }
}
