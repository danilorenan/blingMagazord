import { BlingCatalogClient } from '../../src/integrations/bling/catalog/bling-catalog.client';
import { MagazordCatalogClient } from '../../src/integrations/magazord/catalog/magazord-catalog.client';

describe('catalog base clients', () => {
  it('BlingCatalogClient uses BLING client with internal Authorization header and fake transport', async () => {
    const httpClient = { get: jest.fn().mockResolvedValue({ data: [] }) };
    const blingHttpFactory = { createApiClient: jest.fn(() => httpClient) };
    const tokenService = { getValidAccessToken: jest.fn().mockResolvedValue('bling-token') };
    const client = new BlingCatalogClient(
      {
        blingCatalogCategoriesPath: '/categorias',
        blingCatalogBrandsPath: '/marcas',
        blingCatalogAttributesPath: '/caracteristicas',
      } as never,
      tokenService as never,
      blingHttpFactory as never,
    );

    await client.listCategories('account-1', { requestId: 'req-1' });

    expect(blingHttpFactory.createApiClient).toHaveBeenCalled();
    expect(httpClient.get).toHaveBeenCalledWith(
      '/categorias',
      expect.objectContaining({
        headers: { authorization: 'Bearer bling-token' },
        requestId: 'req-1',
      }),
    );
    expect(JSON.stringify(await httpClient.get.mock.results[0]?.value)).not.toContain(
      'bling-token',
    );
  });

  it('MagazordCatalogClient uses MagazordHttpClientFactory and does not expose secrets', async () => {
    const httpClient = { get: jest.fn().mockResolvedValue({ data: [] }) };
    const factory = { createForAccount: jest.fn().mockResolvedValue(httpClient) };
    const client = new MagazordCatalogClient(
      {
        magazordCatalogCategoriesPath: '/categorias',
        magazordCatalogBrandsPath: '/marcas',
        magazordCatalogAttributesPath: '/caracteristicas',
      } as never,
      factory as never,
    );

    await client.listAttributesByCategory('account-1', 'cat-1', { requestId: 'req-1' });

    expect(factory.createForAccount).toHaveBeenCalledWith('account-1', undefined, undefined);
    expect(httpClient.get).toHaveBeenCalledWith('/categorias/cat-1/caracteristicas', {
      query: undefined,
      requestId: 'req-1',
      retryEnabled: false,
    });
    expect(JSON.stringify(httpClient.get.mock.calls)).not.toContain('secret');
  });
});
