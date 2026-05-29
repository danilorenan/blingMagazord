import { Prisma } from '@prisma/client';
import { AppConfigService } from '../../src/config/app-config.service';
import { OrderBlingSyncService } from '../../src/domain/orders/order-bling-sync.service';
import { OrderBlingSyncNotReadyError } from '../../src/domain/orders/order.errors';
import { validateBlingOrderPayloadForRealExecution } from '../../src/domain/orders/order-bling-real-payload-validation';
import {
  BlingOrderLookupResponseSchema,
  BlingOrderPayloadSchema,
  BlingOrderResponseSchema,
} from '../../src/integrations/bling/orders/bling-orders.schemas';
import { BlingOrdersClient } from '../../src/integrations/bling/orders/bling-orders.client';
import { BlingOrderDiagnosticsService } from '../../src/integrations/bling/orders/bling-order-diagnostics.service';
import { BlingContactDiagnosticsService } from '../../src/integrations/bling/contacts/bling-contact-diagnostics.service';
import { BlingContactsClient } from '../../src/integrations/bling/contacts/bling-contacts.client';
import { RealOrderPilotRawDataDebugService } from '../../src/real-order-pilot/services/real-order-pilot-raw-data-debug.service';
import { CanonicalOrderToBlingOrderMapper } from '../../src/mappers/bling/canonical-order-to-bling-order.mapper';
import { MagazordOrderToCanonicalMapper } from '../../src/mappers/magazord/magazord-order-to-canonical.mapper';
import { ExternalHttpClient } from '../../src/http/external-http-client';
import { ExternalHttpClientMetrics } from '../../src/http/external-http-client.metrics';
import { ExternalHttpStatusError } from '../../src/http/external-http-client.errors';
import { BlingOrderProviderSuccessIdMissingError } from '../../src/integrations/bling/orders/bling-orders.errors';
import {
  ExternalHttpTransport,
  NormalizedExternalHttpRequest,
} from '../../src/http/external-http-client.types';
import { RateLimitService } from '../../src/http/rate-limit/rate-limit.service';
import { InMemoryRateLimitStore } from '../../src/http/rate-limit/in-memory-rate-limit-store';
import { RetryPolicyService } from '../../src/domain/sync/retry-policy.service';
import { SecretRedactionService } from '../../src/security/secret-redaction.service';

class CapturingTransport implements ExternalHttpTransport {
  requests: NormalizedExternalHttpRequest[] = [];

  constructor(private readonly responses: unknown[]) {}

  // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
  request = async <T>(request: NormalizedExternalHttpRequest) => {
    this.requests.push(request);
    const response = this.responses.shift();
    if (response instanceof Error) throw response;
    return { status: 200, statusText: 'OK', headers: {}, data: response as T };
  };
}

class FailingTransport implements ExternalHttpTransport {
  requests: NormalizedExternalHttpRequest[] = [];

  constructor(private readonly error: Error) {}

  request = async (request: NormalizedExternalHttpRequest): Promise<never> => {
    this.requests.push(request);
    throw this.error;
  };
}

const rawOrder = {
  id: 'mag-order-1',
  numero: '1001',
  data: '2026-05-22',
  status: 'novo',
  cliente: {
    nome: 'Cliente Teste',
    documento: '123.456.789-01',
    email: 'cliente@example.com',
    telefone: '(11) 99999-9999',
  },
  enderecoEntrega: {
    logradouro: 'Rua Teste',
    numero: '123',
    bairro: 'Centro',
    cidade: 'Sao Paulo',
    uf: 'SP',
    cep: '01001-000',
  },
  itens: [
    {
      id: 'item-1',
      sku: 'SKU-001',
      nome: 'Produto Teste',
      quantidade: 1,
      valorUnitario: 99.9,
      valorTotal: 99.9,
    },
  ],
  pagamentos: [{ metodo: 'Pix', status: 'pago', valor: 99.9, parcelas: 1 }],
  valorTotal: 99.9,
};

