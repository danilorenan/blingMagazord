import { OrderSubMapping, Prisma } from '@prisma/client';
import { OrderSuborderReadinessService } from '../../src/domain/orders/order-suborder-readiness.service';

describe('OrderSuborderReadinessService', () => {
  it('returns a clear blocker when the OrderSubMapping does not exist', async () => {
    const service = makeService({ subMapping: null });

    await expect(
      service.getSuborderReadiness('source-account', 'order-1', 'missing'),
    ).rejects.toMatchObject({
      response: { code: 'ORDER_SUBMAPPING_NOT_FOUND' },
    });
  });

  it('blocks a BLOCKED submapping and keeps real execution disabled', async () => {
    const service = makeService({ subMapping: orderSubMapping({ status: 'BLOCKED' }) });

    const readiness = (await service.getSuborderReadiness(
      'source-account',
      'order-1',
      'sub-1',
    )) as ReadinessResult;

    expect(readiness.readyForRealExecution).toBe(false);
    expect(readiness.executionAllowed).toBe(false);
    expect(readiness.blockers).toContain('ORDER_SUBMAPPING_STATUS_BLOCKED');
    expect(readiness.blockers).toContain('SUBORDER_REAL_EXECUTION_NOT_IMPLEMENTED');
    expect(readiness.writesPerformed).toBe(false);
  });

  it('blocks when the target Bling account is missing or has no OAuth tokens', async () => {
    const service = makeService({ targetAccount: null });

    const readiness = (await service.getSuborderReadiness(
      'source-account',
      'order-1',
      'sub-1',
    )) as ReadinessResult;

    expect(readiness.blockers).toContain('TARGET_BLING_ACCOUNT_NOT_CONFIGURED');
    expect(readiness.blockers).toContain('TARGET_BLING_OAUTH_NOT_READY');
  });

  it('validates item filtering and SKU mappings for the target account', async () => {
    const service = makeService();

    const readiness = (await service.getSuborderReadiness(
      'source-account',
      'order-1',
      'sub-1',
    )) as ReadinessResult;

    expect(readiness.itemFiltering).toMatchObject({
      depositId: '251',
      originalItemCount: 2,
      filteredItemCount: 1,
      excludedItemCount: 1,
      excludedDeposits: ['250'],
      allItemsMatchDeposit: true,
    });
    expect(readiness.skuMappings).toEqual([
      expect.objectContaining({
        sku: 'SKU-251',
        hasBlingProductId: true,
        blingProductId: 'bling-product-SKU-251',
      }),
    ]);
  });

  it('builds payload debug with only the suborder deposit items', async () => {
    const service = makeService();

    const debug = (await service.debugSuborderBlingPayload(
      'source-account',
      'order-1',
      'sub-1',
    )) as PayloadDebugResult;

    expect(debug.payloadPreview.numeroLoja).toBe('MAGAZORD-order-1-DEP251');
    expect(debug.payloadPreview.itens).toHaveLength(1);
    expect(debug.payloadPreview.itens[0]).toMatchObject({
      codigo: 'SKU-251',
      produto: { id: 'bling-product-SKU-251' },
    });
    expect(debug.payloadPreview.itens.map((item) => item.codigo)).not.toContain('SKU-250');
    expect(debug.totals).toMatchObject({
      totalProdutos: 20,
      frete: 4,
      totalVenda: 24,
      paymentSplitPolicy: 'REVIEW_REQUIRED',
    });
    expect(debug.validForRealExecution).toBe(false);
    expect(debug.blockers).toContain('PAYMENT_SPLIT_POLICY_REQUIRES_REVIEW');
    expect(debug.blockers).toContain('SUBORDER_REAL_EXECUTION_NOT_IMPLEMENTED');
    expect(debug.writesPerformed).toBe(false);
  });

  it('validates the CAME 251 fixture target while keeping real execution blocked', async () => {
    const service = makeService({
      subMapping: orderSubMapping({
        magazordOrderId: 'TEST-CAME-251',
        numeroLoja: 'MAGAZORD-TEST-CAME-251-DEP251',
        itemSkus: ['CAME-SKU-001', 'CAME-SKU-002'],
        itemCount: 2,
        totalProdutos: new Prisma.Decimal(110),
        totalFrete: new Prisma.Decimal(12),
        totalVenda: new Prisma.Decimal(122),
      }),
      rawOrder: came251RawOrder(),
      splitPreview: came251SplitPreview(),
    });

    const readiness = (await service.getSuborderReadiness(
      'source-account',
      'TEST-CAME-251',
      'sub-1',
    )) as ReadinessResult;

    expect(readiness.itemFiltering).toMatchObject({
      depositId: '251',
      originalItemCount: 2,
      filteredItemCount: 2,
      excludedItemCount: 0,
      excludedDeposits: [],
      allItemsMatchDeposit: true,
    });
    expect(readiness.skuMappings).toEqual([
      expect.objectContaining({ sku: 'CAME-SKU-001', hasBlingProductId: true }),
      expect.objectContaining({ sku: 'CAME-SKU-002', hasBlingProductId: true }),
    ]);
    expect(readiness.readyForPayloadPreview).toBe(true);
    expect(readiness.readyForRealExecution).toBe(false);
    expect(readiness.executionAllowed).toBe(false);
    expect(readiness.blockers).toContain('SUBORDER_REAL_EXECUTION_NOT_IMPLEMENTED');
  });

  it('builds the CAME mixed-order payload with only deposit 251 items and excludes 250', async () => {
    const service = makeService({
      subMapping: orderSubMapping({
        magazordOrderId: 'TEST-CAME-DETERMINE-MIXED',
        numeroLoja: 'MAGAZORD-TEST-CAME-DETERMINE-MIXED-DEP251',
        itemSkus: ['CAME-SKU-001'],
        totalProdutos: new Prisma.Decimal(50),
        totalFrete: new Prisma.Decimal(6.25),
        totalVenda: new Prisma.Decimal(56.25),
      }),
      rawOrder: cameDetermineMixedRawOrder(),
      splitPreview: cameDetermineMixedSplitPreview(),
    });

    const debug = (await service.debugSuborderBlingPayload(
      'source-account',
      'TEST-CAME-DETERMINE-MIXED',
      'sub-1',
    )) as PayloadDebugResult;

    expect(debug.itemFiltering).toMatchObject({
      depositId: '251',
      originalItemCount: 2,
      filteredItemCount: 1,
      excludedItemCount: 1,
      excludedDeposits: ['250'],
      allItemsMatchDeposit: true,
    });
    expect(debug.payloadPreview.numeroLoja).toBe('MAGAZORD-TEST-CAME-DETERMINE-MIXED-DEP251');
    expect(debug.payloadPreview.itens).toEqual([
      expect.objectContaining({ codigo: 'CAME-SKU-001' }),
    ]);
    expect(debug.payloadPreview.itens.map((item) => item.codigo)).not.toContain('DET-SKU-001');
    expect(debug.totals).toMatchObject({ totalProdutos: 50, frete: 6.25, totalVenda: 56.25 });
    expect(debug.validForRealExecution).toBe(false);
    expect(debug.writesPerformed).toBe(false);
  });

  it('returns batch readiness summary without writing', async () => {
    const service = makeService();

    const batch = (await service.getBatchReadiness('source-account', 'order-1')) as {
      summary: Record<string, unknown>;
      writesPerformed: boolean;
    };

    expect(batch.summary).toMatchObject({
      total: 1,
      readyForPayloadPreviewCount: 1,
      executionAllowed: false,
    });
    expect(batch.writesPerformed).toBe(false);
  });

  it('previews future suborder execution as blocked with exact anti-duplication plan', async () => {
    const service = makeService({
      subMapping: orderSubMapping({
        magazordOrderId: 'TEST-CAME-251',
        numeroLoja: 'MAGAZORD-TEST-CAME-251-DEP251',
        itemSkus: ['CAME-SKU-001', 'CAME-SKU-002'],
        itemCount: 2,
        totalProdutos: new Prisma.Decimal(110),
        totalFrete: new Prisma.Decimal(12),
        totalVenda: new Prisma.Decimal(122),
      }),
      rawOrder: came251RawOrder(),
      splitPreview: came251SplitPreview(),
    });

    const preview = (await service.getExecutionPreview(
      'source-account',
      'TEST-CAME-251',
      'sub-1',
    )) as ExecutionPreviewResult;

    expect(preview).toMatchObject({
      executionAllowed: false,
      providerWritesPlanned: false,
      writesPerformed: false,
      numeroLoja: 'MAGAZORD-TEST-CAME-251-DEP251',
      blockers: expect.arrayContaining([
        'SUBORDER_REAL_EXECUTION_NOT_ENABLED',
        'SUBORDER_EXECUTION_IMPLEMENTATION_PENDING',
      ]),
      requiredConfirmations: {
        confirmationPhrase: 'I_UNDERSTAND_THIS_CREATES_ONE_REAL_BLING_SUBORDER',
        suborderConfirmationPhrase: 'I_UNDERSTAND_ONLY_ITEMS_FROM_THIS_DEPOSIT_WILL_BE_SENT',
        warningAcceptancePhrase: 'I_ACCEPT_SUBORDER_WARNINGS_FOR_ONE_ORDER',
      },
      antiDuplicationPlan: {
        exactNumeroLoja: 'MAGAZORD-TEST-CAME-251-DEP251',
        providerLookupPerformed: false,
      },
    });
  });

  it('returns blocked result for the future execute-one-suborder-real path', async () => {
    const service = makeService();

    const result = (await service.blockedExecuteOneSuborderReal(
      'source-account',
      'order-1',
      'sub-1',
    )) as Record<string, unknown>;

    expect(result).toMatchObject({
      success: false,
      code: 'SUBORDER_REAL_EXECUTION_NOT_ENABLED',
      executionAllowed: false,
      providerWritesPerformed: false,
      writesPerformed: false,
    });
  });
});

