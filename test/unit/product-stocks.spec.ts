import { ProductType, SyncStatus } from '@prisma/client';
import {
  calculateStockSourceHash,
  compareStockValues,
  normalizeOptionalStockQuantity,
  normalizeStockQuantity,
  normalizeWarehouseId,
} from '../../src/domain/products/product-stock-normalization';
import { ProductStockParentNotSyncedError } from '../../src/domain/products/product-stock.errors';
import { ProductStockSyncService } from '../../src/domain/products/product-stock-sync.service';
import { BlingStockToCanonicalMapper } from '../../src/mappers/bling/bling-stock-to-canonical.mapper';
import { CanonicalStockToMagazordStockMapper } from '../../src/mappers/magazord/canonical-stock-to-magazord-stock.mapper';

const rawProduct = {
  id: 'bling-prod-stock-1',
  codigo: 'SKU-ESTOQUE-1',
  estoque: '25,5',
  quantidadeDisponivel: '20.5',
  deposito: { id: 1, nome: 'Principal' },
};

describe('product stock sync', () => {
  it('normalizes stock values and hashes deterministically', () => {
    expect(normalizeStockQuantity(10)).toBe(10);
    expect(normalizeStockQuantity('10')).toBe(10);
    expect(normalizeStockQuantity('10.5')).toBe(10.5);
    expect(normalizeStockQuantity('10,5')).toBe(10.5);
    expect(() => normalizeStockQuantity(-1)).toThrow('Product stock cannot be negative');
    expect(normalizeOptionalStockQuantity('')).toBeNull();
    expect(normalizeWarehouseId(123)).toBe('123');
    expect(compareStockValues(10, 10.0)).toBe(true);
    expect(calculateStockSourceHash({ sku: 'A', quantity: 10 })).toBe(
      calculateStockSourceHash({ quantity: 10, sku: 'A' }),
    );
  });

  it('maps Bling product and variation stocks to canonical stock', () => {
    const mapper = new BlingStockToCanonicalMapper();
    const product = mapper.mapProductStock('account-1', rawProduct);
    expect(product.stock).toMatchObject({
      accountId: 'account-1',
      externalSource: 'BLING',
      sku: 'SKU-ESTOQUE-1',
      quantity: 25.5,
      availableQuantity: 20.5,
      warehouseId: '1',
    });
    const variation = mapper.mapVariationStock('account-1', 'SKU-ESTOQUE-1', {
      id: 'var-1',
      codigo: 'SKU-ESTOQUE-1-AZUL',
      saldo: 7,
    });
    expect(variation.stock).toMatchObject({ sku: 'SKU-ESTOQUE-1-AZUL', quantity: 7 });
    expect(() => mapper.mapProductStock('account-1', { codigo: 'SKU', estoque: -1 })).toThrow();
  });

  it('maps canonical stock to Magazord payload and requires ids', () => {
    const mapper = new CanonicalStockToMagazordStockMapper();
    const result = mapper.map(
      canonicalStock(),
      productMapping({ magazordProductId: 'mag-prod-1' }),
    );
    expect(result.payload).toMatchObject({
      productId: 'mag-prod-1',
      sku: 'SKU-ESTOQUE-1',
      quantity: 25.5,
      availableQuantity: 20.5,
      warehouseId: '1',
    });
    const missing = mapper.map(canonicalStock(), productMapping({ magazordProductId: null }));
    expect(missing.missingRequirements).toContain('MAGAZORD_PRODUCT_ID_MISSING');
  });

  it('dry-runs, syncs and skips unchanged product stock', async () => {
    const service = createStockService({
      parent: productMapping({ magazordProductId: 'mag-prod-1' }),
      latest: null,
    });
    const dryRun = await service.dryRunSyncProductStock('account-1', 'SKU-ESTOQUE-1');
    expect(dryRun).toMatchObject({ action: 'DRY_RUN', ready: true });
    const synced = await service.syncProductStock('account-1', 'SKU-ESTOQUE-1');
    expect(synced).toMatchObject({ action: 'UPDATED', status: 'SYNCED' });

    const skipped = createStockService({
      parent: productMapping({ magazordProductId: 'mag-prod-1' }),
      latest: { newStock: 25.5, availableStock: 20.5, targetHash: null },
    });
    const result = await skipped.syncProductStock('account-1', 'SKU-ESTOQUE-1');
    expect(result.action).toBe('SKIPPED');
  });

  it('blocks product stock sync when parent is not synced', async () => {
    const service = createStockService({
      parent: productMapping({ magazordProductId: null }),
      latest: null,
    });
    await expect(service.syncProductStock('account-1', 'SKU-ESTOQUE-1')).rejects.toBeInstanceOf(
      ProductStockParentNotSyncedError,
    );
  });
});

function createStockService(input: { parent: ReturnType<typeof productMapping>; latest: unknown }) {
  return new ProductStockSyncService(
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
      upsertStock: jest.fn().mockResolvedValue({ rawPayload: { ok: true } }),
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

function canonicalStock() {
  return {
    accountId: 'account-1',
    externalSource: 'BLING' as const,
    sku: 'SKU-ESTOQUE-1',
    productExternalId: 'bling-prod-stock-1',
    quantity: 25.5,
    availableQuantity: 20.5,
    warehouseId: '1',
    warehouseName: 'Principal',
    active: true,
    rawPayload: rawProduct,
  };
}

function productMapping(input: { magazordProductId: string | null }) {
  return {
    id: 'product-map-1',
    accountId: 'account-1',
    sku: 'SKU-ESTOQUE-1',
    blingProductId: 'bling-prod-stock-1',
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
