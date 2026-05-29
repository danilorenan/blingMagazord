import { RealOrderPilotBlingVerificationService } from '../../src/real-order-pilot/services/real-order-pilot-bling-verification.service';

describe('RealOrderPilotBlingVerificationService', () => {
  it('matches local OrderMapping with Bling API lookups by numeroLoja and id without writing', async () => {
    const { service, db } = makeService({
      byNumeroLoja: {
        found: true,
        count: 1,
        orders: [{ id: '25880738694', numero: '47300', numeroLoja: 'MAGAZORD-mag-order-1' }],
      },
      byId: {
        found: true,
        id: '25880738694',
        numero: '47300',
        numeroLoja: 'MAGAZORD-mag-order-1',
        situacao: 'Em aberto',
        itens: [],
      },
    });

    const report = await service.verify('account-1', 'mag-order-1');

    expect(report).toMatchObject({
      localMapping: {
        orderMappingId: 'order-mapping-1',
        blingOrderId: '25880738694',
        status: 'IMPORTED_TO_BLING',
      },
      blingLookupByNumeroLoja: { found: true, count: 1, ids: ['25880738694'] },
      blingLookupById: { found: true, id: '25880738694', numeroLoja: 'MAGAZORD-mag-order-1' },
      consistency: {
        idMatchesLocal: true,
        numeroLojaMatchesExpected: true,
        suggestedUiSearchTerms: ['MAGAZORD-mag-order-1', '25880738694', '47300'],
      },
    });
    expect(db.orderMapping.update).not.toHaveBeenCalled();
    expect(db.pilotRunStep.update).not.toHaveBeenCalled();
  });

  it('shows when numeroLoja lookup misses but lookup by saved id succeeds', async () => {
    const { service } = makeService({
      byNumeroLoja: { found: false, count: 0, orders: [] },
      byId: {
        found: true,
        id: '25880738694',
        numero: '47300',
        numeroLoja: 'MAGAZORD-mag-order-1',
        situacao: 'Em aberto',
        itens: [],
      },
    });

    const report = await service.verify('account-1', 'mag-order-1');

    expect(report).toMatchObject({
      blingLookupByNumeroLoja: { found: false, count: 0, ids: [] },
      blingLookupById: { found: true, id: '25880738694' },
      consistency: {
        apiFoundByNumeroLoja: false,
        apiFoundById: true,
        idMatchesLocal: true,
      },
      nextRecommendedAction: 'Open/locate order in Bling UI and manually verify.',
    });
  });
});

function makeService(params: {
  byNumeroLoja: { found: boolean; count: number; orders: unknown[] };
  byId: Record<string, unknown>;
}) {
  const db = {
    orderMapping: {
      findUnique: jest.fn().mockResolvedValue({
        id: 'order-mapping-1',
        magazordOrderId: 'mag-order-1',
        blingOrderId: '25880738694',
        status: 'IMPORTED_TO_BLING',
        lastSyncedAt: new Date('2026-05-22T12:00:00.000Z'),
      }),
      update: jest.fn(),
    },
    firstRealOrderWizardSession: {
      findFirst: jest.fn().mockResolvedValue({ pilotRunId: 'pilot-run-1' }),
    },
    pilotRunStep: {
      findUnique: jest.fn().mockResolvedValue({
        status: 'PASSED',
        lastError: null,
        result: { action: 'SKIPPED', status: 'SYNCED', blingOrderId: '25880738694' },
      }),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
  };
  const blingOrders = {
    findByNumeroLoja: jest.fn().mockResolvedValue({
      accountId: 'account-1',
      numeroLoja: 'MAGAZORD-mag-order-1',
      request: { providerName: 'BLING', status: 200, durationMs: 1 },
      ...params.byNumeroLoja,
    }),
    findById: jest.fn().mockResolvedValue({
      accountId: 'account-1',
      blingOrderId: '25880738694',
      request: { providerName: 'BLING', status: 200, durationMs: 1 },
      ...params.byId,
    }),
  };

  return {
    service: new RealOrderPilotBlingVerificationService(db as never, blingOrders as never),
    db,
    blingOrders,
  };
}
