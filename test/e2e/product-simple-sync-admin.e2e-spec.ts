import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ProductSyncAdminController } from '../../src/admin/product-sync-admin.controller';
import { ProductSimpleSyncNotReadyError } from '../../src/domain/products/product-simple-sync.errors';
import { ProductSimpleSyncService } from '../../src/domain/products/product-simple-sync.service';
import { setupApplication } from '../../src/setup-application';

describe('Product simple sync admin e2e', () => {
  let app: INestApplication;
  const productSimpleSync = {
    dryRunSyncSimpleProduct: jest.fn(),
    syncSimpleProduct: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    productSimpleSync.dryRunSyncSimpleProduct.mockResolvedValue({
      sku: 'SKU-001',
      productMappingId: 'product-map-1',
      blingProductId: 'bling-prod-1',
      magazordProductId: null,
      action: 'DRY_RUN',
      status: 'READY',
      ready: true,
      warnings: [],
      errors: [],
      missingRequirements: [],
      payloadPreview: {
        codigo: 'SKU-001',
        nome: 'Produto Teste',
        categoriaId: 'mag-cat-1',
      },
      durationMs: 1,
    });
    productSimpleSync.syncSimpleProduct.mockResolvedValue({
      sku: 'SKU-001',
      productMappingId: 'product-map-1',
      blingProductId: 'bling-prod-1',
      magazordProductId: 'mag-prod-1',
      action: 'CREATED',
      status: 'SYNCED',
      ready: true,
      warnings: [],
      errors: [],
      missingRequirements: [],
      durationMs: 1,
    });
  });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ProductSyncAdminController],
      providers: [{ provide: ProductSimpleSyncService, useValue: productSimpleSync }],
    }).compile();

    app = moduleRef.createNestApplication();
    setupApplication(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('runs dry-run without secrets or Magazord writes', async () => {
    const response = await request(app.getHttpServer())
      .post('/admin/products/account-1/mappings/SKU-001/dry-run-magazord-simple')
      .send({ allowMissingBrand: true })
      .expect(201);

    expect(response.body.data).toMatchObject({
      action: 'DRY_RUN',
      ready: true,
      payloadPreview: { codigo: 'SKU-001', nome: 'Produto Teste' },
    });
    expectNoSecrets(response.body);
  });

  it('runs controlled manual sync and returns safe result', async () => {
    const response = await request(app.getHttpServer())
      .post('/admin/products/account-1/mappings/SKU-001/sync-magazord-simple')
      .send({ force: false, allowMissingBrand: true })
      .expect(201);

    expect(response.body.data).toMatchObject({
      action: 'CREATED',
      status: 'SYNCED',
      magazordProductId: 'mag-prod-1',
    });
    expectNoSecrets(response.body);
  });

  it('blocks sync safely when category is missing', async () => {
    productSimpleSync.syncSimpleProduct.mockRejectedValueOnce(
      new ProductSimpleSyncNotReadyError(['CATEGORY_MAPPING_MISSING']),
    );

    const response = await request(app.getHttpServer())
      .post('/admin/products/account-1/mappings/SKU-001/sync-magazord-simple')
      .send({ allowMissingBrand: true })
      .expect(400);

    expect(response.body.error.code).toBe('PRODUCT_SIMPLE_SYNC_NOT_READY');
    expect(response.body.error.details.missingRequirements).toEqual(['CATEGORY_MAPPING_MISSING']);
    expectNoSecrets(response.body);
  });
});

function expectNoSecrets(value: unknown): void {
  const serialized = JSON.stringify(value);
  for (const forbidden of [
    'access_token',
    'refresh_token',
    'client_secret',
    'Authorization',
    'Bearer',
    'magazordApiToken',
    'magazordApiSecret',
    'X-API-Key',
    'X-API-Secret',
    'encrypted',
  ]) {
    expect(serialized).not.toContain(forbidden);
  }
}
