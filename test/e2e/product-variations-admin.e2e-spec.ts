import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ProductVariationsAdminController } from '../../src/admin/product-variations-admin.controller';
import { ProductVariationParentNotSyncedError } from '../../src/domain/products/product-variation.errors';
import { ProductVariationMappingService } from '../../src/domain/products/product-variation-mapping.service';
import { ProductVariationPreparationService } from '../../src/domain/products/product-variation-preparation.service';
import { ProductVariationReadinessService } from '../../src/domain/products/product-variation-readiness.service';
import { ProductVariationSyncService } from '../../src/domain/products/product-variation-sync.service';
import { ProductMappingService } from '../../src/domain/products/product-mapping.service';
import { setupApplication } from '../../src/setup-application';

describe('Product variations admin e2e', () => {
  let app: INestApplication;
  const productMappings = { findBySku: jest.fn() };
  const variationMappings = {
    listByProductMapping: jest.fn(),
    upsertManualVariationMapping: jest.fn(),
  };
  const preparation = { prepareVariationsFromBlingProduct: jest.fn() };
  const readiness = { getVariationReadiness: jest.fn() };
  const sync = {
    dryRunSyncVariations: jest.fn(),
    dryRunSyncVariation: jest.fn(),
    syncVariations: jest.fn(),
    syncVariation: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    productMappings.findBySku.mockResolvedValue({ id: 'product-map-1' });
    variationMappings.listByProductMapping.mockResolvedValue([
      { id: 'variation-map-1', variationSku: 'SKU-PAI-AZUL-M' },
    ]);
    variationMappings.upsertManualVariationMapping.mockResolvedValue({
      id: 'variation-map-1',
      accountId: 'account-1',
      productMappingId: 'product-map-1',
      parentSku: 'SKU-PAI',
      variationSku: '57078117-25-MARI',
      blingVariationId: 'BLING_VARIATION_ID',
      magazordVariationId: '297336',
      syncStatus: 'SKIPPED',
    });
    preparation.prepareVariationsFromBlingProduct.mockResolvedValue({
      parentSku: 'SKU-PAI',
      productMappingId: 'product-map-1',
      totalVariations: 2,
      prepared: 2,
      skipped: 0,
      errors: [],
      warnings: [],
      variations: [{ variationMappingId: 'variation-map-1', variationSku: 'SKU-PAI-AZUL-M' }],
    });
    readiness.getVariationReadiness.mockResolvedValue({
      variationSku: 'SKU-PAI-AZUL-M',
      hasParentMagazordProductId: true,
      readyForMagazordVariationSync: true,
      warnings: [],
    });
    sync.dryRunSyncVariations.mockResolvedValue([
      { variationSku: 'SKU-PAI-AZUL-M', action: 'DRY_RUN', ready: true },
    ]);
    sync.dryRunSyncVariation.mockResolvedValue({
      variationSku: 'SKU-PAI-AZUL-M',
      action: 'DRY_RUN',
      ready: true,
    });
    sync.syncVariations.mockResolvedValue([
      { variationSku: 'SKU-PAI-AZUL-M', action: 'CREATED', status: 'SYNCED' },
    ]);
    sync.syncVariation.mockResolvedValue({
      variationSku: 'SKU-PAI-AZUL-M',
      action: 'CREATED',
      status: 'SYNCED',
      magazordVariationId: 'mag-var-1',
    });
  });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ProductVariationsAdminController],
      providers: [
        { provide: ProductMappingService, useValue: productMappings },
        { provide: ProductVariationMappingService, useValue: variationMappings },
        { provide: ProductVariationPreparationService, useValue: preparation },
        { provide: ProductVariationReadinessService, useValue: readiness },
        { provide: ProductVariationSyncService, useValue: sync },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    setupApplication(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('prepares, lists, dry-runs and syncs variations without secrets', async () => {
    const prepare = await request(app.getHttpServer())
      .post('/admin/bling/catalog/account-1/products/SKU-PAI/variations/prepare')
      .send({ product: { codigo: 'SKU-PAI', nome: 'Camiseta', variacoes: [] } })
      .expect(201);
    const list = await request(app.getHttpServer())
      .get('/admin/products/account-1/mappings/SKU-PAI/variations')
      .expect(200);
    const dryRun = await request(app.getHttpServer())
      .post('/admin/products/account-1/mappings/SKU-PAI/variations/dry-run-magazord')
      .send({ allowMissingAttributes: true })
      .expect(201);
    const synced = await request(app.getHttpServer())
      .post('/admin/products/account-1/variations/SKU-PAI-AZUL-M/sync-magazord')
      .send({ force: false, allowMissingAttributes: true })
      .expect(201);

    expect(prepare.body.data.totalVariations).toBe(2);
    expect(list.body.data).toHaveLength(1);
    expect(dryRun.body.data[0].action).toBe('DRY_RUN');
    expect(synced.body.data.magazordVariationId).toBe('mag-var-1');
    expectNoSecrets([prepare.body, list.body, dryRun.body, synced.body]);
  });

  it('returns readiness and blocks parent not synced safely', async () => {
    const ready = await request(app.getHttpServer())
      .get('/admin/products/account-1/variations/SKU-PAI-AZUL-M/readiness')
      .expect(200);
    sync.syncVariation.mockRejectedValueOnce(new ProductVariationParentNotSyncedError());
    const blocked = await request(app.getHttpServer())
      .post('/admin/products/account-1/variations/SKU-PAI-AZUL-M/sync-magazord')
      .send({ allowMissingAttributes: true })
      .expect(400);

    expect(ready.body.data.readyForMagazordVariationSync).toBe(true);
    expect(blocked.body.error.code).toBe('PRODUCT_VARIATION_PARENT_NOT_SYNCED');
    expectNoSecrets([ready.body, blocked.body]);
  });

  it('creates manual variation mapping with parent and blocks missing parent safely', async () => {
    const created = await request(app.getHttpServer())
      .post('/admin/products/account-1/mappings/SKU-PAI/variations/manual')
      .send({
        variationSku: '57078117-25-MARI',
        blingVariationId: 'BLING_VARIATION_ID',
        magazordVariationId: '297336',
        magazordProductId: '58381',
        source: 'MANUAL_REAL_ORDER_PREP',
        note: 'Mapping manual para dry-run do primeiro pedido real',
      })
      .expect(201);

    expect(variationMappings.upsertManualVariationMapping).toHaveBeenCalledWith(
      'account-1',
      { id: 'product-map-1' },
      {
        variationSku: '57078117-25-MARI',
        blingVariationId: 'BLING_VARIATION_ID',
        magazordVariationId: '297336',
        magazordProductId: '58381',
        source: 'MANUAL_REAL_ORDER_PREP',
        note: 'Mapping manual para dry-run do primeiro pedido real',
      },
    );
    expect(sync.syncVariation).not.toHaveBeenCalled();
    expect(created.body.data).toMatchObject({
      manualMapping: true,
      writesPerformed: false,
      externalWritesPerformed: false,
      mapping: { variationSku: '57078117-25-MARI', syncStatus: 'SKIPPED' },
    });

    productMappings.findBySku.mockResolvedValueOnce(null);
    const blocked = await request(app.getHttpServer())
      .post('/admin/products/account-1/mappings/SKU-INEXISTENTE/variations/manual')
      .send({
        variationSku: '57078117-25-MARI',
        magazordVariationId: '297336',
        source: 'MANUAL_REAL_ORDER_PREP',
      })
      .expect(404);

    expect(blocked.body.error.code).toBe('PRODUCT_MANUAL_MAPPING_PARENT_NOT_FOUND');
    expectNoSecrets([created.body, blocked.body]);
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