function makeService(
  overrides: {
    subMapping?: OrderSubMapping | null;
    targetAccount?: unknown;
    rawOrder?: unknown;
    splitPreview?: unknown;
  } = {},
) {
  const subMapping = overrides.subMapping === undefined ? orderSubMapping() : overrides.subMapping;
  const targetAccount =
    overrides.targetAccount === undefined
      ? {
          id: 'target-account',
          slug: 'loja-real-oauth',
          active: true,
          blingAccessTokenEncrypted: 'encrypted',
          blingRefreshTokenEncrypted: 'encrypted',
        }
      : overrides.targetAccount;
  const database = {
    integrationAccount: {
      findUnique: jest.fn().mockResolvedValue(targetAccount),
    },
  };
  const orderMappings = {
    getByMagazordOrderId: jest.fn().mockResolvedValue({
      id: 'order-mapping-1',
      magazordOrderId: subMapping?.magazordOrderId ?? 'order-1',
      rawMagazordOrder: overrides.rawOrder ?? rawOrder(),
    }),
  };
  const split = {
    preview: jest.fn().mockResolvedValue(overrides.splitPreview ?? splitPreview()),
  };
  const subMappings = {
    findById: jest.fn().mockResolvedValue(subMapping),
    listBySourceOrder: jest.fn().mockResolvedValue(subMapping ? [subMapping] : []),
    toReadDto: jest.fn((mapping: unknown) => mapping),
    buildIdempotencyKey: jest.fn(
      (input: {
        sourceMagazordAccountId: string;
        sourceMagazordOrderId: string;
        depositId: string;
        targetBlingAccountSlug?: string;
      }) =>
        [
          'ORDER_SUB',
          input.sourceMagazordAccountId,
          input.sourceMagazordOrderId,
          input.depositId,
          input.targetBlingAccountSlug ?? 'UNRESOLVED',
        ].join(':'),
    ),
  };
  const productMappings = {
    findBySku: jest.fn(async (_accountId: string, sku: string) =>
      ['SKU-251', 'CAME-SKU-001', 'CAME-SKU-002'].includes(sku)
        ? { blingProductId: `bling-product-${sku}` }
        : null,
    ),
  };
  const variationMappings = {
    findByVariationSku: jest.fn().mockResolvedValue(null),
  };

  return new OrderSuborderReadinessService(
    database as never,
    orderMappings as never,
    split as never,
    subMappings as never,
    productMappings as never,
    variationMappings as never,
  );
}

