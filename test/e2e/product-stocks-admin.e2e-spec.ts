import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ProductStocksAdminController } from '../../src/admin/product-stocks-admin.controller';
import { ProductStockParentNotSyncedError } from '../../src/domain/products/product-stock.errors';
import { ProductStockReadinessService } from '../../src/domain/products/product-stock-readiness.service';
import { ProductStockSyncService } from '../../src/domain/products/product-stock-sync.service';
import { setupApplication } from '../../src/setup-application';

describe('Product stocks admin e2e', () => {
  let app: INestApplication;
  const stockSync = {
    prepareStockFromBlingProduct: jest.fn(),
    dryRunSyncProductStock: jest.fn(),
    syncProductStock: jest.fn(),
    getStockHistory: jest.fn(),
    dryRunSyncVariationStock: jest.fn(),
    syncVariationStock: jest.fn(),
  };
  const readiness = {
    getProductStockReadiness: jest.fn(),
    getVariationStockReadiness: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    stockSync.prepareStockFromBlingProduct.mockResolvedValue({
      sku: 'SKU-ESTOQUE-1',
      quantity: 25,
      availableQuantity: 25,
      readyForStockSync: true,
      warnings: [],
      errors: [],
    });
    stockSync.dryRunSyncProductStock.mockResolvedValue({
      sku: 'SKU-ESTOQUE-1',
      action: 'DRY_RUN',
      ready: true,
      payloadPreview: { productId: 'mag-prod-1', sku: 'SKU-ESTOQUE-1', quantity: 25 },
    });
    stockSync.syncProductStock.mockResolvedValue({
      sku: 'SKU-ESTOQUE-1',
      action: 'UPDATED',
      status: 'SYNCED',
      ready: true,
    });
    stockSync.getStockHistory.mockResolvedValue([{ sku: 'SKU-ESTOQUE-1', newStock: '25' }]);
    readiness.getProductStockReadiness.mockResolvedValue({
      sku: 'SKU-ESTOQUE-1',
      readyForMagazordStockSync: true,
      lastStockSynced: 25,
      warnings: [],
    });
  });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ProductStocksAdminController],
      providers: [
        { provide: ProductStockSyncService, useValue: stockSync },
        { provide: ProductStockReadinessService, useValue: readiness },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    setupApplication(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('prepares, dry-runs, syncs and lists stock history without secrets', async () => {
    const prepare = await request(app.getHttpServer())
      .post('/admin/products/account-1/mappings/SKU-ESTOQUE-1/stock/prepare')
      .send({ product: { codigo: 'SKU-ESTOQUE-1', estoque: 25 } })
      .expect(201);
    const dryRun = await request(app.getHttpServer())
      .post('/admin/products/account-1/mappings/SKU-ESTOQUE-1/stock/dry-run-magazord')
      .send({ force: false })
      .expect(201);
    const sync = await request(app.getHttpServer())
      .post('/admin/products/account-1/mappings/SKU-ESTOQUE-1/stock/sync-magazord')
      .send({ force: false })
      .expect(201);
    const ready = await request(app.getHttpServer())
      .get('/admin/products/account-1/mappings/SKU-ESTOQUE-1/stock/readiness')
      .expect(200);
    const history = await request(app.getHttpServer())
      .get('/admin/products/account-1/mappings/SKU-ESTOQUE-1/stock/history')
      .expect(200);

    expect(prepare.body.data.quantity).toBe(25);
    expect(dryRun.body.data.action).toBe('DRY_RUN');
    expect(sync.body.data.action).toBe('UPDATED');
    expect(ready.body.data.readyForMagazordStockSync).toBe(true);
    expect(history.body.data).toHaveLength(1);
    expectNoSecrets([prepare.body, dryRun.body, sync.body, ready.body, history.body]);
  });

  it('blocks parent not synced safely', async () => {
    stockSync.syncProductStock.mockRejectedValueOnce(new ProductStockParentNotSyncedError());
    const blocked = await request(app.getHttpServer())
      .post('/admin/products/account-1/mappings/SKU-ESTOQUE-1/stock/sync-magazord')
      .send({ force: false })
      .expect(400);
    expect(blocked.body.error.code).toBe('PRODUCT_STOCK_PARENT_NOT_SYNCED');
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
