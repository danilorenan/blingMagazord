import { ExternalHttpClient } from '../../src/http/external-http-client';
import { ExternalHttpClientMetrics } from '../../src/http/external-http-client.metrics';
import {
  ExternalHttpTransport,
  NormalizedExternalHttpRequest,
} from '../../src/http/external-http-client.types';
import { RateLimitService } from '../../src/http/rate-limit/rate-limit.service';
import { InMemoryRateLimitStore } from '../../src/http/rate-limit/in-memory-rate-limit-store';
import { RetryPolicyService } from '../../src/domain/sync/retry-policy.service';
import { SecretRedactionService } from '../../src/security/secret-redaction.service';
import {
  BlingProductRawSchema,
  parseBlingProductDetailResponse,
  parseBlingProductListResponse,
} from '../../src/integrations/bling/products/bling-products.schemas';
import { BlingProductsReadClient } from '../../src/integrations/bling/products/bling-products-read.client';
import { BlingProductToCanonicalMapper } from '../../src/mappers/bling/bling-product-to-canonical.mapper';
import { BlingProductSkuMissingError } from '../../src/domain/products/product.errors';

class CapturingTransport implements ExternalHttpTransport {
  lastRequest?: NormalizedExternalHttpRequest;

  constructor(private readonly data: unknown) {}

  // ExternalHttpTransport is generic; the fake keeps the captured request while casting fixture data.
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
  request = async <T>(request: NormalizedExternalHttpRequest) => {
    this.lastRequest = request;
    return {
      status: 200,
      statusText: 'OK',
      headers: {},
      data: this.data as T,
    };
  };
}

describe('Bling products read', () => {
  const validRawProduct = {
    id: 123,
    codigo: ' SKU-001 ',
    nome: 'Produto Teste',
    descricao: 'Descricao teste',
    preco: '99.90',
    precoCusto: 50,
    marca: { nome: 'Minha Marca' },
    categoria: { id: 'bling-cat-1', descricao: 'Vestidos' },
    gtin: '7891234567895',
    ncm: '61044200',
    pesoLiquido: '0.5',
    dimensoes: { largura: '10', altura: 20, profundidade: 5 },
    campoExtra: 'ok',
  };

  it('accepts flexible Bling product payloads and defensive response wrappers', () => {
    expect(BlingProductRawSchema.parse(validRawProduct).id).toBe('123');
    expect(parseBlingProductListResponse({ data: [validRawProduct] })).toHaveLength(1);
    expect(parseBlingProductListResponse({ dados: [validRawProduct] })).toHaveLength(1);
    expect(parseBlingProductDetailResponse({ data: validRawProduct }).codigo).toBe(' SKU-001 ');
    expect(() => parseBlingProductListResponse('invalid')).toThrow();
  });

  it('maps Bling raw product to CanonicalProduct and validates data errors', () => {
    const mapper = new BlingProductToCanonicalMapper();
    const { product, warnings } = mapper.mapProduct('account-1', {
      ...validRawProduct,
      gtin: '123',
      ncm: '123',
    });
    expect(product).toMatchObject({
      accountId: 'account-1',
      externalSource: 'BLING',
      externalId: '123',
      sku: 'SKU-001',
      name: 'Produto Teste',
      price: 99.9,
      brand: 'Minha Marca',
      category: 'Vestidos',
      ean: undefined,
      ncm: undefined,
    });
    expect(warnings).toEqual(expect.arrayContaining(['EAN_INVALID', 'NCM_INVALID']));
    expect(() => mapper.mapProduct('account-1', { ...validRawProduct, codigo: undefined })).toThrow(
      BlingProductSkuMissingError,
    );
    expect(() => mapper.mapProduct('account-1', { ...validRawProduct, preco: -1 })).toThrow(
      'Product price cannot be negative',
    );
  });

  it('uses a fake transport, internal Bearer token and configured paths without exposing token', async () => {
    const transport = new CapturingTransport({ data: validRawProduct });
    const client = new BlingProductsReadClient(
      {
        blingProductsPath: '/produtos',
        blingProductByIdPath: '/produtos/{id}',
      } as unknown as never,
      { getValidAccessToken: jest.fn().mockResolvedValue('internal-token') } as unknown as never,
      {
        createApiClient: () =>
          new ExternalHttpClient(
            {
              providerName: 'BLING',
              baseUrl: 'https://api.bling.test',
              timeoutMs: 1000,
              retryEnabled: false,
              allowInsecureHttp: false,
            },
            transport,
            new SecretRedactionService(),
            new RetryPolicyService(),
            new RateLimitService(new InMemoryRateLimitStore()),
            new ExternalHttpClientMetrics(),
            'test',
            undefined,
            async () => undefined,
          ),
      } as unknown as never,
    );

    const product = await client.getProductById('account-1', 'bling-prod-1');
    expect(product.codigo).toBe(' SKU-001 ');
    expect(transport.lastRequest?.path).toBe('/produtos/bling-prod-1');
    expect(transport.lastRequest?.headers.authorization).toBe('Bearer internal-token');
    expect(JSON.stringify(product)).not.toContain('internal-token');
  });
});