function orderSubMapping(overrides: Partial<OrderSubMapping> = {}): OrderSubMapping {
  return {
    id: 'sub-1',
    sourceMagazordAccountId: 'source-account',
    targetBlingAccountId: 'target-account',
    targetBlingAccountSlug: 'loja-real-oauth',
    magazordOrderId: 'order-1',
    magazordOrderNumber: '100',
    depositId: '251',
    depositName: 'CAME KIDS',
    numeroLoja: 'MAGAZORD-order-1-DEP251',
    blingOrderId: null,
    blingOrderNumber: null,
    status: 'READY',
    totalProdutos: new Prisma.Decimal(20),
    totalFrete: new Prisma.Decimal(4),
    totalVenda: new Prisma.Decimal(24),
    itemSkus: ['SKU-251'],
    itemCount: 1,
    rawSplitPreview: null,
    lastSyncedAt: null,
    createdAt: new Date('2026-05-26T00:00:00.000Z'),
    updatedAt: new Date('2026-05-26T00:00:00.000Z'),
    ...overrides,
  };
}

function splitPreview() {
  return {
    orderSplitPreview: {
      groups: [
        {
          depositId: '251',
          items: [
            {
              sku: 'SKU-251',
              descricao: 'Produto CAME',
              quantidade: 2,
              valorUnitario: 10,
              valorItem: 20,
              deposito: '251',
            },
          ],
          totalProdutos: 20,
          freteEstimado: 4,
          totalVendaEstimado: 24,
          freightAllocationMethod: 'PROPORTIONAL_BY_PRODUCTS',
        },
        {
          depositId: '250',
          items: [
            {
              sku: 'SKU-250',
              descricao: 'Produto Determine',
              quantidade: 1,
              valorUnitario: 7,
              valorItem: 7,
              deposito: '250',
            },
          ],
          totalProdutos: 7,
          freteEstimado: 1,
          totalVendaEstimado: 8,
        },
      ],
    },
  };
}

