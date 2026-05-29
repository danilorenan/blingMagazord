import { AppConfigService } from '../../src/config/app-config.service';
import { OrderItemMappingService } from '../../src/domain/orders/order-item-mapping.service';
import { OrderMappingService } from '../../src/domain/orders/order-mapping.service';
import { OrderPreparationService } from '../../src/domain/orders/order-preparation.service';
import { OrderReadinessService } from '../../src/domain/orders/order-readiness.service';
import {
  calculateOrderSourceHash,
  compareOrderTotals,
  detectDocumentType,
  normalizeDocument,
  normalizeEmail,
  normalizeOrderExternalId,
  normalizeOrderMoney,
  normalizeOrderQuantity,
  normalizeOrderStatus,
  normalizePhone,
  normalizePostalCode,
  normalizeState,
} from '../../src/domain/orders/order-normalization';
import { OrderDataValidationError } from '../../src/domain/orders/order.errors';
import { MagazordOrdersClient } from '../../src/integrations/magazord/orders/magazord-orders.client';
import {
  MagazordOrderRawSchema,
  MagazordOrdersListResponseSchema,
} from '../../src/integrations/magazord/orders/magazord-orders.schemas';
import { MagazordOrderToCanonicalMapper } from '../../src/mappers/magazord/magazord-order-to-canonical.mapper';

