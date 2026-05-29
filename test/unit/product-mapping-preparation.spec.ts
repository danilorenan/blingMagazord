import { ProductMappingService } from '../../src/domain/products/product-mapping.service';
import { ProductPreparationService } from '../../src/domain/products/product-preparation.service';
import { ProductReadinessService } from '../../src/domain/products/product-readiness.service';
import {
  BlingProductMappingConflictError,
  ProductManualMappingUnsafePayloadError,
} from '../../src/domain/products/product.errors';
import { DatabaseService } from '../../src/database/database.service';
import { ProductVariationMappingService } from '../../src/domain/products/product-variation-mapping.service';

const rawProduct = {
  id: 'bling-prod-1',
  codigo: 'SKU-001',
  nome: 'Produto Teste',
  preco: 99.9,
  marca: 'Minha Marca',
  categoria: { id: 'bling-cat-1', descricao: 'Vestidos' },
};

describe('product mapping and preparation services', () => {
  it('upserts ProductMapping idempotently and rejects SKU conflicts', async () => {
    const database = createDatabaseMock();
    const service = new ProductMappingService(database as unknown as DatabaseService);

    const first = await service.upsertFromCanonicalProduct('account-1', canonicalProduct());
    const second = await service.upsertFromCanonicalProduct('account-1', canonicalProduct());
    expect(first.id).toBe(second.id);
    expect(database.productMapping.upsert).toHaveBeenCalledTimes(2);

    database.productMapping.findUnique.mockResolvedValueOnce({
      ...first,
      blingProductId: 'other-bling-product',
    });
    await expect(
      service.upsertFromCanonicalProduct('account-1', canonicalProduct()),
    ).rejects.toBeInstanceOf(BlingProductMappingConflictError);
  });

  it('upserts manual ProductMapping locally without marking external sync', async () => {
    const database = createDatabaseMock();
    const service = new ProductMappingService(database as unknown as DatabaseService);

    const mapping = await service.upsertManualMapping('account-1', {
      sku: '57078117-25-MARI',
      blingProductId: 'BLING_PRODUCT_ID',
      magazordProductId: '58381',
      source: 'MANUAL_REAL_ORDER_PREP',
      note: 'Mapping manual para dry-run',
    });

    expect(mapping.syncStatus).toBe('SKIPPED');
    expect(database.productMapping.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { accountId_sku: { accountId: 'account-1', sku: '57078117-25-MARI' } },
        create: expect.objectContaining({
          syncStatus: 'SKIPPED',
          blingProductId: 'BLING_PRODUCT_ID',
          magazordProductId: '58381',
        }),
        update: expect.objectContaining({
          syncStatus: 'SKIPPED',
          blingProductId: 'BLING_PRODUCT_ID',
          magazordProductId: '58381',
        }),
      }),
    );
  });

  it('rejects unsafe manual ProductMapping payloads', async () => {
    const database = createDatabaseMock();
    const service = new ProductMappingService(database as unknown as DatabaseService);

    await expect(
      service.upsertManualMapping('account-1', {
        sku: 'SKU-001',
        magazordProductId: '58381',
        note: 'Authorization: Bearer token',
      }),
    ).rejects.toBeInstanceOf(ProductManualMappingUnsafePayloadError);
    expect(database.productMapping.upsert).not.toHaveBeenCalled();
  });

  it('upserts manual ProductVariationMapping locally with existing parent', async () => {
    const database = createDatabaseMock();
    const service = new ProductVariationMappingService(database as unknown as DatabaseService);

    const mapping = await service.upsertManualVariationMapping(
      'account-1',
      {
        id: 'product-map-1',
        accountId: 'account-1',
        sku: 'SKU-PAI',
        blingProductId: 'bling-prod-1',
        magazordProductId: '58381',
        productType: 'SIMPLE',
        syncStatus: 'SKIPPED',
        lastSyncedAt: null,
        lastError: null,
        sourceHash: null,
        targetHash: null,
        rawBlingPayload: null,
        rawMagazordPayload: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        variationSku: '57078117-25-MARI',
        blingVariationId: 'BLING_VARIATION_ID',
        magazordVariationId: '297336',
        source: 'MANUAL_REAL_ORDER_PREP',
      },
    );

    expect(mapping.syncStatus).toBe('SKIPPED');
    expect(database.productVariationMapping.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          accountId_variationSku: {
            accountId: 'account-1',
            variationSku: '57078117-25-MARI',
          },
        },
        create: expect.objectContaining({
          productMappingId: 'product-map-1',
          parentSku: 'SKU-PAI',
          syncStatus: 'SKIPPED',
        }),
      }),
    );
  });

  it('prepares Bling product, records SyncLog and reports missing catalog mappings', async () => {
    const productMappings = {
      upsertFromCanonicalProduct: jest.fn().mockResolvedValue({
        id: 'product-map-1',
        sku: 'SKU-001',
        blingProductId: 'bling-prod-1',
        syncStatus: 'PENDING',
      }),
    };
    const catalogResolver = {
      resolveCategoryForProduct: jest.fn().mockResolvedValue({ resolved: false, warnings: [] }),
      resolveBrandForProduct: jest.fn().mockResolvedValue({ resolved: false, warnings: [] }),
    };
    const syncLogs = { logSuccess: jest.fn().mockResolvedValue({}), logError: jest.fn() };

    const service = new ProductPreparationService(
      productMappings as unknown as never,
      catalogResolver as unknown as never,
      syncLogs as unknown as never,
    );
    const result = await service.prepareBlingProduct('account-1', rawProduct);

    expect(result).toMatchObject({
      productMappingId: 'product-map-1',
      sku: 'SKU-001',
      readyForMagazordSync: false,
      missingCategoryMapping: true,
      missingBrandMapping: true,
    });
    expect(result.warnings).toEqual(
      expect.arrayContaining(['CATEGORY_MAPPING_MISSING', 'BRAND_MAPPING_MISSING']),
    );
    expect(syncLogs.logSuccess).toHaveBeenCalled();
  });

  it('reports product readiness from stored raw payload and catalog resolvers', async () => {
    const mapping = {
      id: 'product-map-1',
      sku: 'SKU-001',
      blingProductId: 'bling-prod-1',
      magazordProductId: null,
      rawBlingPayload: rawProduct,
      lastSyncedAt: null,
      lastError: null,
    };
    const service = new ProductReadinessService(
      {
        findBySku: jest.fn().mockResolvedValue(mapping),
        listByAccount: jest.fn().mockResolvedValue([mapping]),
      } as unknown as never,
      {
        resolveCategoryForProduct: jest.fn().mockResolvedValue({ resolved: true, warnings: [] }),
        resolveBrandForProduct: jest.fn().mockResolvedValue({ resolved: true, warnings: [] }),
      } as unknown as never,
    );

    const readiness = await service.getProductReadiness('account-1', 'SKU-001');
    expect(readiness).toMatchObject({
      sku: 'SKU-001',
      hasCategoryMapping: true,
      hasBrandMapping: true,
      hasRequiredFields: true,
      readyForMagazordSync: true,
    });
  });
});

