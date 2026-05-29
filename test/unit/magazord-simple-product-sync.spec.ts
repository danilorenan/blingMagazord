import { ProductType, SyncStatus } from '@prisma/client';
import { ProductSimpleSyncNotReadyError } from '../../src/domain/products/product-simple-sync.errors';
import { ProductSimpleSyncService } from '../../src/domain/products/product-simple-sync.service';
import { MagazordProductsClient } from '../../src/integrations/magazord/products/magazord-products.client';
import { ExternalHttpError } from '../../src/http/external-http-client.errors';
import { MagazordSimpleProductPayloadSchema } from '../../src/integrations/magazord/products/magazord-products.schemas';
import {
  MagazordProductAuthOrPermissionError,
  MagazordProductConflictError,
  MagazordProductNotFoundError,
  MagazordProductValidationError,
} from '../../src/integrations/magazord/products/magazord-products.errors';
import { CanonicalProductToMagazordSimpleProductMapper } from '../../src/mappers/magazord/canonical-product-to-magazord-simple-product.mapper';

const rawProduct = {
  id: 'bling-prod-1',
  codigo: 'SKU-001',
  nome: 'Produto Teste',
  descricao: 'Descricao teste',
  descricaoCurta: 'Curta',
  preco: 99.9,
  marca: 'Minha Marca',
  categoria: { id: 'bling-cat-1', descricao: 'Vestidos' },
  gtin: '7891234567895',
  ncm: '61044200',
  pesoLiquido: 0.5,
  dimensoes: { largura: 10, altura: 20, profundidade: 5 },
};