describe('Bling order sync', () => {
  it('validates payload schema and required items', () => {
    const payload = validBlingPayload();
    expect(BlingOrderPayloadSchema.parse(payload).numeroLoja).toBe('MAGAZORD-mag-order-1');
    expect(() => BlingOrderPayloadSchema.parse({ ...payload, numeroLoja: '' })).toThrow();
    expect(() => BlingOrderPayloadSchema.parse({ ...payload, itens: [] })).toThrow();
    expect(() =>
      BlingOrderPayloadSchema.parse({
        ...payload,
        itens: [{ codigo: '', descricao: 'Produto', quantidade: 1, valor: 1 }],
      }),
    ).toThrow();
  });

  it('accepts Bling order response situacao as string, number or object', () => {
    expect(
      BlingOrderResponseSchema.parse({
        id: 'bling-order-1',
        numeroLoja: 'MAGAZORD-mag-order-1',
        situacao: 'Em aberto',
      }).situacao,
    ).toBe('Em aberto');
    expect(
      BlingOrderResponseSchema.parse({
        id: 'bling-order-1',
        numeroLoja: 'MAGAZORD-mag-order-1',
        situacao: 6,
      }).situacao,
    ).toBe('6');
    expect(
      BlingOrderResponseSchema.parse({
        id: 'bling-order-1',
        numeroLoja: 'MAGAZORD-mag-order-1',
        situacao: { id: 6, valor: 6, nome: 'Em aberto' },
      }).situacao,
    ).toBe('6');
  });

  it('parses lookup responses with object situacao without throwing', () => {
    const result = BlingOrderLookupResponseSchema.parse({
      data: [
        {
          id: 123456,
          numeroLoja: 'MAGAZORD-mag-order-1',
          situacao: { id: 6, valor: 6, nome: 'Em aberto' },
        },
      ],
    });

    expect(result).toMatchObject({
      found: true,
      blingOrderId: '123456',
      externalReference: 'MAGAZORD-mag-order-1',
    });
  });

  it('maps CanonicalOrder to Bling payload without raw payload or secrets', () => {
    const canonical = new MagazordOrderToCanonicalMapper().mapOrder('account-1', rawOrder).order;
    const mapped = new CanonicalOrderToBlingOrderMapper({
      blingOrderExternalReferencePrefix: 'MAGAZORD',
    }).map(canonical, makeOrder(), [makeItem()]);

    expect(mapped.payload).toMatchObject({
      numeroLoja: 'MAGAZORD-mag-order-1',
      contato: { nome: 'Cliente Teste', tipoPessoa: 'F', numeroDocumento: '12345678901' },
      itens: [{ codigo: 'SKU-001', quantidade: 1, valor: 99.9 }],
      totalVenda: 99.9,
    });
    expect(mapped.missingRequirements).toEqual([]);
    expect(JSON.stringify(mapped.payload)).not.toContain('rawPayload');
  });

  it('maps real Magazord v2 top-level customer, address, payment and totals fields', async () => {
    const { service } = makeSyncService([], undefined, {
      rawMagazordOrder: realLikeMagazordV2Order(),
    });

    const debug = await service.debugBlingPayloadForRealExecution('account-1', 'mag-order-1');

    expect(debug).toMatchObject({
      validForRealExecution: true,
      blockers: [],
      routing: {
        routingRequired: false,
        routingStatus: 'NOT_FOUND',
      },
      payloadPreview: {
        contato: {
          id: 'bling-contact-1',
          nome: 'Cliente Real',
          tipoPessoa: 'F',
          numeroDocumento: '12345678901',
          email: 'cliente.real@example.com',
        },
        enderecoEntrega: {
          endereco: 'Rua Real',
          numero: '123',
          bairro: 'Centro',
          municipio: 'Sao Paulo',
          uf: 'SP',
          cep: '01001000',
        },
        parcelas: [
          { formaPagamento: 'Pix', valor: 119.9, parcelas: 1, dataVencimento: '2026-05-22' },
        ],
        transporte: { frete: 20 },
        totalProdutos: 99.9,
        totalVenda: 119.9,
      },
      contatoHasBlingId: true,
      contatoBlingId: 'bling-contact-1',
      itemProductMappings: [{ sku: 'SKU-001', blingProductId: 'bling-product-1' }],
    });
  });

  it('payload debug shows resolved multi-Bling target account', async () => {
    const { service } = makeSyncService(
      [],
      undefined,
      { rawMagazordOrder: realLikeMagazordV2Order() },
      {},
      {
        routingRequired: true,
        status: 'RESOLVED',
        targetBlingAccountId: 'target-bling-1',
        targetBlingAccountSlug: 'bling-loja-1',
        matchedRules: [{ id: 'rule-1', name: 'Loja 1' }],
        blockers: [],
        warnings: [],
        confidence: 1,
      },
    );

    const debug = await service.debugBlingPayloadForRealExecution('account-1', 'mag-order-1');

    expect(debug).toMatchObject({
      routing: {
        routingRequired: true,
        routingStatus: 'RESOLVED',
        targetBlingAccountId: 'target-bling-1',
        targetBlingAccountSlug: 'bling-loja-1',
      },
    });
  });

  it('does not send an order to a Bling account different from resolved routing target', async () => {
    const { service, mocks } = makeSyncService(
      [],
      undefined,
      { rawMagazordOrder: realLikeMagazordV2Order() },
      {},
      {
        routingRequired: true,
        status: 'RESOLVED',
        targetBlingAccountId: 'other-bling-account',
        targetBlingAccountSlug: 'bling-outra-loja',
        matchedRules: [{ id: 'rule-1', name: 'Outra loja' }],
        blockers: [],
        warnings: [],
        confidence: 1,
      },
    );
    mocks.routing.buildExecutionBlockers.mockReturnValue(['TARGET_BLING_ACCOUNT_MISMATCH']);

    await expect(service.syncOrderToBling('account-1', 'mag-order-1')).rejects.toThrow(
      'Order is not ready for Bling sync',
    );
    expect(mocks.blingOrders.upsertOrder).not.toHaveBeenCalled();
  });

  it('BlingOrdersClient looks up before create and uses internal Bearer only in request', async () => {
    const transport = new CapturingTransport([
      {
        data: [
          {
            id: 'bling-order-1',
            numeroLoja: 'MAGAZORD-mag-order-1',
            situacao: { id: 6, valor: 6, nome: 'Em aberto' },
          },
        ],
      },
      { data: [] },
      { id: 'bling-order-2', numeroLoja: 'MAGAZORD-mag-order-2' },
    ]);
    const client = new BlingOrdersClient(
      {
        blingOrderByExternalReferencePath: '/pedidos/vendas?numeroLoja={externalReference}',
        blingOrderByIdPath: '/pedidos/vendas/{id}',
        blingOrdersPath: '/pedidos/vendas',
      } as AppConfigService,
      { getValidAccessToken: jest.fn().mockResolvedValue('internal-token') } as never,
      {
        createApiClient: () =>
          new ExternalHttpClient(
            {
              providerName: 'BLING',
              baseUrl: 'https://api.bling.test',
              timeoutMs: 1000,
              retryEnabled: false,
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
      } as never,
    );

    const existing = await client.upsertOrder('account-1', validBlingPayload());
    const created = await client.upsertOrder('account-1', {
      ...validBlingPayload(),
      numeroLoja: 'MAGAZORD-mag-order-2',
    });

    expect(existing).toMatchObject({ action: 'SKIPPED', blingOrderId: 'bling-order-1' });
    expect(created).toMatchObject({ action: 'CREATED', blingOrderId: 'bling-order-2' });
    expect(transport.requests.map((request) => request.method)).toEqual(['GET', 'GET', 'POST']);
    expect(transport.requests[0]?.headers.authorization).toBe('Bearer internal-token');
    expect(JSON.stringify(created)).not.toContain('internal-token');
  });

  it('BlingOrdersClient keeps idempotency when lookup finds an order with object situacao', async () => {
    const transport = new CapturingTransport([
      {
        data: [
          {
            id: 'bling-order-existing',
            numeroLoja: 'MAGAZORD-mag-order-1',
            situacao: { id: 6, valor: 6, nome: 'Em aberto' },
          },
        ],
      },
    ]);
    const client = makeBlingOrdersClient(transport);

    const existing = await client.upsertOrder('account-1', validBlingPayload());

    expect(existing).toMatchObject({
      action: 'SKIPPED',
      blingOrderId: 'bling-order-existing',
    });
    expect(transport.requests.map((request) => request.method)).toEqual(['GET']);
  });

  it('BlingOrdersClient preserves sanitized 400 provider validation details', async () => {
    const providerBody = {
      error: {
        type: 'VALIDATION_ERROR',
        message: 'Campo enderecoEntrega.uf invalido',
        fields: [
          {
            field: 'enderecoEntrega.uf',
            message: 'UF invalida',
            documento: '12345678901',
            email: 'cliente.real@example.com',
          },
        ],
      },
    };
    const transport = new FailingTransport(
      new ExternalHttpStatusError(400, 'Bad Request', providerBody),
    );
    const client = makeBlingOrdersClient(transport);

    await expect(client.createOrder('account-1', validBlingPayload())).rejects.toMatchObject({
      code: 'BLING_ORDER_VALIDATION_ERROR',
      details: {
        providerStatus: 400,
        providerErrorCode: 'VALIDATION_ERROR',
        providerMessage: 'Campo enderecoEntrega.uf invalido',
        externalRequestId: expect.any(String),
        providerPath: '/pedidos/vendas',
        operation: 'CREATE_BLING_ORDER',
        providerValidationErrors: [
          {
            field: 'enderecoEntrega.uf',
            message: 'UF invalida',
            documento: '[REDACTED]',
            email: '[REDACTED]',
          },
        ],
      },
    });
  });

  it('BlingOrdersClient createOrder sends a non-empty JSON body with content-type', async () => {
    const transport = new CapturingTransport([
      { id: 'bling-order-created', numeroLoja: 'MAGAZORD-mag-order-1' },
    ]);
    const client = makeBlingOrdersClient(transport);

    const result = await client.createOrder('account-1', validBlingPayload());

    expect(result.id).toBe('bling-order-created');
    expect(transport.requests).toHaveLength(1);
    const request = transport.requests[0];
    expect(request?.method).toBe('POST');
    expect(request?.path).toBe('/pedidos/vendas');
    expect(request?.body).toMatchObject({
      numeroLoja: 'MAGAZORD-mag-order-1',
      contato: { nome: 'Cliente Teste' },
      itens: [{ codigo: 'SKU-001' }],
    });
    expect(request?.body).not.toEqual({});
    expect(request?.body).not.toBeNull();
    expect(request?.headers['content-type']).toBe('application/json');
    expect(JSON.stringify(request)).not.toContain('12345678901');
  });

  it('BlingOrdersClient parses create responses with top-level, data and data.pedido ids', async () => {
    const transport = new CapturingTransport([
      { id: 'bling-order-top', numeroLoja: 'MAGAZORD-mag-order-1' },
      { data: { id: 'bling-order-data', numeroLoja: 'MAGAZORD-mag-order-1' } },
      { data: { pedido: { id: 'bling-order-pedido', numeroLoja: 'MAGAZORD-mag-order-1' } } },
    ]);
    const client = makeBlingOrdersClient(transport);

    await expect(client.createOrder('account-1', validBlingPayload())).resolves.toMatchObject({
      id: 'bling-order-top',
    });
    await expect(client.createOrder('account-1', validBlingPayload())).resolves.toMatchObject({
      id: 'bling-order-data',
    });
    await expect(client.createOrder('account-1', validBlingPayload())).resolves.toMatchObject({
      id: 'bling-order-pedido',
    });
    expect(transport.requests.map((request) => request.method)).toEqual(['POST', 'POST', 'POST']);
  });

  it('BlingOrdersClient performs exact numeroLoja lookup when create succeeds without id', async () => {
    const transport = new CapturingTransport([
      { data: [] },
      { data: { mensagem: 'Pedido salvo sem id direto' } },
      {
        data: [
          {
            id: 'bling-order-after-create',
            numeroLoja: 'MAGAZORD-mag-order-1',
            situacao: { id: 6, nome: 'Em aberto' },
          },
        ],
      },
    ]);
    const client = makeBlingOrdersClient(transport);

    await expect(client.upsertOrder('account-1', validBlingPayload())).resolves.toMatchObject({
      action: 'LINKED_AFTER_PROVIDER_SUCCESS',
      blingOrderId: 'bling-order-after-create',
      response: {
        found: true,
        externalReference: 'MAGAZORD-mag-order-1',
      },
    });
    expect(transport.requests.map((request) => request.method)).toEqual(['GET', 'POST', 'GET']);
  });

  it('BlingOrdersClient never links provider success without exact numeroLoja lookup match', async () => {
    const transport = new CapturingTransport([
      { data: [] },
      { data: { mensagem: 'Pedido salvo sem id direto' } },
      {
        data: [
          {
            id: 'wrong-order',
            numeroLoja: 'OTHER-REFERENCE',
          },
        ],
      },
    ]);
    const client = makeBlingOrdersClient(transport);

    await expect(client.upsertOrder('account-1', validBlingPayload())).rejects.toMatchObject({
      code: 'BLING_ORDER_PROVIDER_SUCCESS_ID_MISSING',
      details: {
        postSucceeded: true,
        lookupByNumeroLojaFound: false,
        numeroLoja: 'MAGAZORD-mag-order-1',
      },
    });
    expect(transport.requests.map((request) => request.method)).toEqual(['GET', 'POST', 'GET']);
  });

  it('BlingOrdersClient createOrder returns explicit provider success id missing error', async () => {
    const transport = new CapturingTransport([
      { data: { mensagem: 'Pedido salvo sem id direto' } },
    ]);
    const client = makeBlingOrdersClient(transport);

    await expect(client.createOrder('account-1', validBlingPayload())).rejects.toBeInstanceOf(
      BlingOrderProviderSuccessIdMissingError,
    );
  });

  it('Bling contact diagnostics looks up contacts by document without exposing PII', async () => {
    const transport = new CapturingTransport([
      {
        data: [
          {
            id: 'bling-contact-1',
            nome: 'Cliente Sensivel',
            numeroDocumento: '12345678901',
            email: 'cliente@example.com',
          },
        ],
      },
    ]);
    const diagnostics = new BlingContactDiagnosticsService(makeBlingContactsClient(transport));

    const result = await diagnostics.findByDocument('account-1', '123.456.789-01');

    expect(result).toMatchObject({
      found: true,
      exactContactId: 'bling-contact-1',
      contacts: [{ id: 'bling-contact-1', numeroDocumento: '123***01' }],
    });
    expect(transport.requests[0]?.method).toBe('GET');
    expect(JSON.stringify(result)).not.toContain('12345678901');
    expect(JSON.stringify(result)).not.toContain('cliente@example.com');
  });

  it('BlingOrdersClient does not treat an unfiltered list as an idempotent match', async () => {
    const transport = new CapturingTransport([
      {
        data: [
          {
            id: 'bling-order-other',
            numeroLoja: 'OTHER-REFERENCE',
            situacao: { id: 6, valor: 6, nome: 'Em aberto' },
          },
        ],
      },
    ]);
    const client = makeBlingOrdersClient(transport);

    const lookup = await client.findOrderByExternalReference('account-1', 'MAGAZORD-mag-order-1');

    expect(lookup).toEqual({ found: false });
    expect(transport.requests.map((request) => request.method)).toEqual(['GET']);
  });

  it('BlingOrdersClient returns the exact numeroLoja match even when it is not first', async () => {
    const transport = new CapturingTransport([
      {
        data: [
          {
            id: 'bling-order-other',
            numeroLoja: 'OTHER-REFERENCE',
          },
          {
            id: 'bling-order-exact',
            numeroLoja: ' MAGAZORD-mag-order-1 ',
            situacao: { id: 6, valor: 6, nome: 'Em aberto' },
          },
        ],
      },
    ]);
    const client = makeBlingOrdersClient(transport);

    const lookup = await client.findOrderByExternalReference('account-1', 'MAGAZORD-mag-order-1');

    expect(lookup).toMatchObject({
      found: true,
      blingOrderId: 'bling-order-exact',
      externalReference: ' MAGAZORD-mag-order-1 ',
    });
    expect(transport.requests.map((request) => request.method)).toEqual(['GET']);
  });

  it('BlingOrdersClient returns not found when a wide 100-order response has no exact numeroLoja', async () => {
    const transport = new CapturingTransport([
      {
        data: Array.from({ length: 100 }, (_, index) => ({
          id: index === 0 ? '25880738694' : `bling-order-${String(index)}`,
          numeroLoja: index === 0 ? 'GSH1YV31900N033' : `OTHER-REFERENCE-${String(index)}`,
        })),
      },
    ]);
    const client = makeBlingOrdersClient(transport);

    const lookup = await client.findOrderByExternalReference('account-1', 'MAGAZORD-0012605146661');

    expect(lookup).toEqual({ found: false });
    expect(transport.requests.map((request) => request.method)).toEqual(['GET']);
  });

  it('Bling order diagnostics lists orders by numeroLoja with object situacao', async () => {
    const transport = new CapturingTransport([
      {
        data: [
          {
            id: '25880738694',
            numero: '47300',
            numeroLoja: 'MAGAZORD-mag-order-1',
            situacao: { id: 6, valor: 6, nome: 'Em aberto' },
            contato: {
              nome: 'Cliente Sensivel',
              email: 'cliente@example.com',
              telefone: '(11) 99999-9999',
              numeroDocumento: '12345678901',
            },
            total: 226.07,
            loja: { id: 1, nome: 'Loja' },
          },
        ],
      },
    ]);
    const diagnostics = new BlingOrderDiagnosticsService(makeBlingOrdersClient(transport));

    const result = await diagnostics.findByNumeroLoja('account-1', 'MAGAZORD-mag-order-1');

    expect(result).toMatchObject({
      found: true,
      count: 1,
      orders: [
        {
          id: '25880738694',
          numero: '47300',
          numeroLoja: 'MAGAZORD-mag-order-1',
          situacao: '6',
          total: 226.07,
        },
      ],
      request: { providerName: 'BLING', status: 200 },
    });
    expect(transport.requests.map((request) => request.method)).toEqual(['GET']);
    expect(JSON.stringify(result)).not.toContain('12345678901');
    expect(JSON.stringify(result)).not.toContain('cliente@example.com');
    expect(JSON.stringify(result)).not.toContain('Bearer');
  });

  it('Bling order diagnostics reports responseCount but only returns exact numeroLoja matches', async () => {
    const transport = new CapturingTransport([
      {
        data: [
          {
            id: 'bling-order-other',
            numero: '46371',
            numeroLoja: 'OTHER-REFERENCE',
          },
        ],
      },
    ]);
    const diagnostics = new BlingOrderDiagnosticsService(makeBlingOrdersClient(transport));

    const result = await diagnostics.findByNumeroLoja('account-1', 'MAGAZORD-mag-order-1');

    expect(result).toMatchObject({
      found: false,
      count: 0,
      responseCount: 1,
      orders: [],
    });
  });

  it('Bling order diagnostics reads order by id with sanitized items and contact', async () => {
    const transport = new CapturingTransport([
      {
        data: {
          id: '25880738694',
          numero: '47300',
          numeroLoja: 'MAGAZORD-mag-order-1',
          situacao: 'Em aberto',
          contato: {
            nome: 'Cliente Sensivel',
            email: 'cliente@example.com',
            telefone: '(11) 99999-9999',
          },
          itens: [{ codigo: 'SKU-001', descricao: 'Produto teste', quantidade: 1, valor: 70 }],
        },
      },
    ]);
    const diagnostics = new BlingOrderDiagnosticsService(makeBlingOrdersClient(transport));

    const result = await diagnostics.findById('account-1', '25880738694');

    expect(result).toMatchObject({
      found: true,
      id: '25880738694',
      numero: '47300',
      numeroLoja: 'MAGAZORD-mag-order-1',
      itens: [{ codigo: 'SKU-001', quantidade: 1, valor: 70 }],
    });
    expect(transport.requests.map((request) => request.method)).toEqual(['GET']);
    expect(JSON.stringify(result)).not.toContain('cliente@example.com');
    expect(JSON.stringify(result)).not.toContain('Bearer');
  });

  it('dry-run does not call Bling, sync updates OrderMapping and repeated sync skips', async () => {
    const { service, mocks } = makeSyncService();

    const dryRun = await service.dryRunSyncOrderToBling('account-1', 'mag-order-1');
    expect(dryRun).toMatchObject({ action: 'DRY_RUN', ready: true });
    expect(dryRun.payloadPreview?.numeroLoja).toBe('MAGAZORD-mag-order-1');
    expect(mocks.blingOrders.upsertOrder.mock.calls).toHaveLength(0);

    const synced = await service.syncOrderToBling('account-1', 'mag-order-1');
    expect(synced).toMatchObject({
      action: 'CREATED',
      status: 'SYNCED',
      blingOrderId: 'bling-order-1',
    });
    expect(mocks.blingOrders.upsertOrder.mock.calls[0]?.[1]).toMatchObject({
      contato: { id: 'bling-contact-1' },
      itens: [{ produto: { id: 'bling-product-1' } }],
      parcelas: [{ dataVencimento: '2026-05-22' }],
    });
    expect(mocks.orderMappings.markSyncedWithBlingResult).toHaveBeenCalled();

    mocks.orderMappings.getByMagazordOrderId.mockResolvedValue(
      makeOrder({ blingOrderId: 'bling-order-1' }),
    );
    const repeated = await service.syncOrderToBling('account-1', 'mag-order-1');
    expect(repeated.action).toBe('SKIPPED');
  });

  it('sync treats existing Bling order with object situacao as idempotent skip', async () => {
    const transport = new CapturingTransport([
      {
        data: [
          {
            id: 'bling-order-existing',
            numeroLoja: 'MAGAZORD-mag-order-1',
            situacao: { id: 6, valor: 6, nome: 'Em aberto' },
          },
        ],
      },
    ]);
    const { service, mocks } = makeSyncService([], makeBlingOrdersClient(transport));

    const result = await service.syncOrderToBling('account-1', 'mag-order-1');

    expect(result).toMatchObject({
      action: 'SKIPPED',
      status: 'SYNCED',
      blingOrderId: 'bling-order-existing',
    });
    expect(transport.requests.map((request) => request.method)).toEqual(['GET']);
    expect(mocks.orderMappings.markSyncedWithBlingResult).toHaveBeenCalledWith(
      'order-mapping-1',
      expect.objectContaining({ blingOrderId: 'bling-order-existing' }),
    );
  });

  it('sync does not skip or save a Bling id when lookup returns only mismatched numeroLoja orders', async () => {
    const transport = new CapturingTransport([
      {
        data: [
          {
            id: '25880738694',
            numeroLoja: 'GSH1YV31900N033',
            situacao: { id: 6, valor: 6, nome: 'Em aberto' },
          },
        ],
      },
      {
        id: 'new-bling-order',
        numeroLoja: 'MAGAZORD-mag-order-1',
      },
    ]);
    const { service, mocks } = makeSyncService([], makeBlingOrdersClient(transport));

    const result = await service.syncOrderToBling('account-1', 'mag-order-1');

    expect(result).toMatchObject({
      action: 'CREATED',
      status: 'SYNCED',
      blingOrderId: 'new-bling-order',
    });
    expect(transport.requests.map((request) => request.method)).toEqual(['GET', 'POST']);
    expect(mocks.orderMappings.markSyncedWithBlingResult).not.toHaveBeenCalledWith(
      'order-mapping-1',
      expect.objectContaining({ blingOrderId: '25880738694' }),
    );
  });

  it('sync links OrderMapping after provider success without id when exact numeroLoja lookup finds it', async () => {
    const transport = new CapturingTransport([
      { data: [] },
      { data: { mensagem: 'Pedido salvo sem id direto' } },
      {
        data: [
          {
            id: 'bling-order-after-create',
            numeroLoja: 'MAGAZORD-mag-order-1',
          },
        ],
      },
    ]);
    const { service, mocks } = makeSyncService([], makeBlingOrdersClient(transport));

    const result = await service.syncOrderToBling('account-1', 'mag-order-1');

    expect(result).toMatchObject({
      action: 'LINKED_AFTER_PROVIDER_SUCCESS',
      status: 'SYNCED',
      blingOrderId: 'bling-order-after-create',
    });
    expect(transport.requests.map((request) => request.method)).toEqual(['GET', 'POST', 'GET']);
    expect(mocks.orderMappings.markSyncedWithBlingResult).toHaveBeenCalledWith(
      'order-mapping-1',
      expect.objectContaining({ blingOrderId: 'bling-order-after-create' }),
    );
  });

  it('blocks not-ready orders before calling Bling', async () => {
    const { service, mocks } = makeSyncService(['ITEM_PRODUCT_MAPPING_MISSING']);
    await expect(service.syncOrderToBling('account-1', 'mag-order-1')).rejects.toThrow(
      OrderBlingSyncNotReadyError,
    );
    expect(mocks.blingOrders.upsertOrder.mock.calls).toHaveLength(0);
  });

  it('blocks the legacy whole-order sync when a suborder split plan exists', async () => {
    const { service, mocks } = makeSyncService([]);
    mocks.orderDepositSplit.previewFromRaw.mockResolvedValueOnce({
      orderSplitPreview: {
        splitRequired: true,
        suborderIdempotencyPreview: [
          {
            existingOrderSubMapping: true,
            existingLocalMapping: true,
          },
        ],
        groups: [],
        writesPerformed: false,
      },
    });

    await expect(service.syncOrderToBling('account-1', 'mag-order-1')).rejects.toMatchObject({
      details: {
        blockers: expect.arrayContaining([
          'MULTI_DEPOSIT_ORDER_SPLIT_REQUIRED',
          'ORDER_HAS_SUBORDER_SPLIT_PLAN',
          'USE_SUBORDER_FLOW_INSTEAD',
          'SUBORDER_REAL_EXECUTION_NOT_ENABLED',
        ]),
      },
    });
    expect(mocks.blingOrders.upsertOrder.mock.calls).toHaveLength(0);
  });

  it('blocks real execution payloads with customer placeholder before calling Bling', async () => {
    const { service, mocks } = makeSyncService([], undefined, {
      rawMagazordOrder: {
        ...rawOrder,
        cliente: {},
      },
    });

    await expect(service.syncOrderToBling('account-1', 'mag-order-1')).rejects.toMatchObject({
      details: { blockers: expect.arrayContaining(['CUSTOMER_NAME_PLACEHOLDER']) },
    });
    expect(mocks.blingOrders.upsertOrder.mock.calls).toHaveLength(0);
  });

  it('blocks real execution payloads with invalid UF before calling Bling', async () => {
    const { service, mocks } = makeSyncService([], undefined, {
      rawMagazordOrder: {
        ...rawOrder,
        enderecoEntrega: { ...rawOrder.enderecoEntrega, uf: 'NA' },
      },
    });

    await expect(service.syncOrderToBling('account-1', 'mag-order-1')).rejects.toMatchObject({
      details: { blockers: expect.arrayContaining(['ADDRESS_UF_INVALID']) },
    });
    expect(mocks.blingOrders.upsertOrder.mock.calls).toHaveLength(0);
  });

  it('blocks real execution payloads with placeholder CEP before calling Bling', async () => {
    const { service, mocks } = makeSyncService([], undefined, {
      rawMagazordOrder: {
        ...rawOrder,
        enderecoEntrega: { ...rawOrder.enderecoEntrega, cep: '00000000' },
      },
    });

    await expect(service.syncOrderToBling('account-1', 'mag-order-1')).rejects.toMatchObject({
      details: { blockers: expect.arrayContaining(['ADDRESS_CEP_INVALID']) },
    });
    expect(mocks.blingOrders.upsertOrder.mock.calls).toHaveLength(0);
  });

  it('blocks real execution payloads without document before calling Bling', async () => {
    const { service, mocks } = makeSyncService([], undefined, {
      rawMagazordOrder: {
        ...rawOrder,
        cliente: { ...rawOrder.cliente, documento: undefined },
      },
    });

    await expect(service.syncOrderToBling('account-1', 'mag-order-1')).rejects.toMatchObject({
      details: { blockers: expect.arrayContaining(['CUSTOMER_DOCUMENT_MISSING']) },
    });
    expect(mocks.blingOrders.upsertOrder.mock.calls).toHaveLength(0);
  });

  it('blocks real execution payloads without payments before calling Bling', async () => {
    const { service, mocks } = makeSyncService([], undefined, {
      rawMagazordOrder: {
        ...rawOrder,
        pagamentos: undefined,
        pagamento: undefined,
      },
    });

    await expect(service.syncOrderToBling('account-1', 'mag-order-1')).rejects.toMatchObject({
      details: { blockers: expect.arrayContaining(['PAYMENT_NOT_PREPARED_IN_MAPPING']) },
    });
    expect(mocks.blingOrders.upsertOrder.mock.calls).toHaveLength(0);
  });

  it('blocks real execution payloads without Bling contact id before calling Bling', async () => {
    const { service, mocks } = makeSyncService([], undefined, {}, { contactFound: false });

    await expect(service.syncOrderToBling('account-1', 'mag-order-1')).rejects.toMatchObject({
      details: { blockers: expect.arrayContaining(['BLING_CONTACT_ID_MISSING']) },
    });
    expect(mocks.blingOrders.upsertOrder.mock.calls).toHaveLength(0);
  });

  it('blocks real execution payloads without Bling product id before calling Bling', async () => {
    const { service, mocks } = makeSyncService([], undefined, {}, { productFound: false });

    await expect(service.syncOrderToBling('account-1', 'mag-order-1')).rejects.toMatchObject({
      details: { blockers: expect.arrayContaining(['ITEM_BLING_PRODUCT_ID_MISSING']) },
    });
    expect(mocks.blingOrders.upsertOrder.mock.calls).toHaveLength(0);
  });

  it('blocks real execution payloads with invalid payment due date locally', () => {
    const validation = validateBlingOrderPayloadForRealExecution({
      ...validBlingPayload(),
      contato: {
        id: 'bling-contact-1',
        nome: 'Cliente Teste',
        tipoPessoa: 'F',
        numeroDocumento: '12345678901',
      },
      enderecoEntrega: {
        endereco: 'Rua Teste',
        numero: '123',
        municipio: 'Sao Paulo',
        uf: 'SP',
        cep: '01001000',
        pais: 'BR',
      },
      itens: [
        {
          codigo: 'SKU-001',
          descricao: 'Produto Teste',
          quantidade: 1,
          valor: 99.9,
          produto: { id: 'bling-product-1' },
        },
      ],
      parcelas: [{ formaPagamento: 'Pix', valor: 99.9, parcelas: 1, dataVencimento: '0000-00-00' }],
    });

    expect(validation.blockers).toContain('PAYMENT_DUE_DATE_INVALID');
  });

  it('keeps payload-debug blocked when raw Magazord data lacks real customer/address/payment data', async () => {
    const { service } = makeSyncService([], undefined, {
      rawMagazordOrder: {
        id: 'mag-order-1',
        itens: rawOrder.itens,
        valorTotal: 99.9,
      },
    });

    const debug = await service.debugBlingPayloadForRealExecution('account-1', 'mag-order-1');

    expect(debug).toMatchObject({
      validForRealExecution: false,
      blockers: expect.arrayContaining([
        'CUSTOMER_NAME_PLACEHOLDER',
        'CUSTOMER_DOCUMENT_MISSING',
        'ADDRESS_PLACEHOLDER',
        'PAYMENT_NOT_PREPARED_IN_MAPPING',
      ]),
    });
  });

  it('raw-data-debug reports candidate paths with masked PII only', async () => {
    const service = new RealOrderPilotRawDataDebugService({
      getByMagazordOrderId: jest.fn().mockResolvedValue(
        makeOrder({
          rawMagazordOrder: realLikeMagazordV2Order(),
        }),
      ),
    } as never);

    const result = await service.debug('account-1', 'mag-order-1');
    const serialized = JSON.stringify(result);

    expect(result).toMatchObject({
      requiredFieldsFound: {
        customerName: true,
        customerDocument: true,
        addressStreet: true,
        addressUf: true,
        addressCep: true,
        payment: true,
        totals: true,
      },
      piiRedactionApplied: true,
    });
    expect(serialized).not.toContain('Cliente Real');
    expect(serialized).not.toContain('12345678901');
    expect(serialized).not.toContain('cliente.real@example.com');
    expect(serialized).not.toContain('Rua Real');
    expect(serialized).toContain('Cli***');
    expect(serialized).toContain('123***01');
  });

  it('blocks real execution payloads with mismatched totals before calling Bling', async () => {
    const { service, mocks } = makeSyncService([], undefined, {
      rawMagazordOrder: {
        ...rawOrder,
        valorTotal: 226.07,
      },
    });

    await expect(service.syncOrderToBling('account-1', 'mag-order-1')).rejects.toMatchObject({
      details: { blockers: expect.arrayContaining(['TOTALS_MISMATCH']) },
    });
    expect(mocks.blingOrders.upsertOrder.mock.calls).toHaveLength(0);
  });

  it('maps Bling provider 400 details into sync error, persisted error and payload debug sample', async () => {
    const providerBody = {
      error: {
        type: 'VALIDATION_ERROR',
        message: 'Campo parcelas.valor invalido',
        fields: [{ field: 'parcelas.valor', message: 'Valor invalido', telefone: '11999999999' }],
      },
    };
    const transport = new CapturingTransport([
      { data: [] },
      new ExternalHttpStatusError(400, 'Bad Request', providerBody),
    ]);
    const { service, mocks } = makeSyncService([], makeBlingOrdersClient(transport));

    await expect(service.syncOrderToBling('account-1', 'mag-order-1')).rejects.toMatchObject({
      code: 'ORDER_BLING_PAYLOAD_VALIDATION_ERROR',
      message: 'Order Bling payload validation failed: Campo parcelas.valor invalido',
      details: {
        providerStatus: 400,
        providerErrorCode: 'VALIDATION_ERROR',
        providerMessage: 'Campo parcelas.valor invalido',
        providerPath: '/pedidos/vendas',
        operation: 'CREATE_BLING_ORDER',
        providerValidationErrors: [
          { field: 'parcelas.valor', message: 'Valor invalido', telefone: '[REDACTED]' },
        ],
      },
    });
    const persistedError = mocks.orderMappings.markError.mock.calls[0]?.[1] as string;
    expect(persistedError).toContain('Campo parcelas.valor invalido');
    expect(persistedError).not.toContain('11999999999');

    mocks.orderMappings.getByMagazordOrderId.mockResolvedValue(
      makeOrder({ lastError: persistedError }),
    );
    const debug = await service.debugBlingPayloadForRealExecution('account-1', 'mag-order-1');
    expect(debug.providerErrorSample).toMatchObject({
      providerStatus: 400,
      providerErrorCode: 'VALIDATION_ERROR',
      providerMessage: 'Campo parcelas.valor invalido',
      providerPath: '/pedidos/vendas',
    });
    expect(JSON.stringify(debug.providerErrorSample)).not.toContain('11999999999');
    expect(debug.outboundBlingRequestDebug).toMatchObject({
      providerPath: '/Api/v3/pedidos/vendas',
      contentType: 'application/json',
      wouldSendBody: true,
      bodyTopLevelKeys: expect.arrayContaining(['numeroLoja', 'contato', 'itens']),
    });
    expect(
      (debug.outboundBlingRequestDebug as { bodyByteLength: number }).bodyByteLength,
    ).toBeGreaterThan(0);
  });

  it('dry-run still returns placeholder risks as warnings without calling Bling', async () => {
    const { service, mocks } = makeSyncService([], undefined, {
      rawMagazordOrder: {
        id: 'mag-order-1',
        itens: rawOrder.itens,
        valorTotal: 99.9,
      },
    });

    const result = await service.dryRunSyncOrderToBling('account-1', 'mag-order-1');

    expect(result).toMatchObject({
      action: 'DRY_RUN',
      ready: true,
      warnings: expect.arrayContaining([
        'CUSTOMER_NAME_PLACEHOLDER',
        'CUSTOMER_DOCUMENT_MISSING',
        'ADDRESS_PLACEHOLDER',
      ]),
    });
    expect(mocks.blingOrders.upsertOrder.mock.calls).toHaveLength(0);
  });

  it('validates a real-ready Bling payload locally', () => {
    const validation = validateBlingOrderPayloadForRealExecution({
      numeroLoja: 'MAGAZORD-mag-order-1',
      contato: {
        id: 'bling-contact-1',
        nome: 'Cliente Teste',
        tipoPessoa: 'F',
        numeroDocumento: '12345678901',
      },
      enderecoEntrega: {
        endereco: 'Rua Teste',
        numero: '123',
        municipio: 'Sao Paulo',
        uf: 'SP',
        cep: '01001000',
        pais: 'BR',
      },
      itens: [
        {
          codigo: 'SKU-001',
          descricao: 'Produto Teste',
          quantidade: 1,
          valor: 99.9,
          produto: { id: 'bling-product-1' },
        },
      ],
      parcelas: [{ formaPagamento: 'Pix', valor: 99.9, parcelas: 1, dataVencimento: '2026-05-22' }],
      transporte: { frete: 0 },
      totalVenda: 99.9,
    });

    expect(validation).toMatchObject({ validForRealExecution: true, blockers: [] });
  });
});

function validBlingPayload() {
  return {
    numeroLoja: 'MAGAZORD-mag-order-1',
    contato: { nome: 'Cliente Teste', tipoPessoa: 'F' as const },
    itens: [{ codigo: 'SKU-001', descricao: 'Produto Teste', quantidade: 1, valor: 99.9 }],
    totalVenda: 99.9,
  };
}

function makeOrder(overrides: Record<string, unknown> = {}) {
  return {
    id: 'order-mapping-1',
    accountId: 'account-1',
    magazordOrderId: 'mag-order-1',
    magazordOrderNumber: '1001',
    blingOrderId: null,
    blingOrderNumber: null,
    status: 'NEW',
    syncStatus: 'VALIDATING',
    customerDocument: '12345678901',
    customerName: 'Cliente Teste',
    customerEmail: 'cliente@example.com',
    totalAmount: new Prisma.Decimal(99.9),
    sourceHash: 'source-hash',
    targetHash: null,
    importedAt: new Date(),
    lastSyncedAt: null,
    lastError: null,
    idempotencyKey: 'idem',
    rawMagazordOrder: rawOrder,
    rawBlingResponse: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as never;
}

function makeItem(overrides: Record<string, unknown> = {}) {
  return {
    id: 'item-mapping-1',
    accountId: 'account-1',
    orderMappingId: 'order-mapping-1',
    externalItemId: 'item-1',
    sku: 'SKU-001',
    productMappingId: 'product-mapping-1',
    variationMappingId: null,
    name: 'Produto Teste',
    position: 0,
    blingProductId: null,
    magazordItemId: 'item-1',
    quantity: new Prisma.Decimal(1),
    unitPrice: new Prisma.Decimal(99.9),
    discount: new Prisma.Decimal(0),
    total: new Prisma.Decimal(99.9),
    rawPayload: rawOrder.itens[0],
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as never;
}

function realLikeMagazordV2Order() {
  return {
    id: 2401028,
    codigo: '0012605146661',
    numero: '473',
    data: '2026-05-22',
    status: 'novo',
    pessoaNome: 'Cliente Real',
    pessoaCpfCnpj: '123.456.789-01',
    pessoaEmail: 'cliente.real@example.com',
    pessoaTelefone: '(11) 99999-9999',
    nomeDestinatario: 'Cliente Real',
    logradouro: 'Rua Real',
    numeroEndereco: '123',
    bairro: 'Centro',
    cidadeNome: 'Sao Paulo',
    estadoSigla: 'SP',
    cep: '01001-000',
    paisNome: 'BR',
    valorProduto: 99.9,
    valorFrete: 20,
    valorDesconto: 0,
    valorTotalFinal: 119.9,
    formaPagamentoNome: 'Pix',
    formaPagamentoId: 1,
    condicaoPagamentoParcelas: 1,
    pedidoPagamentoPix: { valor: 119.9, txid: 'pix-txid' },
    arrayPedidoRastreio: [
      {
        pedidoItem: [
          {
            produtoDerivacaoCodigo: 'SKU-001',
            descricao: 'Produto Teste',
            quantidade: 1,
            valorUnitario: 99.9,
            valorItem: 99.9,
          },
        ],
      },
    ],
  };
}

function makeSyncService(
  blockers: string[] = [],
  blingOrdersOverride?: BlingOrdersClient,
  orderOverrides: Record<string, unknown> = {},
  providerOverrides: { contactFound?: boolean; productFound?: boolean } = {},
  routingOverrides: Record<string, unknown> = {},
) {
  const orderMappings = {
    getByMagazordOrderId: jest.fn().mockResolvedValue(makeOrder(orderOverrides)),
    findByMagazordOrderId: jest.fn().mockResolvedValue(makeOrder(orderOverrides)),
    markSkipped: jest.fn().mockResolvedValue(makeOrder({ blingOrderId: 'bling-order-1' })),
    markError: jest.fn().mockResolvedValue(makeOrder({ syncStatus: 'ERROR' })),
    markSyncedWithBlingResult: jest
      .fn()
      .mockResolvedValue(makeOrder({ blingOrderId: 'bling-order-1' })),
  };
  const itemMappings = { listByOrder: jest.fn().mockResolvedValue([makeItem()]) };
  const readiness = {
    getOrderReadiness: jest.fn().mockResolvedValue({
      readyForBlingOrderSync: blockers.length === 0,
      warnings: [],
      blockers,
      hasBlingOrderId: false,
    }),
  };
  const blingOrdersMock = {
    upsertOrder: jest.fn().mockResolvedValue({
      action: 'CREATED',
      blingOrderId: 'bling-order-1',
      response: { id: 'bling-order-1', rawPayload: {} },
    }),
  };
  const blingOrders = blingOrdersOverride ?? (blingOrdersMock as unknown as BlingOrdersClient);
  const blingContacts = {
    findContactByDocument: jest.fn().mockResolvedValue({
      found: providerOverrides.contactFound !== false,
      count: providerOverrides.contactFound === false ? 0 : 1,
      contacts:
        providerOverrides.contactFound === false
          ? []
          : [{ id: 'bling-contact-1', numeroDocumento: '12345678901', rawPayload: {} }],
      exactContact:
        providerOverrides.contactFound === false
          ? undefined
          : { id: 'bling-contact-1', numeroDocumento: '12345678901', rawPayload: {} },
      request: { providerName: 'BLING', status: 200 },
    }),
  };
  const productMappings = {
    findById: jest
      .fn()
      .mockResolvedValue(
        providerOverrides.productFound === false
          ? { id: 'product-mapping-1', blingProductId: null }
          : { id: 'product-mapping-1', blingProductId: 'bling-product-1' },
      ),
  };
  const variationMappings = {
    findById: jest.fn().mockResolvedValue(null),
  };
  const idempotency = {
    buildKey: jest.fn().mockReturnValue('idem-key'),
    acquireLock: jest.fn().mockResolvedValue({}),
    markCompleted: jest.fn().mockResolvedValue({}),
    markFailed: jest.fn().mockResolvedValue({}),
  };
  const syncLogs = {
    logInfo: jest.fn().mockResolvedValue({}),
    logSuccess: jest.fn().mockResolvedValue({}),
    logError: jest.fn().mockResolvedValue({}),
  };
  const routing = {
    resolve: jest.fn().mockResolvedValue({
      routingRequired: false,
      status: 'NOT_FOUND',
      sourceMagazordAccountId: 'account-1',
      magazordOrderId: 'mag-order-1',
      matchedRules: [],
      blockers: ['ORDER_ROUTING_NOT_RESOLVED'],
      warnings: ['ORDER_ROUTING_RULES_NOT_CONFIGURED'],
      confidence: 0,
      ...routingOverrides,
    }),
    buildExecutionBlockers: jest.fn().mockReturnValue([]),
  };
  const orderDepositSplit = {
    previewFromRaw: jest.fn().mockResolvedValue({
      orderSplitPreview: {
        splitRequired: false,
        groups: [],
        globalBlockers: [],
        globalWarnings: [],
        writesPerformed: false,
      },
    }),
  };

  return {
    service: new OrderBlingSyncService(
      { blingOrderExternalReferencePrefix: 'MAGAZORD' } as AppConfigService,
      orderMappings as never,
      itemMappings as never,
      readiness as never,
      blingOrders,
      blingContacts as never,
      productMappings as never,
      variationMappings as never,
      routing as never,
      orderDepositSplit as never,
      idempotency as never,
      syncLogs as never,
    ),
    mocks: {
      orderMappings,
      itemMappings,
      readiness,
      blingOrders: blingOrdersMock,
      blingContacts,
      productMappings,
      variationMappings,
      routing,
      orderDepositSplit,
      idempotency,
      syncLogs,
    },
  };
}

function makeBlingOrdersClient(transport: ExternalHttpTransport) {
  return new BlingOrdersClient(
    {
      blingOrderByExternalReferencePath: '/pedidos/vendas?numeroLoja={externalReference}',
      blingOrderByIdPath: '/pedidos/vendas/{id}',
      blingOrdersPath: '/pedidos/vendas',
    } as AppConfigService,
    { getValidAccessToken: jest.fn().mockResolvedValue('internal-token') } as never,
    {
      createApiClient: () =>
        new ExternalHttpClient(
          {
            providerName: 'BLING',
            baseUrl: 'https://api.bling.test',
            timeoutMs: 1000,
            retryEnabled: false,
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
    } as never,
  );
}

function makeBlingContactsClient(transport: ExternalHttpTransport) {
  return new BlingContactsClient(
    {
      blingContactsByDocumentPath: '/contatos?pesquisa={document}',
    } as AppConfigService,
    { getValidAccessToken: jest.fn().mockResolvedValue('internal-token') } as never,
    {
      createApiClient: () =>
        new ExternalHttpClient(
          {
            providerName: 'BLING',
            baseUrl: 'https://api.bling.test',
            timeoutMs: 1000,
            retryEnabled: false,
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
    } as never,
  );
}
