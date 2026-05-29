import { CanonicalProductStock } from '../../domain/products/canonical-product.schema';
import {
  normalizeOptionalStockQuantity,
  normalizeWarehouseId,
} from '../../domain/products/product-stock-normalization';
import {
  ProductStockDataValidationError,
  ProductStockMissingError,
} from '../../domain/products/product-stock.errors';
import {
  BlingProductStockRawSchema,
  BlingVariationStockRawSchema,
  extractRawStockVariations,
} from '../../integrations/bling/products/bling-stocks.schemas';

export interface BlingStockMappingResult {
  stock: CanonicalProductStock;
  warnings: string[];
}

export class BlingStockToCanonicalMapper {
  mapProductStock(accountId: string, rawBlingProduct: unknown): BlingStockMappingResult {
    const raw = BlingProductStockRawSchema.parse(rawBlingProduct);
    const sku = normalizeSku(raw.codigo);
    const quantity = extractRequiredStock(raw);
    const availableQuantity = normalizeOptionalStockQuantity(raw.quantidadeDisponivel);
    const deposit = extractDeposit(raw.deposito ?? raw.depositos);

    return {
      stock: {
        accountId,
        externalSource: 'BLING',
        sku,
        productExternalId: raw.id !== undefined ? String(raw.id) : undefined,
        quantity,
        availableQuantity: availableQuantity ?? undefined,
        warehouseId: deposit.id ?? undefined,
        warehouseName: deposit.name ?? undefined,
        managesStock: true,
        active: true,
        rawPayload: raw,
      },
      warnings: [],
    };
  }

  mapVariationStock(
    accountId: string,
    parentSku: string,
    rawVariation: unknown,
  ): BlingStockMappingResult {
    const raw = BlingVariationStockRawSchema.parse(rawVariation);
    const variationSku = normalizeSku(raw.codigo);
    const quantity = extractRequiredStock(raw);
    const availableQuantity = normalizeOptionalStockQuantity(raw.quantidadeDisponivel);
    const deposit = extractDeposit(raw.deposito ?? raw.depositos);

    return {
      stock: {
        accountId,
        externalSource: 'BLING',
        sku: variationSku,
        variationSku,
        variationExternalId: raw.id !== undefined ? String(raw.id) : undefined,
        quantity,
        availableQuantity: availableQuantity ?? undefined,
        warehouseId: deposit.id ?? undefined,
        warehouseName: deposit.name ?? undefined,
        managesStock: true,
        active: true,
        rawPayload: { parentSku, ...(raw as Record<string, unknown>) },
      },
      warnings: [],
    };
  }

  extractStocksFromBlingProduct(
    accountId: string,
    rawBlingProduct: unknown,
  ): BlingStockMappingResult[] {
    const results = [this.mapProductStock(accountId, rawBlingProduct)];
    const product = BlingProductStockRawSchema.parse(rawBlingProduct);
    for (const variation of extractRawStockVariations(product)) {
      try {
        results.push(this.mapVariationStock(accountId, normalizeSku(product.codigo), variation));
      } catch (error) {
        if (error instanceof ProductStockMissingError) {
          continue;
        }
        throw error;
      }
    }
    return results;
  }
}

function normalizeSku(value: unknown): string {
  if (typeof value !== 'string') {
    throw new ProductStockDataValidationError('Product SKU is required');
  }
  const normalized = value.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
  if (!normalized) throw new ProductStockDataValidationError('Product SKU is required');
  return normalized;
}

function extractRequiredStock(raw: Record<string, unknown>): number {
  for (const key of ['estoque', 'saldo', 'quantidade', 'estoqueAtual']) {
    const normalized = normalizeOptionalStockQuantity(raw[key]);
    if (normalized !== null) return normalized;
  }
  throw new ProductStockMissingError();
}

function extractDeposit(rawDeposit: unknown): { id: string | null; name: string | undefined } {
  const firstDeposit = Array.isArray(rawDeposit) ? firstArrayItem(rawDeposit) : rawDeposit;
  if (!firstDeposit || typeof firstDeposit !== 'object') return { id: null, name: undefined };
  const record = firstDeposit as Record<string, unknown>;
  const rawId = record.id ?? record.codigo ?? record.depositoId;
  const id =
    typeof rawId === 'string' || typeof rawId === 'number' ? normalizeWarehouseId(rawId) : null;
  const name =
    typeof record.nome === 'string'
      ? record.nome.trim()
      : typeof record.descricao === 'string'
        ? record.descricao.trim()
        : undefined;
  return { id, name: name !== undefined && name.length > 0 ? name : undefined };
}

function firstArrayItem(value: unknown[]): unknown {
  return value.length > 0 ? value[0] : undefined;
}