function rawOrder() {
  return {
    data: {
      id: 1,
      codigo: 'order-1',
      numero: '100',
      data: '2026-05-26',
      cliente: {
        nome: 'Cliente Teste',
        documento: '12345678901',
        email: 'cliente@example.com',
      },
      enderecoEntrega: {
        endereco: 'Rua Teste',
        numero: '123',
        bairro: 'Centro',
        cidade: 'Sao Paulo',
        uf: 'SP',
        cep: '01001000',
        pais: 'BR',
      },
      valorFrete: 5,
      valorProdutos: 27,
      valorTotal: 32,
      formaPagamentoNome: 'Pix',
      condicaoPagamentoParcelas: 1,
      arrayPedidoRastreio: [
        {
          pedidoItem: [
            {
              produtoDerivacaoCodigo: 'SKU-251',
              produtoNome: 'Produto CAME',
              quantidade: 2,
              valorUnitario: 10,
              valorItem: 20,
              deposito: '251',
            },
            {
              produtoDerivacaoCodigo: 'SKU-250',
              produtoNome: 'Produto Determine',
              quantidade: 1,
              valorUnitario: 7,
              valorItem: 7,
              deposito: '250',
            },
          ],
        },
      ],
    },
  };
}

interface ReadinessResult {
  readyForPayloadPreview: boolean;
  readyForRealExecution: boolean;
  executionAllowed: boolean;
  blockers: string[];
  writesPerformed: boolean;
  itemFiltering: Record<string, unknown>;
  skuMappings: Record<string, unknown>[];
}

interface PayloadDebugResult {
  payloadPreview: {
    numeroLoja: string;
    itens: { codigo: string; produto?: { id: string } }[];
  };
  totals: Record<string, unknown>;
  itemFiltering: Record<string, unknown>;
  blockers: string[];
  validForRealExecution: boolean;
  writesPerformed: boolean;
}

interface ExecutionPreviewResult {
  numeroLoja: string;
  blockers: string[];
  executionAllowed: boolean;
  providerWritesPlanned: boolean;
  writesPerformed: boolean;
  requiredConfirmations: Record<string, unknown>;
  antiDuplicationPlan: Record<string, unknown>;
}

