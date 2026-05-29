import { ProductType, SyncStatus } from '@prisma/client';
import {
  calculatePriceSourceHash,
  comparePriceValues,
  normalizeCurrency,
  normalizeOptionalPriceValue,
  normalizePriceValue,
} from '../../src/domain/products/product-price-normalization';
import { ProductPriceParentNotSyncedError } from '../../src/domain/products/product-price.errors';
import { ProductPriceSyncService } from '../../src/domain/products/product-price-sync.service';
import { BlingPriceToCanonicalMapper } from '../../src/mappers/bling/bling-price-to-canonical.mapper';
import { CanonicalPriceToMagazordPriceMapper } from '../../src/mappers/magazord/canonical-price-to-magazord-price.mapper';

const rawProduct = {
  id: 'bling-prod-price-1',
  codigo: 'SKU-PRECO-1',
  preco: 'R$ 99,90',
  precoPromocional: '89,90',
  precoCusto: 50,
};

describe('product price sync', () => {
  it('normalizes price values and hashes deterministically', () => {
    expect(normalizePriceValue(99.9)).toBe(99.9);
    expect(normalizePriceValue('99.90')).toBe(99.9);
    expect(normalizePriceValue('99,90')).toBe(99.9);
    expect(normalizePriceValue('R$ 99,90')).toBe(99.9);
    expect(() => normalizePriceValue(-1)).toThrow('Product price cannot be negative');
    expect(normalizeOptionalPriceValue('')).toBeNull();
    expect(normalizeCurrency()).toBe('BRL');
    expect(normalizeCurrency('usd')).toBe('USD');
    expect(comparePriceValues(99.9, 99.9)).toBe(true);
    expect(calculatePriceSourceHash({ sku: 'A', price: 10 })).toBe(
      calculatePriceSourceHash({ price: 10, sku: 'A' }),
    );
  });

  it('maps Bling product and variation prices to canonical price', () => {
    const mapper = new BlingPriceToCanonicalMapper();
    const product = mapper.mapProductPrice('account-1', rawProduct);
    expect(product.price).toMatchObject({
      accountId: 'account-1',
      externalSource: 'BLING',
      sku: 'SKU-PRECO-1',
      price: 99.9,
      promotionalPrice: 89.9,
      costPrice: 50,
      currency: 'BRL',
    });
    const variation = mapper.mapVariationPrice(
      'account-1',
      'SKU-PRECO-1',
      { id: 'var-1', codigo: 'SKU-PRECO-1-AZUL', preco: undefined },
      product.price,
    );
    expect(variation.price).toMatchObject({ sku: 'SKU-PRECO-1-AZUL', price: 99.9 });
    expect(() => mapper.mapProductPrice('account-1', { codigo: 'SKU', preco: -1 })).toThrow();
  });

  it('maps canonical price to Magazord payload and requires ids', () => {
    const mapper = new CanonicalPriceToMagazordPriceMapper();
    const result = mapper.map(
      canonicalPrice(),
      productMapping({ magazordProductId: 'mag-prod-1' }),
    );
    expect(result.payload).toMatchObject({
      productId: 'mag-prod-1',
      sku: 'SKU-PRECO-1',
      price: 99.9,
      promotionalPrice: 89.9,
      currency: 'BRL',
    });
    const missing = mapper.map(canonicalPrice(), productMapping({ magazordProductId: null }));
    expect(missing.missingRequirements).toContain('MAGAZORD_PRODUCT_ID_MISSING');
  });

  it('dry-runs, syncs and skips unchanged product price', async () => {
    const service = createPriceService({
      parent: productMapping({ magazordProductId: 'mag-prod-1' }),
      latest: null,
    });
    const dryRun = await service.dryRunSyncProductPrice('account-1', 'SKU-PRECO-1');
    expect(dryRun).toMatchObject({ action: 'DRY_RUN', ready: true });
    const synced = await service.syncProductPrice('account-1', 'SKU-PRECO-1');
    expect(synced).toMatchObject({ action: 'UPDATED', status: 'SYNCED' });

    const skipped = createPriceService({
      parent: productMapping({ magazordProductId: 'mag-prod-1' }),
      latest: { newPrice: 99.9, newPromotionalPrice: 89.9, targetHash: null },
    });
    const result = await skipped.syncProductPrice('account-1', 'SKU-PRECO-1');
    expect(result.action).toBe('SKIPPED');
  });

  it('blocks product price sync when parent is not synced', async () => {
    const service = createPriceService({
      parent: productMapping({ magazordProductId: null }),
      latest: null,
    });
    await expect(service.syncProductPrice('account-1', 'SKU-PRECO-1')).rejects.toBeInstanceOf(
      ProductPriceParentNotSyncedError,
    );
  });
});

function createPriceService(input: { parent: ReturnType<typeof productMapping>; latest: unknown }) {
  return new ProductPriceSyncService(
    {
      findBySku: jest.fn().mockResolvedValue(input.parent),
    } as never,
    {
      findByVariationSku: jest.fn().mockResolvedValue(null),
    } as never,
    {
      findLatest: jest.fn().mockResolvedValue(input.latest),
      listBySku: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({}),
    } as never,
    {
      upsertPrice: jest.fn().mockResolvedValue({ rawPayload: { ok: true } }),
    } as never,
    {
      buildKey: jest.fn().mockReturnValue('key'),
      acquireLock: jest.fn().mockResolvedValue({}),
      markCompleted: jest.fn().mockResolvedValue({}),
      markFailed: jest.fn().mockResolvedValue({}),
    } as never,
    {
      logSuccess: jest.fn().mockResolvedValue({}),
      logInfo: jest.fn().mockResolvedValue({}),
      logError: jest.fn().mockResolvedValue({}),
    } as never,
  );
}

function canonicalPrice() {
  return {
    accountId: 'account-1',
    externalSource: 'BLING' as const,
    sku: 'SKU-PRECO-1',
    productExternalId: 'bling-prod-price-1',
    price: 99.9,
    promotionalPrice: 89.9,
    costPrice: 50,
    currency: 'BRL',
    active: true,
    rawPayload: rawProduct,
  };
}

function productMapping(input: { magazordProductId: string | null }) {
  return {
    id: 'product-map-1',
    accountId: 'account-1',
    sku: 'SKU-PRECO-1',
    blingProductId: 'bling-prod-price-1',
    magazordProductId: input.magazordProductId,
    productType: ProductType.SIMPLE,
    syncStatus: SyncStatus.SYNCED,
    sourceHash: 'source',
    targetHash: 'target',
    rawBlingPayload: rawProduct,
    rawMagazordPayload: null,
    lastSyncedAt: null,
    lastError: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}
