import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { BlingCatalogAdminController } from '../../src/admin/bling-catalog-admin.controller';
import { ProductMappingService } from '../../src/domain/products/product-mapping.service';
import { ProductPreparationService } from '../../src/domain/products/product-preparation.service';
import { ProductReadinessService } from '../../src/domain/products/product-readiness.service';
import { BlingProductSkuMissingError } from '../../src/domain/products/product.errors';
import { BlingProductsReadClient } from '../../src/integrations/bling/products/bling-products-read.client';
import { SecretRedactionService } from '../../src/security/secret-redaction.service';
import { setupApplication } from '../../src/setup-application';

describe('Bling products admin e2e', () => {
  let app: INestApplication;

  const productsReadClient = {
    getProductById: jest.fn(),
  };
  const productPreparation = {
    prepareBlingProduct: jest.fn(),
  };
  const productMappings = {
    listByAccount: jest.fn(),
    upsertManualMapping: jest.fn(),
  };
  const productReadiness = {
    getProductReadiness: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    productsReadClient.getProductById.mockResolvedValue({
      id: 'bling-prod-1',
      codigo: 'SKU-001',
      nome: 'Produto Teste',
      preco: 99.9,
    });
    productPreparation.prepareBlingProduct.mockResolvedValue({
      productMappingId: 'product-map-1',
      sku: 'SKU-001',
      blingProductId: 'bling-prod-1',
      readyForMagazordSync: false,
      warnings: ['CATEGORY_MAPPING_MISSING'],
      errors: [],
    });
    productMappings.listByAccount.mockResolvedValue([{ id: 'product-map-1', sku: 'SKU-001' }]);
    productMappings.upsertManualMapping.mockResolvedValue({
      id: 'product-map-1',
      accountId: 'account-1',
      sku: '57078117-25-MARI',
      blingProductId: 'BLING_PRODUCT_ID',
      magazordProductId: '58381',
      syncStatus: 'SKIPPED',
      rawBlingPayload: { manualMapping: true, writesPerformed: false },
      rawMagazordPayload: { manualMapping: true, writesPerformed: false },
    });
    productReadiness.getProductReadiness.mockResolvedValue({
      sku: 'SKU-001',
      hasCategoryMapping: false,
      hasBrandMapping: false,
      hasRequiredFields: true,
      readyForMagazordSync: false,
      warnings: ['CATEGORY_MAPPING_MISSING', 'BRAND_MAPPING_MISSING'],
    });
  });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [BlingCatalogAdminController],
      providers: [
        { provide: BlingProductsReadClient, useValue: productsReadClient },
        { provide: ProductPreparationService, useValue: productPreparation },
        { provide: ProductMappingService, useValue: productMappings },
        { provide: ProductReadinessService, useValue: productReadiness },
        SecretRedactionService,
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    setupApplication(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('prepares Bling product payload with envelope and no secrets', async () => {
    const first = await request(app.getHttpServer())
      .post('/admin/bling/catalog/account-1/products/prepare')
      .send({
        product: { id: 'bling-prod-1', codigo: 'SKU-001', nome: 'Produto Teste', preco: 99.9 },
      })
      .expect(201);
    const second = await request(app.getHttpServer())
      .post('/admin/bling/catalog/account-1/products/prepare')
      .send({
        product: { id: 'bling-prod-1', codigo: 'SKU-001', nome: 'Produto Teste', preco: 99.9 },
      })
      .expect(201);

    expect(first.body.data.productMappingId).toBe('product-map-1');
    expect(second.body.data.productMappingId).toBe('product-map-1');
    expectNoSecrets([first.body, second.body]);
  });

  it('returns safe 400 when SKU is missing', async () => {
    productPreparation.prepareBlingProduct.mockRejectedValueOnce(new BlingProductSkuMissingError());
    const response = await request(app.getHttpServer())
      .post('/admin/bling/catalog/account-1/products/prepare')
      .send({ product: { id: 'bling-prod-1', nome: 'Produto Teste' } })
      .expect(400);

    expect(response.body.error.message).toBe('Product SKU is required');
    expect(JSON.stringify(response.body)).not.toContain('Produto Teste');
  });

  it('lists mappings and readiness without secrets', async () => {
    const listResponse = await request(app.getHttpServer())
      .get('/admin/products/account-1/mappings')
      .expect(200);
    const readinessResponse = await request(app.getHttpServer())
      .get('/admin/products/account-1/mappings/SKU-001/readiness')
      .expect(200);

    expect(listResponse.body.data).toHaveLength(1);
    expect(readinessResponse.body.data.readyForMagazordSync).toBe(false);
    expectNoSecrets([listResponse.body, readinessResponse.body]);
  });

  it('creates manual ProductMapping locally without external reads', async () => {
    const response = await request(app.getHttpServer())
      .post('/admin/products/account-1/mappings/manual')
      .send({
        sku: '57078117-25-MARI',
        blingProductId: 'BLING_PRODUCT_ID',
        magazordProductId: '58381',
        source: 'MANUAL_REAL_ORDER_PREP',
        note: 'Mapping manual para dry-run do primeiro pedido real',
      })
      .expect(201);

    expect(productMappings.upsertManualMapping).toHaveBeenCalledWith('account-1', {
      sku: '57078117-25-MARI',
      blingProductId: 'BLING_PRODUCT_ID',
      magazordProductId: '58381',
      source: 'MANUAL_REAL_ORDER_PREP',
      note: 'Mapping manual para dry-run do primeiro pedido real',
    });
    expect(productsReadClient.getProductById).not.toHaveBeenCalled();
    expect(response.body.data).toMatchObject({
      manualMapping: true,
      writesPerformed: false,
      externalWritesPerformed: false,
      mapping: { sku: '57078117-25-MARI', syncStatus: 'SKIPPED' },
    });
    expectNoSecrets(response.body);
  });

  it('fetches Bling product through mocked read client and can return canonical format', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/bling/catalog/account-1/products/bling-prod-1?format=canonical')
      .expect(200);

    expect(response.body.data.product).toMatchObject({
      externalSource: 'BLING',
      sku: 'SKU-001',
      name: 'Produto Teste',
    });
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
    'encrypted',
  ]) {
    expect(serialized).not.toContain(forbidden);
  }
}
