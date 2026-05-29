import { AttributeMappingService } from '../../src/domain/catalog/attribute-mapping.service';
import { BrandMappingService } from '../../src/domain/catalog/brand-mapping.service';
import { CatalogMappingPreparationService } from '../../src/domain/catalog/catalog-mapping-preparation.service';
import { CatalogResolverService } from '../../src/domain/catalog/catalog-resolver.service';
import { CategoryMappingService } from '../../src/domain/catalog/category-mapping.service';

describe('catalog mapping services', () => {
  const database = {
    categoryMapping: {
      upsert: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
    },
    brandMapping: {
      upsert: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
    },
    attributeMapping: {
      upsert: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
    },
  };
  const syncLog = { logInfo: jest.fn() };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  function services() {
    const categories = new CategoryMappingService(database as never);
    const brands = new BrandMappingService(database as never);
    const attributes = new AttributeMappingService(database as never);
    return {
      categories,
      brands,
      attributes,
      resolver: new CatalogResolverService(categories, brands, attributes),
      preparation: new CatalogMappingPreparationService(
        categories,
        brands,
        attributes,
        syncLog as never,
      ),
    };
  }

  it('upserts category mappings idempotently by Bling id and normalizes path', async () => {
    const { categories } = services();
    database.categoryMapping.upsert.mockResolvedValue({ id: 'cat-map-1' });

    await categories.upsertByBlingCategoryId('account-1', {
      blingCategoryId: 'bling-cat-1',
      magazordCategoryId: 'mag-cat-1',
      name: 'Vestidos',
      path: 'Moda > Feminino > Vestidos',
    });

    expect(database.categoryMapping.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          accountId_blingCategoryId: {
            accountId: 'account-1',
            blingCategoryId: 'bling-cat-1',
          },
        },
        create: expect.objectContaining({
          normalizedName: 'vestidos',
          normalizedPath: 'moda/feminino/vestidos',
        }),
      }),
    );
  });

  it('upserts brands and attributes by normalized name without duplication', async () => {
    const { brands, attributes } = services();
    database.brandMapping.upsert.mockResolvedValue({ id: 'brand-map-1' });
    database.attributeMapping.upsert.mockResolvedValue({ id: 'attr-map-1' });

    await brands.upsertManualMapping('account-1', {
      blingBrandId: 'brand-1',
      name: 'Minha Marca',
    });
    await attributes.upsertManualMapping('account-1', {
      blingAttributeId: 'cor',
      name: 'Côr',
      type: 'SELECT',
      values: ['Azul', 'Preto'],
    });

    expect(database.brandMapping.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          accountId_normalizedName: { accountId: 'account-1', normalizedName: 'minha marca' },
        },
      }),
    );
    expect(database.attributeMapping.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { accountId_normalizedName: { accountId: 'account-1', normalizedName: 'cor' } },
        create: expect.objectContaining({ values: ['Azul', 'Preto'] }),
      }),
    );
  });

  it('marks mappings as synced or error with safe bounded error', async () => {
    const { categories, brands, attributes } = services();
    database.categoryMapping.update.mockResolvedValue({ id: 'cat-map-1' });
    database.brandMapping.update.mockResolvedValue({ id: 'brand-map-1' });
    database.attributeMapping.update.mockResolvedValue({ id: 'attr-map-1' });

    await categories.markSynced('cat-map-1');
    await brands.markError('brand-map-1', 'x'.repeat(3000));
    await attributes.markSynced('attr-map-1');

    expect(database.categoryMapping.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ syncStatus: 'SYNCED' }) }),
    );
    expect(database.brandMapping.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ lastError: 'x'.repeat(2000) }) }),
    );
    expect(database.attributeMapping.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ syncStatus: 'SYNCED' }) }),
    );
  });

  it('resolves category and brand mappings or returns controlled missing results', async () => {
    const { resolver } = services();
    database.categoryMapping.findUnique.mockResolvedValueOnce({ id: 'cat-map-1' });
    database.brandMapping.findFirst.mockResolvedValueOnce(null);
    database.brandMapping.findUnique.mockResolvedValueOnce({ id: 'brand-map-1' });

    await expect(
      resolver.resolveCategoryForProduct('account-1', { blingCategoryId: 'bling-cat-1' }),
    ).resolves.toMatchObject({ resolved: true });
    await expect(
      resolver.resolveBrandForProduct('account-1', { blingBrandId: 'missing', name: 'Marca' }),
    ).resolves.toMatchObject({ resolved: true });

    database.categoryMapping.findUnique.mockResolvedValue(null);
    await expect(
      resolver.resolveCategoryForProduct('account-1', { path: 'Moda/Vestidos' }),
    ).resolves.toMatchObject({
      resolved: false,
      missingReason: 'CATEGORY_MAPPING_NOT_FOUND',
    });
  });

  it('prepares mappings, calculates hashes and writes safe sync logs', async () => {
    const { preparation } = services();
    database.categoryMapping.upsert.mockResolvedValue({ id: 'cat-map-1' });
    database.brandMapping.upsert.mockResolvedValue({ id: 'brand-map-1' });
    database.attributeMapping.upsert.mockResolvedValue({ id: 'attr-map-1' });
    syncLog.logInfo.mockResolvedValue({ id: 'log-1' });

    await preparation.prepareCategoryMapping('account-1', {
      accountId: 'account-1',
      externalSource: 'BLING',
      externalId: 'cat-1',
      name: 'Vestidos',
    });
    await preparation.prepareBrandMapping('account-1', {
      accountId: 'account-1',
      externalSource: 'MAGAZORD',
      externalId: 'brand-1',
      name: 'Marca',
    });
    await preparation.prepareAttributeMapping('account-1', {
      accountId: 'account-1',
      externalSource: 'BLING',
      externalId: 'cor',
      name: 'Cor',
      type: 'SELECT',
      values: ['Azul'],
    });

    expect(database.categoryMapping.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({ sourceHash: expect.any(String) }),
      }),
    );
    expect(syncLog.logInfo).toHaveBeenCalledTimes(3);
  });
});
