import { CameMagazordCatalogSearchService } from '../../src/domain/products/came-magazord-catalog-search.service';
import { ExternalHttpError } from '../../src/http/external-http-client.errors';

describe('CameMagazordCatalogSearchService', () => {
  it('searches Magazord categories with GET read-only semantics', async () => {
    const service = makeService({
      catalog: {
        listCategories: jest.fn().mockResolvedValue({
          data: [{ id: 123, nome: 'Vestido Infantil', parentId: 10 }],
        }),
        listBrands: jest.fn(),
      },
    });

    const result = await service.searchCategories('account-1', 'vestido', 20);

    expect(result).toMatchObject({
      accountId: 'account-1',
      query: 'vestido',
      providerPath: '/categorias',
      emptyResult: false,
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(result.categories).toEqual([
      expect.objectContaining({ id: '123', name: 'Vestido Infantil', confidence: 'HIGH' }),
    ]);
    expect(result.recommendedForPilot).toHaveLength(1);
  });

  it('searches Magazord brands and returns emptyResult without writes', async () => {
    const service = makeService({
      catalog: {
        listCategories: jest.fn(),
        listBrands: jest.fn().mockResolvedValue({ data: [] }),
      },
    });

    const result = await service.searchBrands('account-1', 'came', 20);

    expect(result).toMatchObject({
      emptyResult: true,
      warnings: ['MAGAZORD_BRANDS_EMPTY_RESULT'],
      writesPerformed: false,
      providerWritesPerformed: false,
    });
  });

  it('returns path-not-configured blocker clearly', async () => {
    const service = makeService({
      config: { magazordCatalogCategoriesPath: '', magazordCatalogBrandsPath: '/marcas' },
    });

    const result = await service.searchCategories('account-1', 'vestido', 20);

    expect(result).toMatchObject({
      blockers: ['MAGAZORD_CATEGORIES_READ_PATH_NOT_CONFIGURED'],
      emptyResult: true,
      providerWritesPerformed: false,
    });
  });

  it('sanitizes 404 and 403 provider errors without throwing INTERNAL_ERROR', async () => {
    const notFound = makeExternalError(404);
    const forbidden = makeExternalError(403);
    const notFoundService = makeService({
      catalog: {
        listCategories: jest.fn().mockRejectedValue(notFound),
        listBrands: jest.fn(),
      },
    });
    const forbiddenService = makeService({
      catalog: {
        listCategories: jest.fn(),
        listBrands: jest.fn().mockRejectedValue(forbidden),
      },
    });

    await expect(
      notFoundService.searchCategories('account-1', 'vestido', 20),
    ).resolves.toMatchObject({
      diagnostic: { statusCode: 404, errorCode: 'PROVIDER_READ_NOT_FOUND' },
      blockers: ['PROVIDER_READ_NOT_FOUND'],
    });
    await expect(forbiddenService.searchBrands('account-1', 'came', 20)).resolves.toMatchObject({
      diagnostic: { statusCode: 403, errorCode: 'AUTH_OR_PERMISSION_BLOCKED' },
      blockers: ['AUTH_OR_PERMISSION_BLOCKED'],
    });
  });

  it('probes category and brand paths with GET only', async () => {
    const get = jest.fn((path: string) => {
      if (path.includes('produtos/categorias')) {
        return Promise.resolve({ data: [{ id: 'cat-1', descricao: 'Vestido Infantil' }] });
      }
      return Promise.resolve({ data: [] });
    });
    const service = makeService({ httpClient: { get } });

    const result = await service.probeCategoryBrandPaths('account-1', {
      categoryQuery: 'vestido',
      brandQuery: 'came',
    });

    expect(get).toHaveBeenCalledWith(expect.any(String), { retryEnabled: false });
    expect(result).toMatchObject({
      conclusion: { categories: 'CATEGORIES_ENDPOINT_CONFIRMED' },
      writesPerformed: false,
      providerWritesPerformed: false,
    });
  });

  it('returns safe diagnostics when store search paths return 404', async () => {
    const get = jest.fn().mockRejectedValue(makeExternalError(404));
    const service = makeService({ httpClient: { get } });

    const result = await service.searchStores('account-1', 'came', 20);

    expect(get).toHaveBeenCalledWith('/api/v2/site/loja?ativo=1', { retryEnabled: false });
    expect(get).not.toHaveBeenCalledWith('/lojas', expect.anything());
    expect(result).toMatchObject({
      query: 'came',
      method: 'GET',
      readPathAvailable: false,
      emptyResult: true,
      blockers: ['MAGAZORD_DOCUMENTED_STORES_READ_PATH_NOT_CONFIRMED'],
      documentation: {
        id: 'STORE_LIST',
        providerPath: '/api/v2/site/loja',
        confidence: 'DOCUMENTED',
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(JSON.stringify(result)).not.toContain('secret');
  });

  it('returns parser diagnostics when store search cannot parse provider data', async () => {
    const parserError = Object.assign(new Error('bad token=secret'), {
      issues: [{ path: ['data'], message: 'bad token=secret shape' }],
    });
    const get = jest.fn().mockRejectedValue(parserError);
    const service = makeService({ httpClient: { get } });

    const result = await service.searchStores('account-1', 'came', 20);

    expect(result).toMatchObject({
      diagnostic: {
        errorCode: 'PROVIDER_READ_PARSER_ERROR',
        parserError: [{ path: ['data'], message: 'bad token=[redacted] shape' }],
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    });
  });

  it('searches derivations and returns recommended candidates', async () => {
    const get = jest.fn().mockResolvedValue({
      data: [{ id: 11, nome: 'Tamanho', itens: [{ id: 104, valor: '04' }] }],
    });
    const service = makeService({ httpClient: { get } });

    const result = await service.searchDerivations('account-1', 'tamanho', 20);

    expect(get).toHaveBeenCalledWith('/api/v2/site/derivacao', { retryEnabled: false });
    expect(get).not.toHaveBeenCalledWith('/derivacoes', expect.anything());
    expect(result).toMatchObject({
      query: 'tamanho',
      documentation: {
        id: 'DERIVATION_LIST',
        providerPath: '/api/v2/site/derivacao',
      },
      candidates: [expect.objectContaining({ id: '11', name: 'Tamanho', confidence: 'HIGH' })],
      recommendedSizeDerivationCandidate: expect.objectContaining({ id: '11' }),
      writesPerformed: false,
      providerWritesPerformed: false,
    });
  });

  it('searches derivation items and returns read-only candidates', async () => {
    const get = jest.fn().mockResolvedValue({
      data: [{ id: 104, valor: '04', ativo: true }],
    });
    const service = makeService({ httpClient: { get } });

    const result = await service.searchDerivationItems('account-1', '11', '04', 20);

    expect(get).toHaveBeenCalledWith('/api/v2/site/derivacao/11/item', { retryEnabled: false });
    expect(get).not.toHaveBeenCalledWith('/derivacoes/11/itens', expect.anything());
    expect(result).toMatchObject({
      derivationId: '11',
      query: '04',
      documentation: {
        id: 'DERIVATION_ITEM_LIST',
        providerPath: '/api/v2/site/derivacao/{id}/item',
      },
      candidates: [expect.objectContaining({ id: '104', value: '04', active: true })],
      recommendedItemCandidate: expect.objectContaining({ id: '104' }),
      writesPerformed: false,
      providerWritesPerformed: false,
    });
  });

  it('exposes documented catalog endpoint map and deprecated generic paths', () => {
    const service = makeService();

    const result = service.getDocumentedCatalogEndpointMap();

    expect(result).toMatchObject({
      source: 'https://docs.api.magazord.com.br/',
      status: 'DOCUMENTED_ENDPOINTS_ONLY',
      endpoints: {
        stores: { providerPath: '/api/v2/site/loja', method: 'GET' },
        derivations: { providerPath: '/api/v2/site/derivacao', method: 'GET' },
        derivationItems: { providerPath: '/api/v2/site/derivacao/{id}/item', method: 'GET' },
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(result.deprecatedGenericPaths).toEqual(
      expect.arrayContaining(['/lojas', '/derivacoes', '/produtos/derivacoes']),
    );
  });
});

function makeService(
  overrides: {
    config?: { magazordCatalogCategoriesPath: string; magazordCatalogBrandsPath: string };
    catalog?: { listCategories: jest.Mock; listBrands: jest.Mock };
    httpClient?: { get: jest.Mock };
  } = {},
) {
  const config = overrides.config ?? {
    magazordCatalogCategoriesPath: '/categorias',
    magazordCatalogBrandsPath: '/marcas',
  };
  const catalog = overrides.catalog ?? {
    listCategories: jest.fn().mockResolvedValue({ data: [] }),
    listBrands: jest.fn().mockResolvedValue({ data: [] }),
  };
  const httpClient = overrides.httpClient ?? { get: jest.fn().mockResolvedValue({ data: [] }) };
  const factory = {
    createForAccount: jest.fn().mockResolvedValue(httpClient),
  };
  return new CameMagazordCatalogSearchService(config as never, catalog as never, factory as never);
}

function makeExternalError(status: number) {
  return new ExternalHttpError({
    providerName: 'MAGAZORD',
    method: 'GET',
    url: 'https://magazord.example/categorias',
    status,
    code: status === 404 ? 'NOT_FOUND' : 'AUTH_ERROR',
    retryable: false,
    requestId: 'test-request',
    durationMs: 10,
    attempt: 1,
    message: `Request failed with token=secret status ${String(status)}`,
  });
}
