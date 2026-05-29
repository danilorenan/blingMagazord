import { OrderSubMapping, Prisma } from '@prisma/client';
import { OrderSubMappingService } from '../../src/domain/orders/order-sub-mapping.service';

describe('OrderSubMappingService', () => {
  it('builds numeroLoja with the deposit suffix', () => {
    const service = makeService();

    expect(service.buildNumeroLoja('0012605146661', '251')).toBe('MAGAZORD-0012605146661-DEP251');
  });

  it('builds the suborder idempotency identity with source, order, deposit and target', () => {
    const service = makeService();

    expect(
      service.buildSuborderIdentity({
        sourceMagazordAccountId: 'source-account',
        sourceMagazordOrderId: 'order-1',
        depositId: '251',
        targetBlingAccountId: 'target-account',
        targetBlingAccountSlug: 'loja-real-oauth',
      }),
    ).toMatchObject({
      sourceMagazordAccountId: 'source-account',
      sourceMagazordOrderId: 'order-1',
      depositId: '251',
      targetBlingAccountId: 'target-account',
      targetBlingAccountSlug: 'loja-real-oauth',
      numeroLoja: 'MAGAZORD-order-1-DEP251',
      idempotencyKey: 'ORDER_SUB:source-account:order-1:251:target-account',
    });
  });

  it('finds by suborder identity without provider calls', async () => {
    const existing = orderSubMapping({ status: 'READY' });
    const service = makeService({ findFirst: jest.fn().mockResolvedValue(existing) });

    const found = await service.findByIdentity({
      sourceMagazordAccountId: 'source-account',
      sourceMagazordOrderId: 'order-1',
      depositId: '251',
      targetBlingAccountSlug: 'loja-real-oauth',
    });

    expect(found?.id).toBe('sub-1');
  });

  it('marks imported local submapping as already imported in preview', () => {
    const service = makeService();

    const preview = service.previewFromSplitGroup(
      {
        sourceMagazordAccountId: 'source-account',
        sourceMagazordOrderId: 'order-1',
        depositId: '251',
        targetBlingAccountSlug: 'loja-real-oauth',
        itemSkus: ['SKU-1'],
        totalProdutos: 10,
      },
      orderSubMapping({ status: 'IMPORTED_TO_BLING', blingOrderId: 'bling-order-1' }),
    ) as Record<string, unknown>;

    expect(preview).toMatchObject({
      existingOrderSubMapping: true,
      localSubMappingId: 'sub-1',
      localSubMappingStatus: 'IMPORTED_TO_BLING',
      existingBlingOrderId: 'bling-order-1',
      idempotencyStatus: 'LOCAL_SUBORDER_ALREADY_IMPORTED',
      itemSkus: ['SKU-1'],
    });
    expect(JSON.stringify(preview)).not.toContain('cliente@example.com');
  });

  it('plans a READY local draft for a resolved connected deposit', () => {
    const service = makeService();

    const plan = service.planDraftsFromSplitPreview({
      sourceMagazordAccountId: 'source-account',
      magazordOrderId: 'order-1',
      splitPreview: splitPreviewForGroup({
        depositId: '251',
        targetBlingAccountId: 'came-account',
        targetBlingAccountSlug: 'loja-real-oauth',
        routingStatus: 'RESOLVED',
        blockers: ['MULTI_DEPOSIT_SUBORDER_EXECUTION_NOT_IMPLEMENTED'],
      }),
    }) as DraftPlan;

    expect(plan.writesPerformed).toBe(false);
    expect(plan.plannedSubMappings[0]).toMatchObject({
      depositId: '251',
      targetBlingAccountSlug: 'loja-real-oauth',
      numeroLoja: 'MAGAZORD-order-1-DEP251',
      statusPlanned: 'READY',
      itemSkus: ['SKU-1'],
      wouldCreate: true,
    });
  });

  it('plans a READY local draft for the TEST-CAME-251 fixture', () => {
    const service = makeService();

    const plan = service.planDraftsFromSplitPreview({
      sourceMagazordAccountId: 'source-account',
      magazordOrderId: 'TEST-CAME-251',
      splitPreview: {
        orderSplitPreview: {
          splitRequired: false,
          itemCount: 2,
          distinctDeposits: ['251'],
          groups: [
            {
              depositId: '251',
              depositName: 'CAME KIDS',
              targetBlingAccountId: 'came-account',
              targetBlingAccountSlug: 'loja-real-oauth',
              routingStatus: 'RESOLVED',
              skus: ['CAME-SKU-001', 'CAME-SKU-002'],
              itemCount: 2,
              totalProdutos: 110,
              freteEstimado: 12,
              totalVendaEstimado: 122,
              blockers: ['MULTI_DEPOSIT_SUBORDER_EXECUTION_NOT_IMPLEMENTED'],
              warnings: [],
            },
          ],
        },
      },
    }) as DraftPlan;

    expect(plan.writesPerformed).toBe(false);
    expect(plan.plannedSubMappings[0]).toMatchObject({
      depositId: '251',
      targetBlingAccountSlug: 'loja-real-oauth',
      numeroLoja: 'MAGAZORD-TEST-CAME-251-DEP251',
      statusPlanned: 'READY',
      itemSkus: ['CAME-SKU-001', 'CAME-SKU-002'],
      itemCount: 2,
      totalProdutos: 110,
      totalFrete: 12,
      totalVenda: 122,
    });
  });

  it('plans a BLOCKED draft for an unresolved test deposit', () => {
    const service = makeService();

    const plan = service.planDraftsFromSplitPreview({
      sourceMagazordAccountId: 'source-account',
      magazordOrderId: 'order-1',
      splitPreview: splitPreviewForGroup({
        depositId: '186',
        targetBlingAccountSlug: undefined,
        routingStatus: 'NOT_FOUND',
        blockers: ['ORDER_ROUTING_NOT_CONFIGURED_FOR_DEPOSIT'],
      }),
    }) as DraftPlan;

    expect(plan.plannedSubMappings[0]).toMatchObject({
      depositId: '186',
      targetBlingAccountSlug: 'UNRESOLVED-DEPOSIT-186',
      statusPlanned: 'BLOCKED',
      blockers: ['ORDER_ROUTING_NOT_CONFIGURED_FOR_DEPOSIT'],
    });
  });

  it('creates local drafts idempotently and skips an existing identity', async () => {
    const created = orderSubMapping({ status: 'READY' });
    const findFirst = jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(created);
    const create = jest.fn().mockResolvedValue(created);
    const service = makeService({ findFirst, create });
    const input = {
      sourceMagazordAccountId: 'source-account',
      magazordOrderId: 'order-1',
      splitPreview: splitPreviewForGroup({
        depositId: '251',
        targetBlingAccountId: 'came-account',
        targetBlingAccountSlug: 'loja-real-oauth',
        routingStatus: 'RESOLVED',
        blockers: ['MULTI_DEPOSIT_SUBORDER_EXECUTION_NOT_IMPLEMENTED'],
      }),
    };

    const first = (await service.createDraftsFromSplitPreview(input)) as Record<string, unknown>;
    const second = (await service.createDraftsFromSplitPreview(input)) as Record<string, unknown>;

    expect(first).toMatchObject({ createdCount: 1, writesPerformed: true });
    expect(second).toMatchObject({ skippedCount: 1, writesPerformed: false });
    expect(create).toHaveBeenCalledTimes(1);
  });
});

