import { CameStockMovementPrepService } from '../../src/domain/products/came-stock-movement-prep.service';

describe('CameStockMovementPrepService', () => {
  it('requires a Magazord derivative code', () => {
    const service = makeService();

    const result = service.prepare({ quantity: 1 });

    expect(result.readiness.blockers).toContain(
      'MAGAZORD_DERIVATIVE_CODE_REQUIRED_FOR_STOCK_MOVEMENT',
    );
    expect(result.payloadPreview).toMatchObject({
      produto: null,
      deposito: 251,
    });
    expect(result.writesPerformed).toBe(false);
    expect(result.providerWritesPerformed).toBe(false);
  });

  it('builds a dry-run stock movement payload for deposito 251', () => {
    const service = makeService();

    const result = service.prepare({
      magazordDerivativeCode: 'CAME-SKU-001',
      quantity: 2,
      tipo: 1,
      tipoOperacao: 0,
      origemMovimento: 7,
      observacao: 'Piloto CAME KIDS deposito 251',
      dataHoraMovimento: '2026-05-26T12:00:00.000Z',
    });

    expect(result).toMatchObject({
      targetDepositId: 251,
      payloadPreview: {
        produto: 'CAME-SKU-001',
        deposito: 251,
        quantidade: 2,
        tipo: 1,
        tipoOperacao: 0,
        origemMovimento: 7,
        dataHoraMovimento: '2026-05-26T12:00:00.000Z',
      },
      requestPreview: {
        method: 'POST',
        providerPath: '/v1/estoque',
        wouldSendBody: true,
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(result.requestPreview.bodyTopLevelKeys).toContain('produto');
    expect(result.requestPreview.bodyByteLength).toBeGreaterThan(0);
    expect(result.readiness.readyForRealMagazordStockWrite).toBe(false);
    expect(result.readiness.blockers).toContain(
      'MAGAZORD_STOCK_MOVEMENT_DEPOSIT_FIELD_REQUIRES_CONFIRMATION',
    );
  });

  it('does not default dataHoraMovimento to the Unix epoch', () => {
    const service = makeService();

    const result = service.prepare({
      magazordDerivativeCode: 'CAME-SKU-001',
      quantity: 1,
      tipoOperacao: 0,
      origemMovimento: 7,
    });

    expect(Date.parse(String(result.payloadPreview.dataHoraMovimento))).not.toBeNaN();
    expect(result.payloadPreview.dataHoraMovimento).not.toBe('1970-01-01T00:00:00.000Z');
  });

  it('respects a valid dataHoraMovimento provided by the operator', () => {
    const service = makeService();

    const result = service.prepare({
      magazordDerivativeCode: 'CAME-SKU-001',
      quantity: 1,
      tipoOperacao: 0,
      origemMovimento: 7,
      dataHoraMovimento: '2026-05-27T10:15:00-03:00',
    });

    expect(result.payloadPreview.dataHoraMovimento).toBe('2026-05-27T13:15:00.000Z');
  });

  it('blocks invalid dataHoraMovimento and invalid operation type', () => {
    const service = makeService();

    const result = service.prepare({
      magazordDerivativeCode: 'CAME-SKU-001',
      quantity: 1,
      tipoOperacao: 9,
      origemMovimento: 7,
      dataHoraMovimento: 'not-a-date',
    });

    expect(result.readiness.blockers).toContain('MAGAZORD_STOCK_OPERATION_TYPE_NOT_CONFIRMED');
    expect(result.readiness.blockers).toContain('MAGAZORD_STOCK_MOVEMENT_DATE_INVALID');
  });

  it('blocks when operation origin is not confirmed', () => {
    const service = makeService();

    const result = service.prepare({
      magazordDerivativeCode: 'CAME-SKU-001',
      quantity: 1,
      tipoOperacao: 0,
      origemMovimento: null,
    });

    expect(result.readiness.blockers).toContain('MAGAZORD_STOCK_MOVEMENT_ORIGIN_NOT_CONFIRMED');
  });
});

function makeService() {
  return new CameStockMovementPrepService({
    cameStockMovementRealEnabled: false,
    cameStockMovementAllowedDerivativeCodes: [],
    cameStockMovementAllowedDepositIds: ['251'],
    cameStockMovementConfirmationPhrase: 'I_UNDERSTAND_THIS_MOVES_REAL_MAGAZORD_STOCK_FOR_CAME_251',
  } as never);
}