function canonicalProduct() {
  return {
    accountId: 'account-1',
    externalSource: 'BLING' as const,
    externalId: 'bling-prod-1',
    sku: 'SKU-001',
    name: 'Produto Teste',
    type: 'SIMPLE' as const,
    active: true,
    price: 99.9,
    images: [],
    variations: [],
    rawPayload: rawProduct,
  };
}

function createDatabaseMock(): ProductMappingDatabaseMock {
  const stored = {
    id: 'product-map-1',
    accountId: 'account-1',
    sku: 'SKU-001',
    blingProductId: 'bling-prod-1',
    sourceHash: 'old',
    syncStatus: 'SKIPPED',
  };
  const storedVariation = {
    id: 'variation-map-1',
    accountId: 'account-1',
    productMappingId: 'product-map-1',
    parentSku: 'SKU-PAI',
    variationSku: '57078117-25-MARI',
    blingVariationId: 'BLING_VARIATION_ID',
    magazordVariationId: '297336',
    syncStatus: 'SKIPPED',
  };
  return {
    productMapping: {
      findUnique: jest.fn().mockResolvedValue(null),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      upsert: jest.fn().mockResolvedValue(stored),
    },
    productVariationMapping: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      upsert: jest.fn().mockResolvedValue(storedVariation),
    },
  };
}

interface ProductMappingDatabaseMock {
  productMapping: {
    findUnique: jest.Mock;
    findFirst: jest.Mock;
    findMany: jest.Mock;
    update: jest.Mock;
    upsert: jest.Mock;
  };
  productVariationMapping: {
    findUnique: jest.Mock;
    findFirst: jest.Mock;
    findMany: jest.Mock;
    update: jest.Mock;
    upsert: jest.Mock;
  };
}