function makeService(overrides: { findFirst?: jest.Mock; create?: jest.Mock } = {}) {
  const orderSubMapping = {
    findFirst: overrides.findFirst ?? jest.fn(),
    findUnique: jest.fn(),
    findMany: jest.fn(),
    create: overrides.create ?? jest.fn(),
    update: jest.fn(),
  };
  return new OrderSubMappingService({
    orderSubMapping,
    $transaction: jest.fn(
      (callback: (tx: { orderSubMapping: typeof orderSubMapping }) => unknown) =>
        callback({ orderSubMapping }),
    ),
  } as never);
}

interface DraftPlan {
  plannedSubMappings: Record<string, unknown>[];
  writesPerformed?: boolean;
}

function orderSubMapping(overrides: Partial<OrderSubMapping> = {}): OrderSubMapping {
  return { ...orderSubMappingShape(), ...overrides };
}

function orderSubMappingShape(): OrderSubMapping {
  return {
    id: 'sub-1',
    sourceMagazordAccountId: 'source-account',
    targetBlingAccountId: 'target-account',
    targetBlingAccountSlug: 'loja-real-oauth',
    magazordOrderId: 'order-1',
    magazordOrderNumber: null,
    depositId: '251',
    depositName: 'CAME KIDS',
    numeroLoja: 'MAGAZORD-order-1-DEP251',
    blingOrderId: null,
    blingOrderNumber: null,
    status: 'READY' as const,
    totalProdutos: new Prisma.Decimal(10),
    totalFrete: null,
    totalVenda: null,
    itemSkus: ['SKU-1'],
    itemCount: 1,
    rawSplitPreview: null,
    lastSyncedAt: null,
    createdAt: new Date('2026-05-25T00:00:00.000Z'),
    updatedAt: new Date('2026-05-25T00:00:00.000Z'),
  };
}

function splitPreviewForGroup(input: {
  depositId: string;
  targetBlingAccountId?: string;
  targetBlingAccountSlug?: string;
  routingStatus: string;
  blockers: string[];
}) {
  return {
    orderSplitPreview: {
      splitRequired: false,
      itemCount: 1,
      distinctDeposits: [input.depositId],
      groups: [
        {
          depositId: input.depositId,
          depositName: input.depositId === '251' ? 'CAME KIDS' : 'Pavani',
          targetBlingAccountId: input.targetBlingAccountId,
          targetBlingAccountSlug: input.targetBlingAccountSlug,
          routingStatus: input.routingStatus,
          skus: ['SKU-1'],
          itemCount: 1,
          totalProdutos: 10,
          freteEstimado: 2,
          totalVendaEstimado: 12,
          blockers: input.blockers,
          warnings: [],
        },
      ],
    },
  };
}
