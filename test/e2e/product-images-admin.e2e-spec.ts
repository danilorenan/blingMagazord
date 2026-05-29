import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ProductImagesAdminController } from '../../src/admin/product-images-admin.controller';
import { ProductImageParentNotSyncedError } from '../../src/domain/products/product-image.errors';
import { ProductImageMappingService } from '../../src/domain/products/product-image-mapping.service';
import { ProductImagePreparationService } from '../../src/domain/products/product-image-preparation.service';
import { ProductImageReadinessService } from '../../src/domain/products/product-image-readiness.service';
import { ProductImageSyncService } from '../../src/domain/products/product-image-sync.service';
import { ProductMappingService } from '../../src/domain/products/product-mapping.service';
import { setupApplication } from '../../src/setup-application';

describe('Product images admin e2e', () => {
  let app: INestApplication;
  const productMappings = { findBySku: jest.fn() };
  const imageMappings = { findByProductMapping: jest.fn() };
  const preparation = { prepareImagesFromBlingProduct: jest.fn() };
  const readiness = { getImageReadiness: jest.fn() };
  const sync = {
    dryRunSyncImages: jest.fn(),
    dryRunSyncImage: jest.fn(),
    syncImages: jest.fn(),
    syncImage: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    productMappings.findBySku.mockResolvedValue({ id: 'product-map-1' });
    imageMappings.findByProductMapping.mockResolvedValue([
      { id: 'image-map-1', sourceUrl: 'https://cdn.example.com/produto-1.jpg' },
    ]);
    preparation.prepareImagesFromBlingProduct.mockResolvedValue({
      parentSku: 'SKU-PAI',
      productMappingId: 'product-map-1',
      totalImages: 2,
      prepared: 2,
      skipped: 0,
      errors: [],
      warnings: [],
      images: [
        { imageMappingId: 'image-map-1', sourceUrl: 'https://cdn.example.com/produto-1.jpg' },
      ],
    });
    readiness.getImageReadiness.mockResolvedValue({
      imageMappingId: 'image-map-1',
      hasParentMagazordProductId: true,
      hasValidUrl: true,
      readyForMagazordImageSync: true,
      warnings: [],
    });
    sync.dryRunSyncImages.mockResolvedValue([
      { imageMappingId: 'image-map-1', action: 'DRY_RUN', ready: true },
    ]);
    sync.dryRunSyncImage.mockResolvedValue({
      imageMappingId: 'image-map-1',
      action: 'DRY_RUN',
      ready: true,
    });
    sync.syncImages.mockResolvedValue([
      { imageMappingId: 'image-map-1', action: 'CREATED', status: 'SYNCED' },
    ]);
    sync.syncImage.mockResolvedValue({
      imageMappingId: 'image-map-1',
      action: 'CREATED',
      status: 'SYNCED',
      magazordImageId: 'mag-img-1',
    });
  });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ProductImagesAdminController],
      providers: [
        { provide: ProductMappingService, useValue: productMappings },
        { provide: ProductImageMappingService, useValue: imageMappings },
        { provide: ProductImagePreparationService, useValue: preparation },
        { provide: ProductImageReadinessService, useValue: readiness },
        { provide: ProductImageSyncService, useValue: sync },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    setupApplication(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('prepares, lists, dry-runs and syncs images without secrets', async () => {
    const prepare = await request(app.getHttpServer())
      .post('/admin/bling/catalog/account-1/products/SKU-PAI/images/prepare')
      .send({ product: { codigo: 'SKU-PAI', nome: 'Camiseta', imagens: [] } })
      .expect(201);
    const list = await request(app.getHttpServer())
      .get('/admin/products/account-1/mappings/SKU-PAI/images')
      .expect(200);
    const dryRun = await request(app.getHttpServer())
      .post('/admin/products/account-1/mappings/SKU-PAI/images/dry-run-magazord')
      .send({ force: false })
      .expect(201);
    const synced = await request(app.getHttpServer())
      .post('/admin/products/account-1/images/image-map-1/sync-magazord')
      .send({ force: false })
      .expect(201);

    expect(prepare.body.data.totalImages).toBe(2);
    expect(list.body.data).toHaveLength(1);
    expect(dryRun.body.data[0].action).toBe('DRY_RUN');
    expect(synced.body.data.magazordImageId).toBe('mag-img-1');
    expectNoSecrets([prepare.body, list.body, dryRun.body, synced.body]);
  });

  it('returns readiness and blocks parent not synced safely', async () => {
    const ready = await request(app.getHttpServer())
      .get('/admin/products/account-1/images/image-map-1/readiness')
      .expect(200);
    sync.syncImage.mockRejectedValueOnce(new ProductImageParentNotSyncedError());
    const blocked = await request(app.getHttpServer())
      .post('/admin/products/account-1/images/image-map-1/sync-magazord')
      .send({ force: false })
      .expect(400);

    expect(ready.body.data.readyForMagazordImageSync).toBe(true);
    expect(blocked.body.error.code).toBe('PRODUCT_IMAGE_PARENT_NOT_SYNCED');
    expectNoSecrets([ready.body, blocked.body]);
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
    'token=secret',
  ]) {
    expect(serialized).not.toContain(forbidden);
  }
}
