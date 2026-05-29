import { CanonicalProduct } from '../../domain/products/canonical-product.schema';
import {
  normalizeCest,
  normalizeDimension,
  normalizeEan,
  normalizeNcm,
  normalizePrice,
  normalizeProductName,
  normalizeSku,
  normalizeWeight,
} from '../../domain/products/product-normalization';
import {
  BlingProductDataValidationError,
  BlingProductNameMissingError,
  BlingProductSkuMissingError,
} from '../../domain/products/product.errors';
import { BlingProductRawSchema } from '../../integrations/bling/products/bling-products.schemas';

export interface BlingProductCanonicalResult {
  product: CanonicalProduct;
  warnings: string[];
}

export class BlingProductToCanonicalMapper {
  mapProduct(accountId: string, raw: unknown): BlingProductCanonicalResult {
    const product = BlingProductRawSchema.parse(raw);
    const warnings: string[] = [];

    if (!product.codigo) {
      throw new BlingProductSkuMissingError();
    }
    if (!product.nome) {
      throw new BlingProductNameMissingError();
    }

    const sku = normalizeSku(product.codigo);
    const name = normalizeProductName(product.nome);
    const price = safeNumber(
      () => normalizePrice(product.preco),
      'Product price cannot be negative',
    );
    const costPrice = safeNumber(
      () => normalizePrice(product.precoCusto),
      'Product cost price cannot be negative',
    );
    const weight = safeNumber(
      () => normalizeWeight(product.pesoLiquido ?? product.pesoBruto),
      'Product weight cannot be negative',
    );
    const dimensions = mapDimensions(product.dimensoes);
    const ean = normalizeEan(product.gtin ?? product.gtinEmbalagem);
    const ncm = normalizeNcm(product.ncm);
    const cest = normalizeCest(product.cest);

    if ((product.gtin || product.gtinEmbalagem) && !ean) {
      warnings.push('EAN_INVALID');
    }
    if (product.ncm && !ncm) {
      warnings.push('NCM_INVALID');
    }
    if (!product.categoria) {
      warnings.push('CATEGORY_MISSING');
    }
    if (!product.marca) {
      warnings.push('BRAND_MISSING');
    }
    if (weight === null) {
      warnings.push('WEIGHT_MISSING');
    }
    if (!dimensions) {
      warnings.push('DIMENSIONS_MISSING');
    }

    return {
      product: {
        accountId,
        externalSource: 'BLING',
        externalId: product.id,
        sku,
        name,
        description: product.descricao,
        shortDescription: product.descricaoCurta,
        type: mapProductType(product.formato ?? product.tipo),
        active: product.situacao ? product.situacao.toUpperCase() !== 'INATIVO' : true,
        brand: extractName(product.marca),
        category: extractCategoryName(product.categoria),
        price: price ?? undefined,
        costPrice: costPrice ?? undefined,
        stock: extractStock(product.estoque),
        ean: ean ?? undefined,
        ncm: ncm ?? undefined,
        cest: cest ?? undefined,
        weight: weight ?? undefined,
        dimensions,
        unit: product.unidade,
        images: [],
        variations: [],
        rawPayload: product,
      },
      warnings,
    };
  }
}

function safeNumber(callback: () => number | null, message: string): number | null {
  try {
    return callback();
  } catch {
    throw new BlingProductDataValidationError(message);
  }
}

function mapDimensions(dimensions: Record<string, unknown> | undefined) {
  if (!dimensions) {
    return undefined;
  }
  const width = normalizeDimensionValue(dimensions.largura ?? dimensions.width);
  const height = normalizeDimensionValue(dimensions.altura ?? dimensions.height);
  const length = normalizeDimensionValue(
    dimensions.profundidade ?? dimensions.comprimento ?? dimensions.length,
  );
  if (width === undefined && height === undefined && length === undefined) {
    return undefined;
  }
  return { width, height, length };
}

function normalizeDimensionValue(value: unknown): number | undefined {
  try {
    return (
      normalizeDimension(
        typeof value === 'number' || typeof value === 'string' ? value : undefined,
      ) ?? undefined
    );
  } catch {
    throw new BlingProductDataValidationError('Product dimension cannot be negative');
  }
}

function extractName(value: unknown): string | undefined {
  if (typeof value === 'string') {
    return value;
  }
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const name = record.nome ?? record.descricao;
    return typeof name === 'string' ? name : undefined;
  }
  return undefined;
}

function extractCategoryName(value: unknown): string | undefined {
  return extractName(value);
}

function extractStock(value: unknown): number | undefined {
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const quantity = record.saldoFisicoTotal ?? record.saldoVirtualTotal ?? record.quantidade;
    const normalized = normalizePrice(
      typeof quantity === 'number' || typeof quantity === 'string' ? quantity : undefined,
    );
    return normalized ?? undefined;
  }
  const normalized = normalizePrice(
    typeof value === 'number' || typeof value === 'string' ? value : undefined,
  );
  return normalized ?? undefined;
}

function mapProductType(value: string | undefined): CanonicalProduct['type'] {
  const normalized = value?.toUpperCase();
  if (normalized?.includes('KIT')) {
    return 'KIT';
  }
  if (normalized?.includes('VARIACAO') || normalized?.includes('VARIAÇÃO')) {
    return 'VARIATION_PARENT';
  }
  return 'SIMPLE';
}
