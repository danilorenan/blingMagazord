import { Injectable } from '@nestjs/common';
import { AttributeMappingService } from '../catalog/attribute-mapping.service';
import { SyncLogService } from '../sync/sync-log.service';
import { BlingProductToCanonicalMapper } from '../../mappers/bling/bling-product-to-canonical.mapper';
import { BlingVariationToCanonicalMapper } from '../../mappers/bling/bling-variation-to-canonical.mapper';
import { ProductMappingService } from './product-mapping.service';
import { ProductVariationParentNotFoundError } from './product-variation.errors';
import { ProductVariationMappingService } from './product-variation-mapping.service';

export interface ProductVariationPreparationResult {
  parentSku: string;
  productMappingId: string;
  totalVariations: number;
  prepared: number;
  skipped: number;
  errors: string[];
  warnings: string[];
  variations: {
    variationMappingId: string;
    variationSku: string;
    blingVariationId?: string | null;
    readyForMagazordVariationSync: boolean;
    missingAttributes: string[];
    warnings: string[];
  }[];
}

@Injectable()
export class ProductVariationPreparationService {
  private readonly productMapper = new BlingProductToCanonicalMapper();
  private readonly variationMapper = new BlingVariationToCanonicalMapper();

  constructor(
    private readonly productMappings: ProductMappingService,
    private readonly variationMappings: ProductVariationMappingService,
    private readonly attributes: AttributeMappingService,
    private readonly syncLogs: SyncLogService,
  ) {}

  async prepareVariationsFromBlingProduct(
    accountId: string,
    parentSku: string,
    rawBlingProduct: unknown,
  ): Promise<ProductVariationPreparationResult> {
    const parentMapping = await this.productMappings.findBySku(accountId, parentSku);
    if (!parentMapping) {
      throw new ProductVariationParentNotFoundError();
    }

    const { product } = this.productMapper.mapProduct(accountId, rawBlingProduct);
    const mappedVariations = this.variationMapper.extractVariationsFromBlingProduct(
      accountId,
      product,
      rawBlingProduct,
    );
    const warnings = mappedVariations.length === 0 ? ['PRODUCT_VARIATIONS_MISSING'] : [];
    const variations: ProductVariationPreparationResult['variations'] = [];

    for (const mapped of mappedVariations) {
      const missingAttributes: string[] = [];
      for (const attribute of mapped.attributes) {
        const found = await this.attributes.findByNormalizedName(
          accountId,
          attribute.normalizedName,
        );
        if (!found?.magazordAttributeId) {
          missingAttributes.push(attribute.name);
        }
      }

      const mapping = await this.variationMappings.upsertFromCanonicalVariation(
        accountId,
        parentMapping.id,
        mapped.variation,
      );
      variations.push({
        variationMappingId: mapping.id,
        variationSku: mapping.variationSku,
        blingVariationId: mapping.blingVariationId,
        readyForMagazordVariationSync: missingAttributes.length === 0,
        missingAttributes,
        warnings: [
          ...mapped.warnings,
          ...(missingAttributes.length ? ['ATTRIBUTE_MAPPING_MISSING'] : []),
        ],
      });
    }

    await this.syncLogs.logSuccess({
      accountId,
      entity: 'ProductVariationMapping',
      entityId: parentMapping.id,
      action: 'product_variation_preparation_succeeded',
      direction: 'BLING_TO_MAGAZORD',
      message: 'Bling product variations prepared locally',
      requestPayload: { parentSku },
      responsePayload: { totalVariations: mappedVariations.length },
    });

    return {
      parentSku,
      productMappingId: parentMapping.id,
      totalVariations: mappedVariations.length,
      prepared: variations.length,
      skipped: 0,
      errors: [],
      warnings,
      variations,
    };
  }

  async prepareSingleVariation(accountId: string, parentSku: string, rawVariation: unknown) {
    return this.prepareVariationsFromBlingProduct(accountId, parentSku, {
      id: 'manual-parent',
      codigo: parentSku,
      nome: parentSku,
      variacoes: [rawVariation],
    });
  }
}