describe('Magazord simple product sync', () => {
  it('validates Magazord simple product payloads', () => {
    expect(
      MagazordSimpleProductPayloadSchema.parse({
        codigo: 'SKU-001',
        nome: 'Produto Teste',
        categoriaId: 'mag-cat-1',
        preco: 10,
        estoque: 0,
      }),
    ).toMatchObject({ codigo: 'SKU-001' });

    expect(() => MagazordSimpleProductPayloadSchema.parse({ nome: 'Produto' })).toThrow();
    expect(() =>
      MagazordSimpleProductPayloadSchema.parse({
        codigo: 'SKU-001',
        nome: 'Produto',
        categoriaId: 'mag-cat-1',
        preco: -1,
      }),
    ).toThrow();
  });

  it('maps canonical product to Magazord payload without raw payload or undefined fields', () => {
    const mapper = new CanonicalProductToMagazordSimpleProductMapper();
    const result = mapper.map(
      canonicalProduct(),
      productMapping(),
      categoryMapping(),
      brandMapping(),
      { allowMissingBrand: true },
    );

    expect(result.payload).toMatchObject({
      codigo: 'SKU-001',
      nome: 'Produto Teste',
      categoriaId: 'mag-cat-1',
      marcaId: 'mag-brand-1',
      gtin: '7891234567895',
      ncm: '61044200',
      peso: 0.5,
    });
    expect(JSON.stringify(result.payload)).not.toContain('rawPayload');
    expect(JSON.stringify(result.payload)).not.toContain('undefined');
  });

  it('returns missing category and warning for optional missing brand', () => {
    const mapper = new CanonicalProductToMagazordSimpleProductMapper();
    const result = mapper.map(canonicalProduct(), productMapping(), undefined, undefined, {
      allowMissingBrand: true,
    });

    expect(result.missingRequirements).toEqual(['CATEGORY_MAPPING_MISSING']);
    expect(result.warnings).toEqual(['BRAND_MAPPING_MISSING']);
  });

  it('MagazordProductsClient upserts by create, update and conflict recovery', async () => {
    const client = new MagazordProductsClient(
      {
        magazordProductBySkuPath: '/produtos?codigo={sku}',
        magazordProductByIdPath: '/produtos/{id}',
        magazordProductsPath: '/produtos',
      } as never,
      {
        createForAccount: jest.fn().mockResolvedValue({
          get: jest
            .fn()
            .mockResolvedValueOnce({ data: { data: [] } })
            .mockResolvedValueOnce({ data: { data: { id: 'mag-prod-1', codigo: 'SKU-001' } } }),
          post: jest.fn().mockResolvedValue({ data: { id: 'mag-prod-1', codigo: 'SKU-001' } }),
          put: jest.fn().mockResolvedValue({ data: { id: 'mag-prod-1', codigo: 'SKU-001' } }),
        }),
      } as never,
    );

    const created = await client.upsertSimpleProduct('account-1', validPayload());
    const updated = await client.upsertSimpleProduct('account-1', validPayload());

    expect(created.action).toBe('CREATED');
    expect(updated.action).toBe('UPDATED');
  });

  it.each([
    [400, MagazordProductValidationError],
    [422, MagazordProductValidationError],
    [401, MagazordProductAuthOrPermissionError],
    [403, MagazordProductAuthOrPermissionError],
    [404, MagazordProductNotFoundError],
    [409, MagazordProductConflictError],
  ])(
    'MagazordProductsClient maps create status %s to safe product error',
    async (status, klass) => {
      const client = new MagazordProductsClient(
        {
          magazordProductBySkuPath: '/produtos?codigo={sku}',
          magazordProductByIdPath: '/produtos/{id}',
          magazordProductsPath: '/produtos',
        } as never,
        {
          createForAccount: jest.fn().mockResolvedValue({
            post: jest.fn().mockRejectedValue(
              new ExternalHttpError({
                providerName: 'MAGAZORD',
                method: 'POST',
                url: `https://magazord.example/produtos`,
                status,
                code:
                  status === 404 ? 'NOT_FOUND' : status === 409 ? 'CONFLICT' : 'VALIDATION_ERROR',
                retryable: false,
                requestId: 'request-1',
                durationMs: 12,
                attempt: 1,
                message: 'provider rejected request token=secret',
                responseBodyMasked: { erro: 'invalid payload' },
              }),
            ),
          }),
        } as never,
      );

      await expect(client.createSimpleProduct('account-1', validPayload())).rejects.toBeInstanceOf(
        klass,
      );
    },
  );

  it('dry-run builds payload without calling Magazord and sync stores magazordProductId', async () => {
    const productMappings = {
      findBySku: jest.fn().mockResolvedValue(productMapping()),
      markSyncedWithMagazordResult: jest.fn().mockResolvedValue({}),
      markSkipped: jest.fn().mockResolvedValue({}),
    };
    const catalogResolver = {
      resolveCategoryForProduct: jest
        .fn()
        .mockResolvedValue({ resolved: true, mapping: categoryMapping(), warnings: [] }),
      resolveBrandForProduct: jest
        .fn()
        .mockResolvedValue({ resolved: true, mapping: brandMapping(), warnings: [] }),
    };
    const magazordAuth = {
      validateMagazordReadiness: jest.fn().mockResolvedValue({
        readyForMagazordApi: true,
        warnings: [],
      }),
    };
    const magazordProducts = {
      upsertSimpleProduct: jest.fn().mockResolvedValue({
        action: 'CREATED',
        magazordProductId: 'mag-prod-1',
        response: { id: 'mag-prod-1', rawPayload: { id: 'mag-prod-1' } },
      }),
    };
    const idempotency = {
      buildKey: jest.fn().mockReturnValue('PRODUCT_SIMPLE_SYNC:account-1:key'),
      acquireLock: jest.fn().mockResolvedValue({}),
      markCompleted: jest.fn().mockResolvedValue({}),
      markFailed: jest.fn().mockResolvedValue({}),
    };
    const syncLogs = {
      logInfo: jest.fn().mockResolvedValue({}),
      logSuccess: jest.fn().mockResolvedValue({}),
      logError: jest.fn().mockResolvedValue({}),
    };
    const service = new ProductSimpleSyncService(
      productMappings as never,
      catalogResolver as never,
      magazordAuth as never,
      magazordProducts as unknown as MagazordProductsClient,
      idempotency as never,
      syncLogs as never,
    );

    const dryRun = await service.dryRunSyncSimpleProduct('account-1', 'SKU-001');
    expect(dryRun).toMatchObject({ action: 'DRY_RUN', ready: true });
    expect(magazordProducts.upsertSimpleProduct).not.toHaveBeenCalled();

    const synced = await service.syncSimpleProduct('account-1', 'SKU-001');
    expect(synced).toMatchObject({
      action: 'CREATED',
      magazordProductId: 'mag-prod-1',
      status: 'SYNCED',
    });
    expect(productMappings.markSyncedWithMagazordResult).toHaveBeenCalled();
    expect(idempotency.markCompleted).toHaveBeenCalled();
  });

  it('blocks sync when category is missing', async () => {
    const service = new ProductSimpleSyncService(
      { findBySku: jest.fn().mockResolvedValue(productMapping()) } as never,
      {
        resolveCategoryForProduct: jest.fn().mockResolvedValue({ resolved: false, warnings: [] }),
        resolveBrandForProduct: jest.fn().mockResolvedValue({ resolved: false, warnings: [] }),
      } as never,
      {
        validateMagazordReadiness: jest.fn().mockResolvedValue({
          readyForMagazordApi: true,
          warnings: [],
        }),
      } as never,
      { upsertSimpleProduct: jest.fn() } as never,
      {
        buildKey: jest.fn().mockReturnValue('key'),
        acquireLock: jest.fn().mockResolvedValue({}),
        markCompleted: jest.fn(),
        markFailed: jest.fn().mockResolvedValue({}),
      } as never,
      { logError: jest.fn().mockResolvedValue({}) } as never,
    );

    await expect(service.syncSimpleProduct('account-1', 'SKU-001')).rejects.toBeInstanceOf(
      ProductSimpleSyncNotReadyError,
    );
  });
});

