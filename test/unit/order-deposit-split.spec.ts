import { OrderDepositSplitService } from '../../src/domain/orders/order-deposit-split.service';

describe('OrderDepositSplitService', () => {
  it('creates one CAME KIDS group for a single-deposit 251 order', async () => {
    const service = makeService();

    const result = await split(service, orderWithDeposits([{ deposit: 251 }, { deposit: 251 }]));

    expect(result.orderSplitPreview).toMatchObject({
      itemCount: 2,
      distinctDeposits: ['251'],
      splitRequired: false,
      writesPerformed: false,
      groups: [
        expect.objectContaining({
          depositId: '251',
          merchantName: 'CAME KIDS',
          targetBlingAccountSlug: 'loja-real-oauth',
          routingStatus: 'RESOLVED',
          itemCount: 2,
          skus: ['SKU-1', 'SKU-2'],
          numeroLojaSuggested: 'MAGAZORD-order-1-DEP251',
          blockers: ['MULTI_DEPOSIT_SUBORDER_EXECUTION_NOT_IMPLEMENTED'],
          idempotencyPreview: expect.objectContaining({
            idempotencyKey: 'ORDER_SUB:source-account:order-1:251:came-account',
            sourceMagazordAccountId: 'source-account',
            sourceMagazordOrderId: 'order-1',
            depositId: '251',
            targetBlingAccountId: 'came-account',
            numeroLojaSuggested: 'MAGAZORD-order-1-DEP251',
            idempotencyStatus: 'BLOCKED',
            idempotencyBlockers: expect.arrayContaining([
              'MULTI_DEPOSIT_SUBORDER_EXECUTION_NOT_IMPLEMENTED',
            ]),
            wouldCreateNewSuborderMapping: false,
          }),
        }),
      ],
      modelReadiness: expect.objectContaining({
        orderSubMappingSupported: true,
        migrationRequired: false,
        executionAllowed: false,
      }),
    });
  });

  it('validates the TEST-CAME-251 fixture as a read-only CAME suborder preview', async () => {
    const service = makeService();

    const result = await split(service, came251Fixture(), 'TEST-CAME-251');

    expect(result.orderSplitPreview).toMatchObject({
      itemCount: 2,
      distinctDeposits: ['251'],
      splitRequired: false,
      writesPerformed: false,
      groups: [
        expect.objectContaining({
          depositId: '251',
          depositName: 'CAME KIDS',
          merchantName: 'CAME KIDS',
          targetBlingAccountSlug: 'loja-real-oauth',
          routingStatus: 'RESOLVED',
          itemCount: 2,
          skus: ['CAME-SKU-001', 'CAME-SKU-002'],
          totalProdutos: 110,
          freteEstimado: 12,
          totalVendaEstimado: 122,
          numeroLojaSuggested: 'MAGAZORD-TEST-CAME-251-DEP251',
          blockers: ['MULTI_DEPOSIT_SUBORDER_EXECUTION_NOT_IMPLEMENTED'],
        }),
      ],
    });
  });

  it('splits 251 and 250 without mixing items', async () => {
    const service = makeService();

    const result = await split(
      service,
      orderWithDeposits([
        { deposit: 251, value: 70 },
        { deposit: 250, value: 55 },
      ]),
    );

    expect(result.orderSplitPreview.splitRequired).toBe(true);
    expect(result.orderSplitPreview.globalBlockers).toContain('MULTI_DEPOSIT_ORDER_SPLIT_REQUIRED');
    expect(result.orderSplitPreview.modelReadiness.executionAllowed).toBe(false);
    expect(result.orderSplitPreview.groups).toEqual([
      expect.objectContaining({
        depositId: '251',
        skus: ['SKU-1'],
        totalProdutos: 70,
        targetBlingAccountSlug: 'loja-real-oauth',
      }),
      expect.objectContaining({
        depositId: '250',
        skus: ['SKU-2'],
        totalProdutos: 55,
        targetBlingAccountSlug: 'bling-determine',
      }),
    ]);
  });

  it('keeps CAME and DETERMINE fixture items in separate groups', async () => {
    const service = makeService();

    const result = await split(service, cameDetermineMixedFixture(), 'TEST-CAME-DETERMINE-MIXED');

    expect(result.orderSplitPreview).toMatchObject({
      distinctDeposits: ['251', '250'],
      splitRequired: true,
      globalBlockers: expect.arrayContaining(['MULTI_DEPOSIT_ORDER_SPLIT_REQUIRED']),
    });
    expect(result.orderSplitPreview.groups).toEqual([
      expect.objectContaining({
        depositId: '251',
        targetBlingAccountSlug: 'loja-real-oauth',
        skus: ['CAME-SKU-001'],
        items: [expect.objectContaining({ sku: 'CAME-SKU-001', deposito: '251' })],
      }),
      expect.objectContaining({
        depositId: '250',
        targetBlingAccountSlug: 'bling-determine',
        skus: ['DET-SKU-001'],
        items: [expect.objectContaining({ sku: 'DET-SKU-001', deposito: '250' })],
      }),
    ]);
  });

  it('splits 251, 250 and 249 into three target groups', async () => {
    const service = makeService();

    const result = await split(
      service,
      orderWithDeposits([{ deposit: 251 }, { deposit: 250 }, { deposit: 249 }]),
    );

    expect(result.orderSplitPreview.groups).toHaveLength(3);
    expect(result.orderSplitPreview.groups.map((group) => group.depositId)).toEqual([
      '251',
      '250',
      '249',
    ]);
  });

  it('blocks an unknown deposit 186', async () => {
    const service = makeService();

    const result = await split(service, orderWithDeposits([{ deposit: 186, name: 'Pavani' }]));

    expect(result.orderSplitPreview.groups[0]).toMatchObject({
      depositId: '186',
      depositName: 'Pavani',
      routingStatus: 'NOT_FOUND',
      blockers: expect.arrayContaining(['ORDER_ROUTING_NOT_CONFIGURED_FOR_DEPOSIT']),
      idempotencyPreview: expect.objectContaining({
        idempotencyStatus: 'BLOCKED',
        idempotencyBlockers: expect.arrayContaining([
          'ORDER_ROUTING_NOT_CONFIGURED_FOR_DEPOSIT',
          'MULTI_DEPOSIT_SUBORDER_EXECUTION_NOT_IMPLEMENTED',
        ]),
      }),
      warnings: expect.arrayContaining(['DEPOSIT_NOT_IN_OFFICIAL_INITIAL_ROUTES']),
    });
  });

  it('blocks an item without deposit', async () => {
    const service = makeService();

    const result = await split(service, orderWithDeposits([{ deposit: undefined }]));

    expect(result.orderSplitPreview.groups[0]).toMatchObject({
      depositId: null,
      routingStatus: 'NOT_FOUND',
      blockers: expect.arrayContaining(['ITEM_DEPOSIT_MISSING']),
      idempotencyPreview: expect.objectContaining({
        idempotencyStatus: 'BLOCKED',
        idempotencyBlockers: expect.arrayContaining(['ITEM_DEPOSIT_MISSING']),
      }),
    });
  });

  it('sums freight by item when item freight is present', async () => {
    const service = makeService();

    const result = await split(
      service,
      orderWithDeposits([
        { deposit: 251, value: 100, freight: 7 },
        { deposit: 251, value: 50, freight: 3 },
      ]),
    );

    expect(result.orderSplitPreview.groups[0]).toMatchObject({
      freteEstimado: 10,
      freightAllocationMethod: 'ITEM_FREIGHT_SUM',
      totalVendaEstimado: 160,
    });
  });

  it('allocates freight proportionally when item freight is missing', async () => {
    const service = makeService();

    const result = await split(
      service,
      orderWithDeposits(
        [
          { deposit: 251, value: 75 },
          { deposit: 250, value: 25 },
        ],
        { freight: 20 },
      ),
    );

    expect(result.orderSplitPreview.groups).toEqual([
      expect.objectContaining({ depositId: '251', freteEstimado: 15, totalVendaEstimado: 90 }),
      expect.objectContaining({ depositId: '250', freteEstimado: 5, totalVendaEstimado: 30 }),
    ]);
  });
});

