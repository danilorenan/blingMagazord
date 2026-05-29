import { OrderRoutingEvidenceService } from '../../src/domain/orders/order-routing-evidence.service';

describe('OrderRoutingEvidenceService', () => {
  const service = new OrderRoutingEvidenceService();

  it('detects top-level store, seller, channel and origin fields', () => {
    const result = service.discover({
      lojaId: 'LOJA_1',
      empresaNome: 'Empresa 1',
      sellerId: 'SELLER_1',
      canalVenda: 'SITE',
      origemPedido: 'MAGAZORD',
    });

    expect(JSON.stringify(result)).toContain('lojaId');
    expect(JSON.stringify(result)).toContain('sellerId');
    expect(result.confidence).toBe('HIGH');
  });

  it('detects item-level product, SKU, brand and category fields', () => {
    const result = service.discover({
      data: {
        arrayPedidoRastreio: [
          {
            pedidoItem: [
              {
                produtoDerivacaoCodigo: 'SKU-001',
                produtoId: 123,
                marcaNome: 'Marca 1',
                categoria: 'Calcados',
              },
            ],
          },
        ],
      },
    });

    expect(JSON.stringify(result)).toContain('produtoDerivacaoCodigo');
    expect(JSON.stringify(result)).toContain('marcaNome');
    expect(JSON.stringify(result)).toContain('categoria');
  });

  it('treats item deposit code as the primary routing field when all items match', () => {
    const result = service.discover({
      data: {
        arrayPedidoRastreio: [
          {
            pedidoItem: [
              { deposito: 251, depositoNome: 'CAME KIDS', produtoDerivacaoCodigo: 'SKU-1' },
              { deposito: '251', depositoNome: 'CAME KIDS', produtoDerivacaoCodigo: 'SKU-2' },
            ],
          },
        ],
      },
    });

    expect(result.itemRoutingConsistency).toMatchObject({
      itemCount: 2,
      distinctDepositoIds: ['251'],
      distinctDepositoNomes: ['CAME KIDS'],
      allItemsSameDeposito: true,
      status: 'CONSISTENT',
      recommendedRoutingField: 'arrayPedidoRastreio[*].pedidoItem[*].deposito',
      blockers: [],
    });
    expect(JSON.stringify(result)).toContain('ALL_ITEMS_FIELD_EQUALS');
  });

  it('reports mixed item deposits as blocking routing evidence', () => {
    const result = service.discover({
      data: {
        arrayPedidoRastreio: [
          {
            pedidoItem: [
              { deposito: 251, depositoNome: 'CAME KIDS' },
              { deposito: 250, depositoNome: 'DETERMINE' },
            ],
          },
        ],
      },
    });

    expect(result.itemRoutingConsistency).toMatchObject({
      itemCount: 2,
      distinctDepositoIds: ['251', '250'],
      status: 'MIXED',
      blockers: ['MIXED_DEPOSIT_ROUTING'],
    });
  });

  it('reports unknown routing when items do not contain deposits', () => {
    const result = service.discover({
      data: {
        arrayPedidoRastreio: [{ pedidoItem: [{ produtoDerivacaoCodigo: 'SKU-1' }] }],
      },
    });

    expect(result.itemRoutingConsistency).toMatchObject({
      itemCount: 1,
      distinctDepositoIds: [],
      status: 'UNKNOWN',
      blockers: ['ORDER_ROUTING_NOT_RESOLVED'],
    });
  });

  it('reports unconfigured pilot deposit as not configured for production routing', () => {
    const result = service.discover({
      data: {
        arrayPedidoRastreio: [
          {
            pedidoItem: [{ deposito: 186, depositoNome: 'Pavani Calcados' }],
          },
        ],
      },
    });

    expect(result.itemRoutingConsistency).toMatchObject({
      distinctDepositoIds: ['186'],
      status: 'CONSISTENT',
      blockers: ['ORDER_ROUTING_NOT_CONFIGURED_FOR_DEPOSIT'],
    });
  });

  it('masks PII and marks final customer data as not recommended for routing', () => {
    const result = service.discover({
      cliente: {
        nome: 'Cliente Final',
        documento: '12345678901',
        email: 'cliente@example.com',
        telefone: '11999999999',
        endereco: 'Rua Teste 123',
      },
    });
    const serialized = JSON.stringify(result);

    expect(serialized).not.toContain('12345678901');
    expect(serialized).not.toContain('cliente@example.com');
    expect(serialized).toContain('Customer/final-recipient data');
    expect(serialized).toContain('"canBeUsedAsRoutingRule":false');
  });
});