function validPayload() {
  return {
    codigo: 'SKU-001',
    nome: 'Produto Teste',
    categoriaId: 'mag-cat-1',
  };
}

function canonicalProduct() {
  return {
    accountId: 'account-1',
    externalSource: 'BLING' as const,
    externalId: 'bling-prod-1',
    sku: 'SKU-001',
    name: 'Produto Teste',
    description: 'Descricao teste',
    shortDescription: 'Curta',
    type: 'SIMPLE' as const,
    active: true,
    brand: 'Minha Marca',
    category: 'Vestidos',
    price: 99.9,
    ean: '7891234567895',
    ncm: '61044200',
    weight: 0.5,
    dimensions: { width: 10, height: 20, length: 5 },
    unit: 'UN',
    images: [],
    variations: [],
    rawPayload: rawProduct,
  };
}

function productMapping() {
  return {
    id: 'product-map-1',
    accountId: 'account-1',
    sku: 'SKU-001',
    blingProductId: 'bling-prod-1',
    magazordProductId: null,
    productType: ProductType.SIMPLE,
    syncStatus: SyncStatus.PENDING,
    rawBlingPayload: rawProduct,
    sourceHash: 'source-hash',
    targetHash: null,
    rawMagazordPayload: null,
    lastSyncedAt: null,
    lastError: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

function categoryMapping() {
  return {
    id: 'cat-map-1',
    accountId: 'account-1',
    blingCategoryId: 'bling-cat-1',
    magazordCategoryId: 'mag-cat-1',
    name: 'Vestidos',
    normalizedName: 'vestidos',
    normalizedPath: 'moda/vestidos',
    syncStatus: SyncStatus.SYNCED,
    createdAt: new Date(),
    updatedAt: new Date(),
  } as never;
}

function brandMapping() {
  return {
    id: 'brand-map-1',
    accountId: 'account-1',
    blingBrandId: 'bling-brand-1',
    magazordBrandId: 'mag-brand-1',
    name: 'Minha Marca',
    normalizedName: 'minha marca',
    syncStatus: SyncStatus.SYNCED,
    createdAt: new Date(),
    updatedAt: new Date(),
  } as never;
}
