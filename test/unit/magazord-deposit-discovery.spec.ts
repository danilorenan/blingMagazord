import { MagazordDepositDiscoveryService } from '../../src/domain/products/magazord-deposit-discovery.service';
import { z } from 'zod';

describe('MagazordDepositDiscoveryService', () => {
  it('extracts Pavani 186 deposit evidence from local order raw payload', async () => {
    const service = makeService();

    const summary = await service.getPavaniReferenceSummary('account-1');

    expect(summary).toMatchObject({
      reference: 'PAVANI_186_READ_ONLY_REFERENCE',
      expectedDepositId: '186',
      orderEvidenceFound: true,
      confidence: 'HIGH_FOR_ORDER_ITEMS',
      writesPerformed: false,
    });
    expect(summary.orderItemEvidence).toEqual([
      expect.objectContaining({
        sku: '57078117-25-MARI',
        productId: '58381',
        variationId: '123',
        depositId: '186',
        depositName: 'Lojista Pavani Calcados',
        canInformRouting: true,
        rawFieldPaths: expect.arrayContaining(['arrayPedidoRastreio[*].pedidoItem[0].deposito']),
      }),
    ]);
  });

  it('debugs product and stock deposit candidates without writing', async () => {
    const service = makeService();

    const result = await service.debugProductDeposit('account-1', '58381');

    expect(result).toMatchObject({
      accountId: 'account-1',
      productId: '58381',
      providerWritesPerformed: false,
      writesPerformed: false,
      requestedIdentifiers: {
        variationId: '123',
        sku: '57078117-25-MARI',
      },
      pathsAttempted: {
        productByIdPath: '/produtos/58381',
        variationByIdPath: '/produtos/58381/variacoes/123',
        stockByProductPath: '/produtos/58381/estoque',
        stockByVariationPath: '/produtos/58381/variacoes/123/estoque',
        skuLookupPath: '/produtos?sku=57078117-25-MARI',
      },
      pavaniReference: {
        depositId: '186',
        isProductionRoute: false,
        mustNotBecomeTargetBlingRoute: true,
      },
      productRead: {
        attempted: true,
        found: true,
      },
      stockRead: {
        attempted: true,
        found: true,
      },
      variationRead: {
        attempted: true,
        found: true,
      },
      confidence: 'FOUND_IN_STOCK',
      depositMappingHypothesis: {
        stockDepositFieldConfirmed: true,
        likelyWritePath: 'STOCK_FIELD',
      },
    });
    expect(result.depositMappingHypothesis.recommendedBlockers).toContain(
      'MAGAZORD_DEPOSIT_MAPPING_REQUIRES_OPERATOR_CONFIRMATION',
    );
    expect(result.depositCandidateFields).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: 'stockByProduct.depositoId', valuePreview: '186' }),
      ]),
    );
  });

  it('classifies FOUND_IN_ORDER_ONLY when product and stock do not expose deposit fields', async () => {
    const service = makeService({
      productRawPayload: { id: 58381, codigo: '57078117-25-MARI' },
      stockRawPayload: { produtoId: 58381, quantidade: 3 },
    });

    const result = await service.debugProductDeposit('account-1', '58381');

    expect(result).toMatchObject({
      confidence: 'FOUND_IN_ORDER_ONLY',
      depositMappingHypothesis: {
        orderItemDepositFieldConfirmed: true,
        productDepositFieldConfirmed: false,
        variationDepositFieldConfirmed: false,
        stockDepositFieldConfirmed: false,
        likelyWritePath: 'UNKNOWN',
        recommendedBlockers: [
          'MAGAZORD_DEPOSIT_MAPPING_NOT_CONFIRMED',
          'MAGAZORD_PRODUCT_DEPOSIT_FIELD_UNKNOWN',
        ],
      },
    });
  });

  it('uses the first local Pavani product mapping for product reference discovery', async () => {
    const service = makeService();

    const result = await service.debugFirstMappedPavaniProduct('account-1');

    expect(result).toMatchObject({
      productId: '58381',
      source: 'READ_ONLY',
      writesPerformed: false,
    });
  });

  it('recommends path probe when only order item evidence is found', async () => {
    const service = makeService({
      productRawPayload: { id: 58381, codigo: '57078117-25-MARI' },
      stockRawPayload: { produtoId: 58381, quantidade: 3 },
    });

    const result = await service.debugProductDeposit('account-1', '58381');

    expect(result).toMatchObject({
      confidence: 'FOUND_IN_ORDER_ONLY',
      pathProbeRecommended: true,
      nextDiagnosticEndpoint: '/admin/magazord/catalog/account-1/deposit-path-probe',
    });
    expect(result.recommendedProbeCommand).toContain('productId=58381');
  });

  it('path-probe only performs limited GET reads and detects deposit in product response', async () => {
    const httpClient = makeProbeHttpClient({
      '/produtos/58381': {
        id: 58381,
        deposito: 186,
        codigo: '57078117-25-MARI',
      },
    });
    const service = makeService({ httpClient });

    const result = await service.probeDepositPaths('account-1', {
      productId: '58381',
      variationId: '123',
      sku: '57078117-25-MARI',
      codigoPai: 'CA57078117-MARI',
    });

    expect(httpClient.get).toHaveBeenCalled();
    expect(httpClient.get.mock.calls.every(([path]) => typeof path === 'string')).toBe(true);
    expect(httpClient.get.mock.calls.length).toBeLessThanOrEqual(18);
    expect(result).toMatchObject({
      writesPerformed: false,
      providerWritesPerformed: false,
      bestCandidate: expect.objectContaining({
        providerPath: '/produtos/58381',
        productIdMatches: true,
        skuMatches: true,
      }),
      conclusion: {
        status: 'PRODUCT_ENDPOINT_CONFIRMED',
        likelyWritePath: 'PRODUCT_FIELD',
      },
    });
  });

  it('path-probe classifies 404 and auth errors without leaking tokens', async () => {
    const httpClient = {
      get: jest.fn(async (path: string) => {
        const error = Object.assign(new Error(`token=abc failed at ${path}`), {
          status: path.includes('lojistas') ? 403 : 404,
          code: path.includes('lojistas') ? 'HTTP_403' : 'HTTP_404',
        });
        throw error;
      }),
    };
    const service = makeService({ httpClient });

    const result = await service.probeDepositPaths('account-1', {
      productId: '58381',
      variationId: '123',
      sku: '57078117-25-MARI',
    });

    expect(result.conclusion.status).toBe('AUTH_OR_PERMISSION_BLOCKED');
    expect(JSON.stringify(result)).not.toContain('token=abc');
    expect(result.probeResults).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          statusCode: 404,
          found: false,
        }),
        expect.objectContaining({
          statusCode: 403,
          found: false,
        }),
      ]),
    );
  });

  it('returns sanitized diagnostics for product and stock read failures', async () => {
    const service = makeService({
      productError: Object.assign(new Error('Produto 07685079364 token=secret not found'), {
        code: 'MAGAZORD_PRODUCT_NOT_FOUND',
        statusCode: 404,
      }),
      stockError: Object.assign(new Error('Stock not found for token=abc'), {
        code: 'MAGAZORD_STOCK_NOT_FOUND',
        statusCode: 404,
      }),
    });

    const result = await service.debugProductDeposit('account-1', '58381');

    expect(result.productRead).toMatchObject({
      attempted: true,
      found: false,
      providerPath: '/produtos/58381',
      requestMethod: 'GET',
      statusCode: 404,
      errorCode: 'MAGAZORD_PRODUCT_NOT_FOUND',
    });
    expect(result.stockByProductRead).toMatchObject({
      attempted: true,
      found: false,
      providerPath: '/produtos/58381/estoque',
      requestMethod: 'GET',
      statusCode: 404,
      errorCode: 'MAGAZORD_STOCK_NOT_FOUND',
    });
    expect(JSON.stringify(result)).not.toContain('07685079364');
    expect(JSON.stringify(result)).not.toContain('token=secret');
    expect(JSON.stringify(result)).not.toContain('token=abc');
    expect(result.confidence).toBe('FOUND_IN_ORDER_ONLY');
  });

  it('returns clear blockers when product or stock paths are not configured', async () => {
    const service = makeService({
      config: {
        magazordProductByIdPath: '',
        magazordProductStockPath: '',
      },
    });

    const result = await service.debugProductDeposit('account-1', '58381');

    expect(result.pathBlockers).toEqual([
      'MAGAZORD_PRODUCT_READ_PATH_NOT_CONFIGURED',
      'MAGAZORD_STOCK_READ_PATH_NOT_CONFIGURED',
    ]);
  });

  it('returns sanitized parser diagnostics for schema errors', async () => {
    const parseResult = z.object({ data: z.object({ id: z.string() }) }).safeParse({ data: {} });
    const service = makeService({
      productError: parseResult.success ? new Error('unexpected') : parseResult.error,
    });

    const result = await service.debugProductDeposit('account-1', '58381');

    expect(result.productRead).toMatchObject({
      attempted: true,
      found: false,
      errorCode: 'SCHEMA_PARSE_ERROR',
      parserError: {
        name: 'ZodError',
        issueCount: 1,
        issues: [expect.objectContaining({ path: 'data.id', code: 'invalid_type' })],
      },
    });
  });
});

