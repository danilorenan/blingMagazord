import { BrandMapping, CategoryMapping, ProductMapping } from '@prisma/client';
import { ValidationDomainError } from '../../common/errors/domain-errors';
import { CanonicalProduct } from '../../domain/products/canonical-product.schema';
import { MagazordSimpleProductPayloadSchema } from '../../integrations/magazord/products/magazord-products.schemas';
import { MagazordSimpleProductPayload } from '../../integrations/magazord/products/magazord-products.types';

export interface MagazordSimpleProductMapperOptions {
  allowMissingBrand?: boolean;
}

export interface MagazordSimpleProductMapperResult {
  payload: MagazordSimpleProductPayload;
  warnings: string[];
  missingRequirements: string[];
}

export class CanonicalProductToMagazordSimpleProductMapper {
  map(
    product: CanonicalProduct,
    productMapping: ProductMapping,
    categoryMapping: CategoryMapping | undefined,
    brandMapping: BrandMapping | undefined,
    options: MagazordSimpleProductMapperOptions = {},
  ): MagazordSimpleProductMapperResult {
    const warnings: string[] = [];
    const missingRequirements: string[] = [];

    if (!product.sku.trim()) {
      throw new ValidationDomainError('Product SKU is required');
    }
    if (!product.name.trim()) {
      throw new ValidationDomainError('Product name is required');
    }
    if (productMapping.sku !== product.sku) {
      warnings.push('PRODUCT_MAPPING_SKU_DIFFERS_FROM_CANONICAL_PRODUCT');
    }

    if (!categoryMapping?.magazordCategoryId) {
      missingRequirements.push('CATEGORY_MAPPING_MISSING');
    }

    if (!brandMapping?.magazordBrandId) {
      if (options.allowMissingBrand ?? true) {
        warnings.push('BRAND_MAPPING_MISSING');
      } else {
        missingRequirements.push('BRAND_MAPPING_MISSING');
      }
    }

    const payload = removeUndefined({
      codigo: product.sku,
      nome: product.name,
      descricao: product.description,
      descricaoCurta: product.shortDescription,
      categoriaId: categoryMapping?.magazordCategoryId ?? '',
      marcaId: brandMapping?.magazordBrandId,
      gtin: product.ean,
      ncm: product.ncm,
      cest: product.cest,
      peso: product.weight,
      dimensoes: product.dimensions
        ? removeUndefined({
            largura: product.dimensions.width,
            altura: product.dimensions.height,
            profundidade: product.dimensions.length,
          })
        : undefined,
      unidade: product.unit,
      ativo: product.active,
      preco: product.price,
      estoque: product.stock,
    });

    if (missingRequirements.length === 0) {
      return {
        payload: MagazordSimpleProductPayloadSchema.parse(payload),
        warnings,
        missingRequirements,
      };
    }

    return {
      payload: payload as MagazordSimpleProductPayload,
      warnings,
      missingRequirements,
    };
  }
}

function removeUndefined<T extends Record<string, unknown>>(value: T): T {
  return Object.fromEntries(
    Object.entries(value).filter(([, entryValue]) => entryValue !== undefined),
  ) as T;
}
