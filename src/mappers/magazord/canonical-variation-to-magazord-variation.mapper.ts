import { AttributeMapping, ProductMapping, ProductVariationMapping } from '@prisma/client';
import { ValidationDomainError } from '../../common/errors/domain-errors';
import { CanonicalProductVariation } from '../../domain/products/canonical-product.schema';
import { normalizeVariationAttributes } from '../../domain/products/product-variation-normalization';
import { MagazordProductVariationPayloadSchema } from '../../integrations/magazord/products/magazord-variations.schemas';
import { MagazordProductVariationPayload } from '../../integrations/magazord/products/magazord-variations.types';

export interface CanonicalVariationToMagazordOptions {
  allowMissingAttributes?: boolean;
}

export interface CanonicalVariationToMagazordResult {
  payload: MagazordProductVariationPayload;
  warnings: string[];
  missingRequirements: string[];
}

export class CanonicalVariationToMagazordVariationMapper {
  map(
    variation: CanonicalProductVariation,
    parentMapping: ProductMapping,
    variationMapping: ProductVariationMapping,
    attributeMappings: AttributeMapping[],
    options: CanonicalVariationToMagazordOptions = {},
  ): CanonicalVariationToMagazordResult {
    const warnings: string[] = [];
    const missingRequirements: string[] = [];

    if (!parentMapping.magazordProductId)
      missingRequirements.push('PARENT_MAGAZORD_PRODUCT_ID_MISSING');
    if (!variation.sku.trim()) throw new ValidationDomainError('Product variation SKU is required');
    if (!variation.name.trim())
      throw new ValidationDomainError('Product variation name is required');
    if (variationMapping.variationSku !== variation.sku) {
      warnings.push('VARIATION_MAPPING_SKU_DIFFERS_FROM_CANONICAL_VARIATION');
    }

    const attributes = normalizeVariationAttributes(variation.attributes ?? {});
    if (attributes.length === 0) {
      if (options.allowMissingAttributes ?? true) warnings.push('VARIATION_ATTRIBUTES_MISSING');
      else missingRequirements.push('VARIATION_ATTRIBUTES_MISSING');
    }

    const attributeMap = new Map(
      attributeMappings.map((mapping) => [mapping.normalizedName, mapping]),
    );
    const opcoes = attributes.map((attribute) => {
      const mapping = attributeMap.get(attribute.normalizedName);
      if (!mapping?.magazordAttributeId)
        warnings.push(`ATTRIBUTE_MAPPING_MISSING:${attribute.name}`);
      return {
        id: mapping?.magazordAttributeId ?? undefined,
        nome: mapping?.name ?? attribute.name,
        valor: attribute.value,
      };
    });

    const payload = removeUndefined({
      parentProductId: parentMapping.magazordProductId ?? '',
      codigo: variation.sku,
      nome: variation.name,
      opcoes,
      preco: variation.price,
      estoque: variation.stock,
      gtin: variation.ean,
      ncm: variation.ncm,
      cest: variation.cest,
      peso: variation.weight,
      dimensoes: variation.dimensions
        ? removeUndefined({
            largura: variation.dimensions.width,
            altura: variation.dimensions.height,
            profundidade: variation.dimensions.length,
          })
        : undefined,
      ativo: variation.active,
    });

    return {
      payload:
        missingRequirements.length === 0
          ? MagazordProductVariationPayloadSchema.parse(payload)
          : payload,
      warnings: Array.from(new Set(warnings)),
      missingRequirements,
    };
  }
}

function removeUndefined<T extends Record<string, unknown>>(value: T): T {
  return Object.fromEntries(
    Object.entries(value).filter(([, entryValue]) => entryValue !== undefined),
  ) as T;
}