function makeService(
  overrides: {
    productRawPayload?: Record<string, unknown>;
    stockRawPayload?: Record<string, unknown>;
    productError?: Error;
    stockError?: Error;
    config?: Partial<ReturnType<typeof defaultConfig>>;
    httpClient?: { get: jest.Mock };
  } = {},
) {
  const config = { ...defaultConfig(), ...overrides.config };
  const orderMappings = {
    getByMagazordOrderId: jest.fn().mockResolvedValue({
      id: 'order-mapping-1',
      rawMagazordOrder: {
        data: {
          arrayPedidoRastreio: [
            {
              pedidoItem: [
                {
                  produtoDerivacaoCodigo: '57078117-25-MARI',
                  produtoId: 58381,
                  produtoDerivacaoId: 123,
                  deposito: 186,
                  depositoNome: 'Lojista Pavani Calcados',
                },
              ],
            },
          ],
        },
      },
    }),
  };
  const productMappings = {
    findBySku: jest.fn(async (_accountId: string, sku: string) => ({
      sku,
      blingProductId: `bling-${sku}`,
      magazordProductId: sku === '57078117-25-MARI' ? '58381' : null,
    })),
  };
  const magazordProducts = {
    getProductById: overrides.productError
      ? jest.fn().mockRejectedValue(overrides.productError)
      : jest.fn().mockResolvedValue({
          id: '58381',
          codigo: '57078117-25-MARI',
          nome: 'Tenis Pavani',
          rawPayload: overrides.productRawPayload ?? {
            id: 58381,
            codigo: '57078117-25-MARI',
            variacoes: [{ produtoDerivacaoId: 123, codigo: '57078117-25-MARI' }],
          },
        }),
    findProductBySku: jest.fn().mockResolvedValue({
      found: true,
      magazordProductId: '58381',
      sku: '57078117-25-MARI',
      rawPayload: {},
    }),
  };
  const magazordStocks = {
    getProductStock: overrides.stockError
      ? jest.fn().mockRejectedValue(overrides.stockError)
      : jest.fn().mockResolvedValue({
          productId: '58381',
          sku: '57078117-25-MARI',
          quantity: 3,
          rawPayload: overrides.stockRawPayload ?? {
            stockByProduct: {
              produtoId: 58381,
              depositoId: 186,
              quantidade: 3,
            },
          },
        }),
    getVariationStock: jest.fn().mockResolvedValue({
      productId: '58381',
      variationId: '123',
      sku: '57078117-25-MARI',
      quantity: 3,
      rawPayload: {},
    }),
  };
  const magazordVariations = {
    getVariationById: jest.fn().mockResolvedValue({
      id: '123',
      codigo: '57078117-25-MARI',
      rawPayload: {
        id: 123,
        codigo: '57078117-25-MARI',
      },
    }),
  };
  const magazordHttpClientFactory = {
    createForAccount: jest.fn().mockResolvedValue(overrides.httpClient ?? makeProbeHttpClient({})),
  };

  return new MagazordDepositDiscoveryService(
    config as never,
    orderMappings as never,
    productMappings as never,
    magazordProducts as never,
    magazordStocks as never,
    magazordVariations as never,
    magazordHttpClientFactory as never,
  );
}

function makeProbeHttpClient(successByPath: Record<string, unknown>) {
  return {
    get: jest.fn(async (path: string) => {
      if (path in successByPath) {
        return {
          status: 200,
          data: successByPath[path],
          durationMs: 1,
        };
      }
      const error = Object.assign(new Error(`Not found at ${path}`), {
        statusCode: 404,
        code: 'HTTP_404',
      });
      throw error;
    }),
  };
}

function defaultConfig() {
  return {
    magazordProductByIdPath: '/produtos/{id}',
    magazordProductBySkuPath: '/produtos?sku={sku}',
    magazordProductVariationByIdPath: '/produtos/{productId}/variacoes/{variationId}',
    magazordProductStockPath: '/produtos/{productId}/estoque',
    magazordProductVariationStockPath: '/produtos/{productId}/variacoes/{variationId}/estoque',
  };
}