describe('Magazord orders preparation', () => {
  it('normalizes order data defensively', () => {
    expect(normalizeOrderExternalId(123)).toBe('123');
    expect(() => normalizeOrderExternalId('')).toThrow(OrderDataValidationError);
    expect(normalizeOrderStatus('cancelado')).toBe('CANCELLED');
    expect(normalizeDocument('123.456.789-01')).toBe('12345678901');
    expect(detectDocumentType('12345678901')).toBe('CPF');
    expect(detectDocumentType('12345678000199')).toBe('CNPJ');
    expect(detectDocumentType('123')).toBe('UNKNOWN');
    expect(normalizeEmail('CLIENTE@EXAMPLE.COM')).toBe('cliente@example.com');
    expect(normalizeEmail('invalid')).toBeNull();
    expect(normalizePhone('(11) 99999-9999')).toBe('11999999999');
    expect(normalizePostalCode('01001-000')).toBe('01001000');
    expect(normalizeState('sp')).toBe('SP');
    expect(normalizeOrderMoney('R$ 99,90')).toBe(99.9);
    expect(normalizeOrderMoney('99.90')).toBe(99.9);
    expect(() => normalizeOrderMoney(-1)).toThrow(OrderDataValidationError);
    expect(normalizeOrderQuantity('10,5')).toBe(10.5);
    expect(() => normalizeOrderQuantity(0)).toThrow(OrderDataValidationError);
    expect(calculateOrderSourceHash({ a: 1, b: 2 })).toBe(calculateOrderSourceHash({ b: 2, a: 1 }));
    expect(
      compareOrderTotals({
        items: [{ total: 10 }],
        shippingAmount: 5,
        discountAmount: 0,
        totalAmount: 99,
      }),
    ).toHaveLength(1);
  });

  it('accepts flexible raw schemas', () => {
    expect(MagazordOrderRawSchema.parse(rawOrder()).extra).toBeUndefined();
    expect(MagazordOrderRawSchema.parse({ ...rawOrder(), id: 123 }).id).toBe(123);
    expect(MagazordOrdersListResponseSchema.parse({ pedidos: [rawOrder()] })).toBeTruthy();
  });

  it('maps Magazord raw order to canonical order with warnings', () => {
    const mapped = new MagazordOrderToCanonicalMapper().mapOrder('account-1', {
      ...rawOrder(),
      valorTotal: 120,
    });
    expect(mapped.order).toMatchObject({
      externalSource: 'MAGAZORD',
      externalId: 'mag-order-1',
      number: '1001',
      customer: { document: '12345678901', documentType: 'CPF' },
    });
    expect(mapped.order.items[0]).toMatchObject({ sku: 'SKU-001', quantity: 1 });
    expect(mapped.warnings).toContainEqual(expect.stringContaining('ORDER_TOTAL_DIVERGENCE'));
    expect(() =>
      new MagazordOrderToCanonicalMapper().mapOrder('account-1', { itens: [] }),
    ).toThrow();
    expect(() =>
      new MagazordOrderToCanonicalMapper().mapOrder('account-1', {
        ...rawOrder(),
        itens: [{ quantidade: 1 }],
      }),
    ).toThrow();
  });

  it('maps real Magazord v2 tracking items to canonical order items', () => {
    const mapped = new MagazordOrderToCanonicalMapper().mapOrder('account-1', {
      data: realMagazordV2OrderData(),
    });

    expect(mapped.order.externalId).toBe('0012605146661');
    expect(mapped.order.rawPayload).toMatchObject({ id: 2401028, codigo: '0012605146661' });
    expect(mapped.order.items).toHaveLength(1);
    expect(mapped.order.items[0]).toMatchObject({
      sku: '57078117-25-MARI',
      quantity: 1,
      unitPrice: 70,
      total: 70,
    });
  });

  it('falls back to internal id when Magazord v2 order code is missing', () => {
    const mapped = new MagazordOrderToCanonicalMapper().mapOrder('account-1', {
      data: {
        ...realMagazordV2OrderData(),
        codigo: undefined,
      },
    });

    expect(mapped.order.externalId).toBe('2401028');
  });

  it('upserts order mapping idempotently and safely', async () => {
    const db = dbMock();
    const service = new OrderMappingService(db as never);
    db.orderMapping.findUnique.mockResolvedValue(null);
    db.orderMapping.upsert.mockResolvedValue({ id: 'order-map-1' });
    await service.upsertFromCanonicalOrder('account-1', canonicalOrder());
    expect(db.orderMapping.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          accountId_magazordOrderId: { accountId: 'account-1', magazordOrderId: 'mag-order-1' },
        },
      }),
    );
    await service.markPrepared('order-map-1');
    expect(db.orderMapping.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ syncStatus: 'VALIDATING' }) }),
    );
  });

  it('upserts real v2 order mapping using operational order code instead of internal id', async () => {
    const db = dbMock();
    const service = new OrderMappingService(db as never);
    const canonical = new MagazordOrderToCanonicalMapper().mapOrder('account-1', {
      data: realMagazordV2OrderData(),
    }).order;
    db.orderMapping.findUnique.mockResolvedValue(null);
    db.orderMapping.upsert.mockResolvedValue({ id: 'order-map-1' });

    await service.upsertFromCanonicalOrder('account-1', canonical);

    expect(db.orderMapping.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          accountId_magazordOrderId: {
            accountId: 'account-1',
            magazordOrderId: '0012605146661',
          },
        },
        create: expect.objectContaining({
          magazordOrderId: '0012605146661',
          rawMagazordOrder: expect.objectContaining({ id: 2401028, codigo: '0012605146661' }),
        }),
      }),
    );
    expect(JSON.stringify(db.orderMapping.upsert.mock.calls[0])).toContain('2401028');
  });

  it('upserts items and resolves variation before product', async () => {
    const db = dbMock();
    const service = new OrderItemMappingService(
      db as never,
      { findBySku: jest.fn().mockResolvedValue({ id: 'product-map-1' }) } as never,
      {
        findByVariationSku: jest
          .fn()
          .mockResolvedValue({ id: 'variation-map-1', productMappingId: 'product-map-1' }),
      } as never,
    );
    db.orderItemMapping.findFirst.mockResolvedValue(null);
    db.orderItemMapping.create.mockResolvedValue({ id: 'item-map-1' });
    await service.upsertItemsForOrder('account-1', 'order-map-1', canonicalOrder().items);
    expect(db.orderItemMapping.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          variationMappingId: 'variation-map-1',
          productMappingId: 'product-map-1',
        }),
      }),
    );
  });

  it('prepares orders and calculates readiness without Bling calls', async () => {
    const preparation = new OrderPreparationService(
      {
        upsertFromCanonicalOrder: jest.fn().mockResolvedValue({ id: 'order-map-1' }),
        markPrepared: jest.fn(),
      } as never,
      {
        upsertItemsForOrder: jest.fn().mockResolvedValue([{ productMappingId: 'product-map-1' }]),
      } as never,
      {
        getOrderReadinessByMappingId: jest
          .fn()
          .mockResolvedValue({ readyForBlingOrderSync: true, warnings: [], blockers: [] }),
      } as never,
      { logInfo: jest.fn(), logSuccess: jest.fn(), logError: jest.fn() } as never,
    );
    const result = await preparation.prepareMagazordOrder('account-1', rawOrder());
    expect(result.readyForBlingOrderSync).toBe(true);
    expect(result.itemCount).toBe(1);
  });

  it('readiness is false when item is unresolved or order cancelled', async () => {
    const readiness = new OrderReadinessService(
      {
        getByMagazordOrderId: jest
          .fn()
          .mockResolvedValue({ ...orderMapping(), status: 'CANCELLED' }),
      } as never,
      {
        listByOrder: jest
          .fn()
          .mockResolvedValue([
            { sku: 'SKU-001', productMappingId: null, variationMappingId: null },
          ]),
      } as never,
    );
    const result = await readiness.getOrderReadiness('account-1', 'mag-order-1');
    expect(result.readyForBlingOrderSync).toBe(false);
    expect(result.blockers).toContain('ITEM_PRODUCT_MAPPING_MISSING');
    expect(result.blockers).toContain('ORDER_CANCELLED');
  });

  it('MagazordOrdersClient uses configured paths and fake transport', async () => {
    const requests: unknown[] = [];
    const client = new MagazordOrdersClient(
      config() as never,
      {
        createForAccount: jest.fn().mockResolvedValue({
          get: jest.fn().mockImplementation((path: string, options: unknown) => {
            requests.push({ path, options });
            return Promise.resolve({
              data: path.includes('mag-order-1') ? { pedido: rawOrder() } : { data: [rawOrder()] },
            });
          }),
        }),
      } as never,
    );
    await expect(client.listOrdersUpdatedAfter('account-1', '2026-05-17')).resolves.toHaveLength(1);
    await expect(client.getOrderById('account-1', 'mag-order-1')).resolves.toMatchObject({
      id: 'mag-order-1',
    });
    expect(JSON.stringify(requests)).toContain('/pedidos');
    expect(JSON.stringify(requests)).not.toContain('Bearer');
  });
});