function makeService() {
  const routing = {
    resolve: jest.fn(({ rawPayload }) => {
      const deposit = rawPayload.data.arrayPedidoRastreio[0].pedidoItem[0]?.deposito;
      const routes: Record<string, { id: string; slug: string }> = {
        '251': { id: 'came-account', slug: 'loja-real-oauth' },
        '250': { id: 'determine-account', slug: 'bling-determine' },
        '249': { id: 'mimar-account', slug: 'bling-mimar-e-amar' },
      };
      const route = routes[String(deposit)];
      return Promise.resolve(
        route
          ? {
              routingRequired: true,
              status: 'RESOLVED',
              sourceMagazordAccountId: 'source-account',
              magazordOrderId: 'order-1',
              targetBlingAccountId: route.id,
              targetBlingAccountSlug: route.slug,
              matchedRules: [],
              blockers: [],
              warnings: [],
              confidence: 1,
            }
          : {
              routingRequired: true,
              status: 'NOT_FOUND',
              sourceMagazordAccountId: 'source-account',
              magazordOrderId: 'order-1',
              matchedRules: [],
              blockers: ['ORDER_ROUTING_NOT_CONFIGURED_FOR_DEPOSIT'],
              warnings: [],
              confidence: 0,
            },
      );
    }),
  };
  const subMappings = {
    buildSuborderIdentity: jest.fn((input: SuborderIdentityInput) => ({
      ...input,
      targetBlingAccountSlug: input.targetBlingAccountSlug ?? 'TARGET_NOT_RESOLVED',
      numeroLoja: `MAGAZORD-${input.sourceMagazordOrderId}-DEP${input.depositId}`,
      idempotencyKey: [
        'ORDER_SUB',
        input.sourceMagazordAccountId,
        input.sourceMagazordOrderId,
        input.depositId,
        input.targetBlingAccountId ?? input.targetBlingAccountSlug ?? 'TARGET_NOT_RESOLVED',
      ].join(':'),
    })),
    findByIdentity: jest.fn().mockResolvedValue(null),
    previewFromSplitGroup: jest.fn((input, existing) => ({
      existingOrderSubMapping: Boolean(existing),
      idempotencyStatus: existing ? 'LOCAL_SUBORDER_MAPPING_EXISTS' : 'NEW',
    })),
  };
  return new OrderDepositSplitService({} as never, routing as never, subMappings as never);
}