function came251SplitPreview() {
  return {
    orderSplitPreview: {
      groups: [
        {
          depositId: '251',
          items: [
            {
              sku: 'CAME-SKU-001',
              descricao: 'Produto CAME 001',
              quantidade: 1,
              valorUnitario: 50,
              valorItem: 50,
              deposito: '251',
            },
            {
              sku: 'CAME-SKU-002',
              descricao: 'Produto CAME 002',
              quantidade: 2,
              valorUnitario: 30,
              valorItem: 60,
              deposito: '251',
            },
          ],
          totalProdutos: 110,
          freteEstimado: 12,
          totalVendaEstimado: 122,
          freightAllocationMethod: 'PROPORTIONAL_BY_PRODUCTS',
        },
      ],
    },
  };
}

function cameDetermineMixedSplitPreview() {
  return {
    orderSplitPreview: {
      groups: [
        {
          depositId: '251',
          items: [
            {
              sku: 'CAME-SKU-001',
              descricao: 'Produto CAME 001',
              quantidade: 1,
              valorUnitario: 50,
              valorItem: 50,
              deposito: '251',
            },
          ],
          totalProdutos: 50,
          freteEstimado: 6.25,
          totalVendaEstimado: 56.25,
          freightAllocationMethod: 'PROPORTIONAL_BY_PRODUCTS',
        },
        {
          depositId: '250',
          items: [
            {
              sku: 'DET-SKU-001',
              descricao: 'Produto DET 001',
              quantidade: 1,
              valorUnitario: 30,
              valorItem: 30,
              deposito: '250',
            },
          ],
          totalProdutos: 30,
          freteEstimado: 3.75,
          totalVendaEstimado: 33.75,
        },
      ],
    },
  };
}

function came251RawOrder() {
  return buildRawOrder(
    'TEST-CAME-251',
    [
      {
        sku: 'CAME-SKU-001',
        name: 'Produto CAME 001',
        quantity: 1,
        unitPrice: 50,
        total: 50,
        deposit: '251',
      },
      {
        sku: 'CAME-SKU-002',
        name: 'Produto CAME 002',
        quantity: 2,
        unitPrice: 30,
        total: 60,
        deposit: '251',
      },
    ],
    12,
    122,
  );
}

function cameDetermineMixedRawOrder() {
  return buildRawOrder(
    'TEST-CAME-DETERMINE-MIXED',
    [
      {
        sku: 'CAME-SKU-001',
        name: 'Produto CAME 001',
        quantity: 1,
        unitPrice: 50,
        total: 50,
        deposit: '251',
      },
      {
        sku: 'DET-SKU-001',
        name: 'Produto DET 001',
        quantity: 1,
        unitPrice: 30,
        total: 30,
        deposit: '250',
      },
    ],
    10,
    90,
  );
}

function buildRawOrder(
  orderId: string,
  items: {
    sku: string;
    name: string;
    quantity: number;
    unitPrice: number;
    total: number;
    deposit: string;
  }[],
  freight: number,
  total: number,
) {
  return {
    data: {
      id: 1,
      codigo: orderId,
      numero: '100',
      data: '2026-05-26',
      cliente: {
        nome: 'Cliente Teste',
        documento: '12345678901',
        email: 'cliente@example.com',
      },
      enderecoEntrega: {
        endereco: 'Rua Teste',
        numero: '123',
        bairro: 'Centro',
        cidade: 'Sao Paulo',
        uf: 'SP',
        cep: '01001000',
        pais: 'BR',
      },
      valorFrete: freight,
      valorProdutos: items.reduce((sum, item) => sum + item.total, 0),
      valorTotal: total,
      formaPagamentoNome: 'Pix',
      condicaoPagamentoParcelas: 1,
      arrayPedidoRastreio: [
        {
          pedidoItem: items.map((item) => ({
            produtoDerivacaoCodigo: item.sku,
            produtoNome: item.name,
            quantidade: item.quantity,
            valorUnitario: item.unitPrice,
            valorItem: item.total,
            deposito: item.deposit,
            depositoNome: item.deposit === '251' ? 'CAME KIDS' : 'DETERMINE',
          })),
        },
      ],
    },
  };
}