function rawOrder() {
  return {
    id: 'mag-order-1',
    numero: '1001',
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
    pagamento: { metodo: 'cartao', valor: 99.9 },
    valorTotal: 99.9,
  };
}

function realMagazordV2OrderData() {
  return {
    id: 2401028,
    codigo: '0012605146661',
    cliente: {
      nome: 'Cliente Teste',
      documento: '123.456.789-01',
      email: 'cliente@example.com',
    },
    enderecoEntrega: {
      cidade: 'Sao Paulo',
      uf: 'SP',
    },
    arrayPedidoRastreio: [
      {
        pedidoItem: [
          {
            produtoDerivacaoCodigo: '57078117-25-MARI',
            pedidoInfo: {
              source: {
                codigo: '57078117-25-MARI',
              },
            },
            codigoPai: 'CA57078117-MARI',
            descricao: 'Produto teste',
            quantidade: 1,
            valorUnitario: 70,
            valorItem: 70,
          },
        ],
      },
    ],
    valorTotal: 70,
  };
}

function canonicalOrder() {
  return new MagazordOrderToCanonicalMapper().mapOrder('account-1', rawOrder()).order;
}

function orderMapping() {
  return {
    id: 'order-map-1',
    magazordOrderId: 'mag-order-1',
    magazordOrderNumber: '1001',
    status: 'NEW',
    customerName: 'Cliente Teste',
    customerDocument: '12345678901',
    totalAmount: 99.9,
    rawMagazordOrder: rawOrder(),
    lastError: null,
  };
}

function dbMock() {
  return {
    orderMapping: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      upsert: jest.fn(),
      update: jest.fn().mockResolvedValue({ id: 'order-map-1' }),
    },
    orderItemMapping: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };
}

function config(): Partial<AppConfigService> {
  return {
    magazordOrdersPath: '/pedidos',
    magazordOrderByIdPath: '/pedidos/{id}',
    magazordOrdersUpdatedAfterQueryParam: 'updatedAfter',
  };
}