interface SuborderIdentityInput {
  sourceMagazordAccountId: string;
  sourceMagazordOrderId: string;
  depositId: string;
  targetBlingAccountId?: string;
  targetBlingAccountSlug?: string;
}

async function split(service: OrderDepositSplitService, rawPayload: unknown, orderId = 'order-1') {
  return (await service.previewFromRaw({
    sourceMagazordAccountId: 'source-account',
    magazordOrderId: orderId,
    rawPayload,
  })) as {
    orderSplitPreview: {
      itemCount: number;
      distinctDeposits: string[];
      splitRequired: boolean;
      groups: (Record<string, unknown> & { depositId: string | null; skus: string[] })[];
      globalBlockers: string[];
      modelReadiness: { executionAllowed: boolean };
      writesPerformed: boolean;
    };
  };
}

function came251Fixture() {
  return {
    data: {
      codigo: 'TEST-CAME-251',
      valorFrete: 12,
      valorProdutos: 110,
      valorTotal: 122,
      cliente: {
        nome: 'Cliente Fixture',
        documento: '12345678901',
      },
      enderecoEntrega: {
        endereco: 'Rua Fixture',
        numero: '100',
        cidade: 'Sao Paulo',
        uf: 'SP',
        cep: '01001000',
      },
      formaPagamentoNome: 'Pix',
      condicaoPagamentoParcelas: 1,
      arrayPedidoRastreio: [
        {
          pedidoItem: [
            {
              deposito: 251,
              depositoNome: 'CAME KIDS',
              produtoDerivacaoCodigo: 'CAME-SKU-001',
              descricao: 'Produto CAME 001',
              quantidade: 1,
              valorUnitario: 50,
              valorItem: 50,
            },
            {
              deposito: 251,
              depositoNome: 'CAME KIDS',
              produtoDerivacaoCodigo: 'CAME-SKU-002',
              descricao: 'Produto CAME 002',
              quantidade: 2,
              valorUnitario: 30,
              valorItem: 60,
            },
          ],
        },
      ],
    },
  };
}

function cameDetermineMixedFixture() {
  return {
    data: {
      codigo: 'TEST-CAME-DETERMINE-MIXED',
      valorFrete: 10,
      valorProdutos: 80,
      valorTotal: 90,
      cliente: {
        nome: 'Cliente Fixture',
        documento: '12345678901',
      },
      enderecoEntrega: {
        endereco: 'Rua Fixture',
        numero: '100',
        cidade: 'Sao Paulo',
        uf: 'SP',
        cep: '01001000',
      },
      formaPagamentoNome: 'Pix',
      condicaoPagamentoParcelas: 1,
      arrayPedidoRastreio: [
        {
          pedidoItem: [
            {
              deposito: 251,
              depositoNome: 'CAME KIDS',
              produtoDerivacaoCodigo: 'CAME-SKU-001',
              descricao: 'Produto CAME 001',
              quantidade: 1,
              valorUnitario: 50,
              valorItem: 50,
            },
            {
              deposito: 250,
              depositoNome: 'DETERMINE',
              produtoDerivacaoCodigo: 'DET-SKU-001',
              descricao: 'Produto DET 001',
              quantidade: 1,
              valorUnitario: 30,
              valorItem: 30,
            },
          ],
        },
      ],
    },
  };
}

function orderWithDeposits(
  items: { deposit?: number; name?: string; value?: number; freight?: number }[],
  options: { freight?: number } = {},
) {
  return {
    data: {
      valorFrete: options.freight,
      arrayPedidoRastreio: [
        {
          pedidoItem: items.map((item, index) => ({
            deposito: item.deposit,
            depositoNome: item.name ?? String(item.deposit),
            produtoDerivacaoCodigo: `SKU-${String(index + 1)}`,
            descricao: `Produto ${String(index + 1)}`,
            quantidade: 1,
            valorUnitario: item.value ?? 50,
            valorItem: item.value ?? 50,
            valorTransportadora: item.freight,
          })),
        },
      ],
    },
  };
}
