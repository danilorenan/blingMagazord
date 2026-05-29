import { Injectable } from '@nestjs/common';
import { AttributeMapping, BrandMapping, CategoryMapping } from '@prisma/client';
import {
  normalizeAttributeName,
  normalizeCatalogName,
  normalizeCategoryPath,
} from './catalog-normalization';
import { AttributeMappingService } from './attribute-mapping.service';
import { BrandMappingService } from './brand-mapping.service';
import { CategoryMappingService } from './category-mapping.service';
import { CatalogResolveResult } from './catalog.types';

export interface CategoryReference {
  blingCategoryId?: string;
  path?: string | string[];
  name?: string;
}

export interface BrandReference {
  blingBrandId?: string;
  name?: string;
}

export interface AttributeReference {
  blingAttributeId?: string;
  name?: string;
}

@Injectable()
export class CatalogResolverService {
  constructor(
    private readonly categories: CategoryMappingService,
    private readonly brands: BrandMappingService,
    private readonly attributes: AttributeMappingService,
  ) {}

  async resolveCategoryForProduct(
    accountId: string,
    input: CategoryReference,
  ): Promise<CatalogResolveResult<CategoryMapping>> {
    if (input.blingCategoryId) {
      const mapping = await this.categories.findByBlingCategoryId(accountId, input.blingCategoryId);
      if (mapping) {
        return { resolved: true, mapping, warnings: [] };
      }
    }

    const normalizedPath = input.path
      ? normalizeCategoryPath(input.path)
      : input.name
        ? normalizeCategoryPath(input.name)
        : undefined;
    if (normalizedPath) {
      const mapping = await this.categories.findByNormalizedPath(accountId, normalizedPath);
      if (mapping) {
        return { resolved: true, mapping, warnings: [] };
      }
    }

    return {
      resolved: false,
      missingReason: 'CATEGORY_MAPPING_NOT_FOUND',
      warnings: ['Category mapping must be prepared before product sync'],
    };
  }

  async resolveBrandForProduct(
    accountId: string,
    input: BrandReference,
  ): Promise<CatalogResolveResult<BrandMapping>> {
    if (input.blingBrandId) {
      const mapping = await this.brands.findByBlingBrandId(accountId, input.blingBrandId);
      if (mapping) {
        return { resolved: true, mapping, warnings: [] };
      }
    }

    if (input.name) {
      const mapping = await this.brands.findByNormalizedName(
        accountId,
        normalizeCatalogName(input.name),
      );
      if (mapping) {
        return { resolved: true, mapping, warnings: [] };
      }
    }

    return {
      resolved: false,
      missingReason: 'BRAND_MAPPING_NOT_FOUND',
      warnings: ['Brand mapping should be prepared before product sync'],
    };
  }

  async resolveAttributesForProduct(
    accountId: string,
    input: AttributeReference[],
  ): Promise<CatalogResolveResult<AttributeMapping[]>> {
    const mappings: AttributeMapping[] = [];
    const warnings: string[] = [];

    for (const attribute of input) {
      const mapping = attribute.name
        ? await this.attributes.findByNormalizedName(
            accountId,
            normalizeAttributeName(attribute.name),
          )
        : null;

      if (mapping) {
        mappings.push(mapping);
      } else {
        warnings.push(
          `Attribute mapping not found: ${attribute.name ?? attribute.blingAttributeId ?? 'unknown'}`,
        );
      }
    }

    return {
      resolved: warnings.length === 0,
      mapping: mappings,
      missingReason: warnings.length > 0 ? 'ATTRIBUTE_MAPPING_NOT_FOUND' : undefined,
      warnings,
    };
  }

  async assertCategoryReady(
    accountId: string,
    categoryReference: CategoryReference,
  ): Promise<CategoryMapping> {
    const result = await this.resolveCategoryForProduct(accountId, categoryReference);
    if (!result.resolved || !result.mapping) {
      throw new Error(result.missingReason ?? 'Category mapping not ready');
    }
    return result.mapping;
  }

  async assertBrandReady(accountId: string, brandReference: BrandReference): Promise<BrandMapping> {
    const result = await this.resolveBrandForProduct(accountId, brandReference);
    if (!result.resolved || !result.mapping) {
      throw new Error(result.missingReason ?? 'Brand mapping not ready');
    }
    return result.mapping;
  }
}
