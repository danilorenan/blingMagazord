import {
  CanonicalProduct,
  CanonicalProductVariation,
} from '../../domain/products/canonical-product.schema';
import {
  normalizeCest,
  normalizeDimension,
  normalizeEan,
  normalizeNcm,
  normalizePrice,
  normalizeWeight,
} from '../../domain/products/product-normalization';
import {
  NormalizedVariationAttribute,
  normalizeVariationAttributes,
  normalizeVariationName,
  normalizeVariationSku,
} from '../../domain/products/product-variation-normalization';
import {
  ProductVariationDataValidationError,
  ProductVariationSkuMissingError,
} from '../../domain/products/product-variation.errors';
import {
  BlingProductVariationRawSchema,
  extractRawVariations,
} from '../../integrations/bling/products/bling-variations.schemas';

export interface CanonicalVariationMappingResult {
  variation: CanonicalProductVariation;
  attributes: NormalizedVariationAttribute[];
  warnings: string[];
}

export class BlingVariationToCanonicalMapper {
  extractVariationsFromBlingProduct(
    accountId: string,
    parentCanonicalProduct: CanonicalProduct,
    rawBlingProduct: unknown,
  ): CanonicalVariationMappingResult[] {
    return extractRawVariations(rawBlingProduct).map((rawVariation) =>
      this.mapVariation(accountId, parentCanonicalProduct, rawVariation),
    );
  }

  mapVariation(
    accountId: string,
    parentCanonicalProduct: CanonicalProduct,
    rawVariation: unknown,
  ): CanonicalVariationMappingResult {
    const raw = BlingProductVariationRawSchema.parse(rawVariation);
    const skuRaw = raw.codigo ?? raw.sku;
    if (!skuRaw) {
      throw new ProductVariationSkuMissingError();
    }

    let sku: string;
    try {
      sku = normalizeVariationSku(skuRaw);
    } catch {
      throw new ProductVariationSkuMissingError();
    }

    const attributes = normalizeVariationAttributes(raw.atributos ?? raw.variacao ?? raw.grade);
    const warnings = attributes.length === 0 ? ['VARIATION_ATTRIBUTES_MISSING'] : [];
    const attributeRecord = Object.fromEntries(
      attributes.map((attribute) => [attribute.name, attribute.value]),
    );

    try {
      const price = normalizePrice(raw.preco) ?? parentCanonicalProduct.price;
      const costPrice = normalizePrice(raw.precoCusto) ?? parentCanonicalProduct.costPrice;
      const stock = extractStock(raw.estoque);
      const weight =
        normalizeWeight(raw.pesoLiquido ?? raw.pesoBruto) ?? parentCanonicalProduct.weight;
      const dimensions = extractDimensions(raw.dimensoes) ?? parentCanonicalProduct.dimensions;
      const ean = normalizeEan(raw.gtin) ?? parentCanonicalProduct.ean;
      const ncm = normalizeNcm(raw.ncm) ?? parentCanonicalProduct.ncm;
      const cest = normalizeCest(raw.cest) ?? parentCanonicalProduct.cest;
      const name = normalizeVariationName(parentCanonicalProduct.name, raw.nome, attributeRecord);

      return {
        variation: {
          accountId,
          externalSource: 'BLING',
          externalId: raw.id ?? sku,
          parentExternalId: parentCanonicalProduct.externalId,
          parentSku: parentCanonicalProduct.sku,
          sku,
          name,
          attributes: attributeRecord,
          price: price ?? undefined,
          costPrice: costPrice ?? undefined,
          stock: stock ?? undefined,
          ean: ean ?? undefined,
          ncm: ncm ?? undefined,
          cest: cest ?? undefined,
          weight: weight ?? undefined,
          dimensions,
          active: normalizeActive(raw.situacao),
          rawPayload: raw,
        },
        attributes,
        warnings,
      };
    } catch (error) {
      throw new ProductVariationDataValidationError(
        error instanceof Error ? error.message : 'Invalid variation payload',
      );
    }
  }
}

function extractStock(value: unknown): number | undefined {
  if (typeof value === 'number') return value < 0 ? undefined : value;
  if (typeof value === 'string') {
    const parsed = Number(value.replace(',', '.'));
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
  }
  if (isRecord(value)) {
    const candidate = value.saldoFisicoTotal ?? value.saldo ?? value.quantidade;
    if (typeof candidate === 'number') return candidate < 0 ? undefined : candidate;
    if (typeof candidate === 'string') {
      const parsed = Number(candidate.replace(',', '.'));
      return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
    }
  }
  return undefined;
}

function extractDimensions(value: unknown) {
  if (!isRecord(value)) return undefined;
  const width = normalizeDimension(value.largura as string | number | null | undefined);
  const height = normalizeDimension(value.altura as string | number | null | undefined);
  const length = normalizeDimension(
    (value.profundidade ?? value.comprimento) as string | number | null | undefined,
  );
  return { width: width ?? undefined, height: height ?? undefined, length: length ?? undefined };
}

function normalizeActive(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string')
    return !['I', 'INATIVO', '0', 'false'].includes(value.toUpperCase());
  return true;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
