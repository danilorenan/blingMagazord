import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AdminCatalogController } from '../../src/admin/catalog.controller';
import { setupApplication } from '../../src/setup-application';
import { AttributeMappingService } from '../../src/domain/catalog/attribute-mapping.service';
import { BrandMappingService } from '../../src/domain/catalog/brand-mapping.service';
import { CategoryMappingService } from '../../src/domain/catalog/category-mapping.service';

describe('Catalog admin e2e', () => {
  let app: INestApplication;
  const categories = {
    listByAccount: jest.fn(),
    upsertManualMapping: jest.fn(),
  };
  const brands = {
    listByAccount: jest.fn(),
    upsertManualMapping: jest.fn(),
  };
  const attributes = {
    listByAccount: jest.fn(),
    upsertManualMapping: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    categories.listByAccount.mockResolvedValue([]);
    brands.listByAccount.mockResolvedValue([]);
    attributes.listByAccount.mockResolvedValue([]);
    categories.upsertManualMapping.mockResolvedValue({
      id: 'cat-map-1',
      accountId: 'account-1',
      blingCategoryId: 'bling-cat-1',
      magazordCategoryId: 'mag-cat-1',
      name: 'Vestidos',
      path: 'Moda/Feminino/Vestidos',
      normalizedName: 'vestidos',
      normalizedPath: 'moda/feminino/vestidos',
      syncStatus: 'PENDING',
    });
    brands.upsertManualMapping.mockResolvedValue({
      id: 'brand-map-1',
      accountId: 'account-1',
      blingBrandId: 'bling-brand-1',
      magazordBrandId: 'mag-brand-1',
      name: 'Minha Marca',
      normalizedName: 'minha marca',
      syncStatus: 'PENDING',
    });
    attributes.upsertManualMapping.mockResolvedValue({
      id: 'attr-map-1',
      accountId: 'account-1',
      blingAttributeId: 'cor',
      magazordAttributeId: 'color',
      name: 'Cor',
      normalizedName: 'cor',
      type: 'SELECT',
      values: ['Azul', 'Preto'],
      syncStatus: 'PENDING',
    });
  });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [AdminCatalogController],
      providers: [
        { provide: CategoryMappingService, useValue: categories },
        { provide: BrandMappingService, useValue: brands },
        { provide: AttributeMappingService, useValue: attributes },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    setupApplication(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('lists category, brand and attribute mappings with envelope', async () => {
    await request(app.getHttpServer()).get('/admin/catalog/account-1/categories').expect(200);
    await request(app.getHttpServer()).get('/admin/catalog/account-1/brands').expect(200);
    await request(app.getHttpServer()).get('/admin/catalog/account-1/attributes').expect(200);
  });

  it('creates idempotent manual mappings without returning secrets', async () => {
    const categoryResponse = await request(app.getHttpServer())
      .post('/admin/catalog/account-1/categories/manual-mapping')
      .send({
        blingCategoryId: 'bling-cat-1',
        magazordCategoryId: 'mag-cat-1',
        name: 'Vestidos',
        path: 'Moda/Feminino/Vestidos',
      })
      .expect(201);
    const brandResponse = await request(app.getHttpServer())
      .post('/admin/catalog/account-1/brands/manual-mapping')
      .send({ blingBrandId: 'bling-brand-1', magazordBrandId: 'mag-brand-1', name: 'Minha Marca' })
      .expect(201);
    const attributeResponse = await request(app.getHttpServer())
      .post('/admin/catalog/account-1/attributes/manual-mapping')
      .send({
        blingAttributeId: 'cor',
        magazordAttributeId: 'color',
        name: 'Cor',
        type: 'SELECT',
        values: ['Azul', 'Preto'],
      })
      .expect(201);

    expect(categoryResponse.body.success).toBe(true);
    expect(brandResponse.body.success).toBe(true);
    expect(attributeResponse.body.success).toBe(true);
    expectNoSecrets([categoryResponse.body, brandResponse.body, attributeResponse.body]);

    await request(app.getHttpServer())
      .post('/admin/catalog/account-1/categories/manual-mapping')
      .send({ blingCategoryId: 'bling-cat-1', name: 'Vestidos' })
      .expect(201);
    expect(categories.upsertManualMapping).toHaveBeenCalledTimes(2);
  });

  it('returns catalog readiness counts without secrets', async () => {
    categories.listByAccount.mockResolvedValueOnce([{ id: 'cat-map-1' }]);
    brands.listByAccount.mockResolvedValueOnce([{ id: 'brand-map-1' }]);
    attributes.listByAccount.mockResolvedValueOnce([{ id: 'attr-map-1' }]);
    categories.listByAccount.mockResolvedValueOnce([{ id: 'cat-map-1' }]);
    brands.listByAccount.mockResolvedValueOnce([{ id: 'brand-map-1' }]);
    attributes.listByAccount.mockResolvedValueOnce([{ id: 'attr-map-1' }]);

    const response = await request(app.getHttpServer())
      .get('/admin/catalog/account-1/readiness')
      .expect(200);

    expect(response.body.data).toMatchObject({
      accountId: 'account-1',
      categoryMappings: 1,
      brandMappings: 1,
      attributeMappings: 1,
      readyForProductSync: true,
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
    'magazordApiToken',
    'magazordApiSecret',
    'Authorization',
    'X-API-Key',
    'X-API-Token',
    'X-API-Secret',
    'Encrypted',
  ]) {
    expect(serialized).not.toContain(forbidden);
  }
}
