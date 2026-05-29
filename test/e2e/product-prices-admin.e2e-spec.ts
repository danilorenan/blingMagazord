import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ProductPricesAdminController } from '../../src/admin/product-prices-admin.controller';
import { ProductPriceParentNotSyncedError } from '../../src/domain/products/product-price.errors';
import { ProductPriceReadinessService } from '../../src/domain/products/product-price-readiness.service';
import { ProductPriceSyncService } from '../../src/domain/products/product-price-sync.service';
import { setupApplication } from '../../src/setup-application';

describe('Product prices admin e2e', () => {
  let app: INestApplication;
  const priceSync = {
    preparePriceFromBlingProduct: jest.fn(),
    dryRunSyncProductPrice: jest.fn(),
    syncProductPrice: jest.fn(),
    getPriceHistory: jest.fn(),
    dryRunSyncVariationPrice: jest.fn(),
    syncVariationPrice: jest.fn(),
  };
  const readiness = {
    getProductPriceReadiness: jest.fn(),
    getVariationPriceReadiness: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    priceSync.preparePriceFromBlingProduct.mockResolvedValue({
      sku: 'SKU-PRECO-1',
      price: 99.9,
      promotionalPrice: 89.9,
      currency: 'BRL',
      readyForPriceSync: true,
      warnings: [],
      errors: [],
    });
    priceSync.dryRunSyncProductPrice.mockResolvedValue({
      sku: 'SKU-PRECO-1',
      action: 'DRY_RUN',
      ready: true,
      payloadPreview: { productId: 'mag-prod-1', sku: 'SKU-PRECO-1', price: 99.9 },
    });
    priceSync.syncProductPrice.mockResolvedValue({
      sku: 'SKU-PRECO-1',
      action: 'UPDATED',
      status: 'SYNCED',
      ready: true,
    });
    priceSync.getPriceHistory.mockResolvedValue([{ sku: 'SKU-PRECO-1', newPrice: '99.9' }]);
    readiness.getProductPriceReadiness.mockResolvedValue({
      sku: 'SKU-PRECO-1',
      readyForMagazordPriceSync: true,
      lastPriceSynced: 99.9,
      warnings: [],
    });
  });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ProductPricesAdminController],
      providers: [
        { provide: ProductPriceSyncService, useValue: priceSync },
        { provide: ProductPriceReadinessService, useValue: readiness },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    setupApplication(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('prepares, dry-runs, syncs and lists price history without secrets', async () => {
    const prepare = await request(app.getHttpServer())
      .post('/admin/products/account-1/mappings/SKU-PRECO-1/price/prepare')
      .send({ product: { codigo: 'SKU-PRECO-1', preco: 99.9 } })
      .expect(201);
    const dryRun = await request(app.getHttpServer())
      .post('/admin/products/account-1/mappings/SKU-PRECO-1/price/dry-run-magazord')
      .send({ force: false })
      .expect(201);
    const sync = await request(app.getHttpServer())
      .post('/admin/products/account-1/mappings/SKU-PRECO-1/price/sync-magazord')
      .send({ force: false })
      .expect(201);
    const ready = await request(app.getHttpServer())
      .get('/admin/products/account-1/mappings/SKU-PRECO-1/price/readiness')
      .expect(200);
    const history = await request(app.getHttpServer())
      .get('/admin/products/account-1/mappings/SKU-PRECO-1/price/history')
      .expect(200);

    expect(prepare.body.data.price).toBe(99.9);
    expect(dryRun.body.data.action).toBe('DRY_RUN');
    expect(sync.body.data.action).toBe('UPDATED');
    expect(ready.body.data.readyForMagazordPriceSync).toBe(true);
    expect(history.body.data).toHaveLength(1);
    expectNoSecrets([prepare.body, dryRun.body, sync.body, ready.body, history.body]);
  });

  it('blocks parent not synced safely', async () => {
    priceSync.syncProductPrice.mockRejectedValueOnce(new ProductPriceParentNotSyncedError());
    const blocked = await request(app.getHttpServer())
      .post('/admin/products/account-1/mappings/SKU-PRECO-1/price/sync-magazord')
      .send({ force: false })
      .expect(400);
    expect(blocked.body.error.code).toBe('PRODUCT_PRICE_PARENT_NOT_SYNCED');
    expectNoSecrets(blocked.body);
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
