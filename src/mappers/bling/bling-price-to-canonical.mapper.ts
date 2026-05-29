import { CanonicalProductPrice } from '../../domain/products/canonical-product.schema';
import {
  normalizeCurrency,
  normalizeOptionalPriceValue,
  normalizePriceValue,
} from '../../domain/products/product-price-normalization';
import {
  ProductPriceDataValidationError,
  ProductPriceMissingError,
} from '../../domain/products/product-price.errors';
import {
  BlingProductPriceRawSchema,
  BlingVariationPriceRawSchema,
  extractRawPriceVariations,
} from '../../integrations/bling/products/bling-prices.schemas';

export interface CanonicalPriceMappingResult {
  price: CanonicalProductPrice;
  warnings: string[];
}

export class BlingPriceToCanonicalMapper {
  mapProductPrice(accountId: string, rawBlingProduct: unknown): CanonicalPriceMappingResult {
    const raw = BlingProductPriceRawSchema.parse(rawBlingProduct);
    const sku = raw.codigo ?? raw.sku;
    if (!sku) throw new ProductPriceDataValidationError('Product SKU is required');
    return this.toCanonical(accountId, raw, sku, raw.id, undefined, undefined);
  }

  mapVariationPrice(
    accountId: string,
    parentSku: string,
    rawVariation: unknown,
    parentPrice?: CanonicalProductPrice,
  ): CanonicalPriceMappingResult {
    const raw = BlingVariationPriceRawSchema.parse(rawVariation);
    const sku = raw.codigo ?? raw.sku;
    if (!sku) throw new ProductPriceDataValidationError('Product variation SKU is required');
    return this.toCanonical(accountId, raw, parentSku, undefined, sku, raw.id, parentPrice);
  }

  extractPricesFromBlingProduct(
    accountId: string,
    rawBlingProduct: unknown,
  ): CanonicalPriceMappingResult[] {
    const product = this.mapProductPrice(accountId, rawBlingProduct);
    const variations = extractRawPriceVariations(rawBlingProduct).map((variation) =>
      this.mapVariationPrice(accountId, product.price.sku, variation, product.price),
    );
    return [product, ...variations];
  }

  private toCanonical(
    accountId: string,
    raw: Record<string, unknown>,
    sku: string,
    productExternalId?: string,
    variationSku?: string,
    variationExternalId?: string,
    fallback?: CanonicalProductPrice,
  ): CanonicalPriceMappingResult {
    const priceCandidate = raw.preco ?? raw.valorVenda ?? raw.valor ?? fallback?.price;
    if (priceCandidate === undefined || priceCandidate === '') {
      throw new ProductPriceMissingError();
    }
    const price = normalizePriceValue(priceCandidate);
    const promotionalPrice = normalizeOptionalPriceValue(
      raw.precoPromocional ?? raw.valorPromocional ?? fallback?.promotionalPrice,
    );
    const costPrice = normalizeOptionalPriceValue(raw.precoCusto ?? fallback?.costPrice);
    const warnings =
      promotionalPrice !== null && promotionalPrice > price
        ? ['PROMOTIONAL_PRICE_GREATER_THAN_PRICE']
        : [];
    return {
      price: {
        accountId,
        externalSource: 'BLING',
        sku: variationSku ?? sku,
        productExternalId,
        variationSku,
        variationExternalId,
        price,
        promotionalPrice: promotionalPrice ?? undefined,
        costPrice: costPrice ?? undefined,
        currency: normalizeCurrency(typeof raw.moeda === 'string' ? raw.moeda : undefined),
        active: normalizeActive(raw.situacao),
        rawPayload: raw,
      },
      warnings,
    };
  }
}

function normalizeActive(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string')
    return !['I', 'INATIVO', '0', 'false'].includes(value.toUpperCase());
  return true;
}
