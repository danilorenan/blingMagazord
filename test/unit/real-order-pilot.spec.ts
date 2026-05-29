import {
  RealOrderPilotDisabledError,
  RealOrderPilotOrderNotReadyError,
  RealOrderPilotReadBlockedError,
  RealOrderPilotWarningAcceptanceRequiredError,
} from '../../src/real-order-pilot/real-order-pilot.errors';
import { RealOrderPilotExecutionService } from '../../src/real-order-pilot/services/real-order-pilot-execution.service';
import { RealOrderPilotSafetyService } from '../../src/real-order-pilot/services/real-order-pilot-safety.service';
import { RealOrderPilotSelectionService } from '../../src/real-order-pilot/services/real-order-pilot-selection.service';
import { RealOrderPilotStatusService } from '../../src/real-order-pilot/services/real-order-pilot-status.service';

describe('Real order pilot', () => {
  it('status is blocked by default and safe', async () => {
    const status = new RealOrderPilotStatusService(
      config() as never,
      { integrationAccount: { findFirst: jest.fn().mockResolvedValue(null) } } as never,
      new RealOrderPilotSafetyService(config() as never),
    );
    const result = await status.getStatus();
    const serialized = JSON.stringify(result);
    expect(serialized).toContain('REAL_ORDER_PILOT_DISABLED');
    expect(serialized).not.toContain('access_token');
    expect(serialized).not.toContain('ENCRYPTION_KEY');
  });

  it('preview blocks real Magazord read when flag is off', async () => {
    const service = new RealOrderPilotSelectionService(
      config({ realOrderPilotAllowedAccountSlugs: [] }) as never,
      {
        integrationAccount: { findUnique: jest.fn().mockResolvedValue({ slug: 'loja' }) },
      } as never,
      { getOrderById: jest.fn() } as never,
      new RealOrderPilotSafetyService(config({ realOrderPilotAllowedAccountSlugs: [] }) as never),
    );
    await expect(service.previewOrder('account-1', 'order-1')).rejects.toBeInstanceOf(
      RealOrderPilotReadBlockedError,
    );
  });

  it('safety sanitizes PII and blocks non-allowlisted SKUs', () => {
    const safety = new RealOrderPilotSafetyService(
      config({ realOrderPilotAllowedSkus: ['SKU-1'] }) as never,
    );
    const preview = safety.sanitizeOrderPreview({
      id: 'order-1',
      cliente: {
        nome: 'Cliente',
        documento: '12345678901',
        email: 'cliente@example.com',
        telefone: '11999999999',
      },
      itens: [{ sku: 'SKU-1' }],
    });
    expect(JSON.stringify(preview)).not.toContain('12345678901');
    expect(JSON.stringify(preview)).not.toContain('cliente@example.com');
    expect(() => {
      safety.assertAllowedSkus(['SKU-2']);
    }).toThrow();
  });

  it('execution preview reports blockers when flags are off', async () => {
    const service = new RealOrderPilotExecutionService(
      config() as never,
      {
        pilotRun: { findUnique: jest.fn().mockResolvedValue(null) },
      } as never,
      { findByMagazordOrderId: jest.fn().mockResolvedValue(null) } as never,
      { listByOrder: jest.fn().mockResolvedValue([]) } as never,
      {
        getReadiness: jest.fn().mockResolvedValue({
          blockers: ['ORDER_NOT_PREPARED_LOCALLY'],
        }),
      } as never,
      { executeRealStep: jest.fn() } as never,
      { logInfo: jest.fn() } as never,
      new RealOrderPilotSafetyService(config() as never),
    );
    const result = await service.preview('account-1', 'order-1', { pilotRunId: 'run-1' });
    expect(JSON.stringify(result)).toContain('REAL_ORDER_PILOT_DISABLED');
  });

  it('execute real is blocked before delegating by default', async () => {
    const realControlled = { executeRealStep: jest.fn() };
    const service = new RealOrderPilotExecutionService(
      config() as never,
      { pilotRun: { findUnique: jest.fn() } } as never,
      { getByMagazordOrderId: jest.fn() } as never,
      { listByOrder: jest.fn() } as never,
      { getReadiness: jest.fn() } as never,
      realControlled as never,
      { logInfo: jest.fn() } as never,
      new RealOrderPilotSafetyService(config() as never),
    );
    await expect(
      service.execute('account-1', 'order-1', {
        pilotRunId: 'run-1',
        confirmRealOrderPilot: true,
        confirmationPhrase: 'I_UNDERSTAND_THIS_CREATES_ONE_REAL_BLING_ORDER',
        force: false,
      }),
    ).rejects.toBeInstanceOf(RealOrderPilotDisabledError);
    expect(realControlled.executeRealStep).not.toHaveBeenCalled();
  });

  it('execute real requires explicit acceptance for customer/payment warnings', async () => {
    const realControlled = { executeRealStep: jest.fn() };
    const service = new RealOrderPilotExecutionService(
      config({
        realOrderPilotEnabled: true,
        realOrderPilotAllowBlingWrite: true,
        blingRealSyncEnabled: true,
        realControlledEnabled: true,
        realOrderPilotBlockExecutionByDefault: false,
      }) as never,
      {
        pilotRun: {
          findUnique: jest.fn().mockResolvedValue(realControlledRun()),
        },
      } as never,
      { getByMagazordOrderId: jest.fn().mockResolvedValue({ id: 'order-map-1' }) } as never,
      { listByOrder: jest.fn().mockResolvedValue([{ id: 'item-1', sku: 'SKU-1' }]) } as never,
      {
        getReadiness: jest.fn().mockResolvedValue({
          blockers: [],
          warnings: ['CUSTOMER_DOCUMENT_MISSING', 'PAYMENT_NOT_PREPARED_IN_MAPPING'],
        }),
      } as never,
      realControlled as never,
      { logInfo: jest.fn() } as never,
      new RealOrderPilotSafetyService(config() as never),
    );

    await expect(
      service.execute('account-1', 'order-1', {
        pilotRunId: 'run-1',
        confirmRealOrderPilot: true,
        confirmationPhrase: 'I_UNDERSTAND_THIS_CREATES_ONE_REAL_BLING_ORDER',
        force: false,
      }),
    ).rejects.toBeInstanceOf(RealOrderPilotWarningAcceptanceRequiredError);
    expect(realControlled.executeRealStep).not.toHaveBeenCalled();
  });

  it('execute real delegates after required warning acceptance', async () => {
    const realControlled = {
      executeRealStep: jest.fn().mockResolvedValue({ status: 'PASSED' }),
    };
    const service = new RealOrderPilotExecutionService(
      config({
        realOrderPilotEnabled: true,
        realOrderPilotAllowBlingWrite: true,
        blingRealSyncEnabled: true,
        realControlledEnabled: true,
        realOrderPilotBlockExecutionByDefault: false,
      }) as never,
      {
        pilotRun: {
          findUnique: jest.fn().mockResolvedValue(realControlledRun()),
        },
      } as never,
      { getByMagazordOrderId: jest.fn().mockResolvedValue({ id: 'order-map-1' }) } as never,
      { listByOrder: jest.fn().mockResolvedValue([{ id: 'item-1', sku: 'SKU-1' }]) } as never,
      {
        getReadiness: jest.fn().mockResolvedValue({
          blockers: [],
          warnings: ['CUSTOMER_DOCUMENT_MISSING', 'PAYMENT_NOT_PREPARED_IN_MAPPING'],
        }),
      } as never,
      realControlled as never,
      { logInfo: jest.fn() } as never,
      new RealOrderPilotSafetyService(config() as never),
    );

    await expect(
      service.execute('account-1', 'order-1', {
        pilotRunId: 'run-1',
        confirmRealOrderPilot: true,
        confirmationPhrase: 'I_UNDERSTAND_THIS_CREATES_ONE_REAL_BLING_ORDER',
        overrideWarnings: true,
        acceptedWarnings: ['CUSTOMER_DOCUMENT_MISSING', 'PAYMENT_NOT_PREPARED_IN_MAPPING'],
        warningAcceptancePhrase: 'I_ACCEPT_CUSTOMER_PAYMENT_WARNINGS_FOR_ONE_ORDER',
        force: false,
      }),
    ).resolves.toEqual({ status: 'PASSED' });
    expect(realControlled.executeRealStep).toHaveBeenCalledWith(
      'run-1',
      'REAL_SYNC_ORDER_TO_BLING',
      expect.objectContaining({
        confirmRealExecution: true,
        confirmationPhrase: 'I_UNDERSTAND_THIS_EXECUTES_REAL_CONTROLLED_SYNC',
      }),
    );
  });

  it('does not delegate when the order already has a Bling order id', async () => {
    const realControlled = {
      executeRealStep: jest.fn(),
    };
    const service = new RealOrderPilotExecutionService(
      config({
        realOrderPilotEnabled: true,
        realOrderPilotAllowBlingWrite: true,
        blingRealSyncEnabled: true,
        realControlledEnabled: true,
        realOrderPilotBlockExecutionByDefault: false,
      }) as never,
      {
        pilotRun: {
          findUnique: jest.fn().mockResolvedValue(realControlledRun()),
        },
      } as never,
      {
        getByMagazordOrderId: jest
          .fn()
          .mockResolvedValue({ id: 'order-map-1', blingOrderId: 'BLING_ORDER_ID_RESULTANTE' }),
      } as never,
      { listByOrder: jest.fn() } as never,
      { getReadiness: jest.fn() } as never,
      realControlled as never,
      { logInfo: jest.fn() } as never,
      new RealOrderPilotSafetyService(config() as never),
    );

    const result = await service.execute('account-1', 'order-1', {
      pilotRunId: 'run-1',
      confirmRealOrderPilot: true,
      confirmationPhrase: 'I_UNDERSTAND_THIS_CREATES_ONE_REAL_BLING_ORDER',
      overrideWarnings: true,
      acceptedWarnings: [],
      warningAcceptancePhrase: 'I_ACCEPT_CUSTOMER_PAYMENT_WARNINGS_FOR_ONE_ORDER',
      force: false,
    });

    expect(JSON.stringify(result)).toContain('ORDER_ALREADY_SYNCED_TO_BLING');
    expect(realControlled.executeRealStep).not.toHaveBeenCalled();
  });

  it('blocks real execution when required routing is not found', async () => {
    const realControlled = { executeRealStep: jest.fn() };
    const service = new RealOrderPilotExecutionService(
      config({
        realOrderPilotEnabled: true,
        realOrderPilotAllowBlingWrite: true,
        blingRealSyncEnabled: true,
        realControlledEnabled: true,
        realOrderPilotBlockExecutionByDefault: false,
      }) as never,
      { pilotRun: { findUnique: jest.fn().mockResolvedValue(realControlledRun()) } } as never,
      { getByMagazordOrderId: jest.fn().mockResolvedValue({ id: 'order-map-1' }) } as never,
      { listByOrder: jest.fn().mockResolvedValue([{ id: 'item-1', sku: 'SKU-1' }]) } as never,
      {
        getReadiness: jest.fn().mockResolvedValue({
          blockers: ['ORDER_ROUTING_NOT_RESOLVED'],
          warnings: [],
          routing: { routingRequired: true, routingStatus: 'NOT_FOUND' },
        }),
      } as never,
      realControlled as never,
      { logInfo: jest.fn() } as never,
      new RealOrderPilotSafetyService(config() as never),
    );

    await expect(
      service.execute('account-1', 'order-1', {
        pilotRunId: 'run-1',
        confirmRealOrderPilot: true,
        confirmationPhrase: 'I_UNDERSTAND_THIS_CREATES_ONE_REAL_BLING_ORDER',
        force: false,
      }),
    ).rejects.toBeInstanceOf(RealOrderPilotOrderNotReadyError);
    expect(realControlled.executeRealStep).not.toHaveBeenCalled();
  });

  it('blocks real execution when required routing is ambiguous', async () => {
    const realControlled = { executeRealStep: jest.fn() };
    const service = new RealOrderPilotExecutionService(
      config({
        realOrderPilotEnabled: true,
        realOrderPilotAllowBlingWrite: true,
        blingRealSyncEnabled: true,
        realControlledEnabled: true,
        realOrderPilotBlockExecutionByDefault: false,
      }) as never,
      { pilotRun: { findUnique: jest.fn().mockResolvedValue(realControlledRun()) } } as never,
      { getByMagazordOrderId: jest.fn().mockResolvedValue({ id: 'order-map-1' }) } as never,
      { listByOrder: jest.fn().mockResolvedValue([{ id: 'item-1', sku: 'SKU-1' }]) } as never,
      {
        getReadiness: jest.fn().mockResolvedValue({
          blockers: ['ORDER_ROUTING_AMBIGUOUS'],
          warnings: [],
          routing: { routingRequired: true, routingStatus: 'AMBIGUOUS' },
        }),
      } as never,
      realControlled as never,
      { logInfo: jest.fn() } as never,
      new RealOrderPilotSafetyService(config() as never),
    );

    await expect(
      service.execute('account-1', 'order-1', {
        pilotRunId: 'run-1',
        confirmRealOrderPilot: true,
        confirmationPhrase: 'I_UNDERSTAND_THIS_CREATES_ONE_REAL_BLING_ORDER',
        force: false,
      }),
    ).rejects.toBeInstanceOf(RealOrderPilotOrderNotReadyError);
    expect(realControlled.executeRealStep).not.toHaveBeenCalled();
  });
});

function config(overrides: Record<string, unknown> = {}) {
  return {
    realOrderPilotEnabled: false,
    realOrderPilotAdminEndpointsEnabled: true,
    realOrderPilotRequireBackup: true,
    realOrderPilotRequireBlingOAuth: true,
    realOrderPilotRequireMagazordConnection: true,
    realOrderPilotRequireProductMappings: true,
    realOrderPilotRequireDryRun: true,
    realOrderPilotRequireRealControlledRun: true,
    realOrderPilotRequireConfirmation: true,
    realOrderPilotConfirmationPhrase: 'I_UNDERSTAND_THIS_CREATES_ONE_REAL_BLING_ORDER',
    realOrderPilotMaxOrders: 1,
    realOrderPilotMaxItems: 20,
    realOrderPilotAllowedAccountSlugs: [],
    realOrderPilotAllowedMagazordOrderIds: [],
    realOrderPilotAllowedSkus: [],
    realOrderPilotBlockExecutionByDefault: true,
    realOrderPilotAllowMagazordRead: false,
    realOrderPilotAllowBlingWrite: false,
    blingRealSyncEnabled: false,
    realControlledEnabled: false,
    realControlledConfirmationPhrase: 'I_UNDERSTAND_THIS_EXECUTES_REAL_CONTROLLED_SYNC',
    ...overrides,
  };
}

function realControlledRun() {
  return {
    id: 'run-1',
    mode: 'REAL_CONTROLLED',
    steps: [
      {
        stepKey: 'DRY_RUN_ORDER_TO_BLING',
        status: 'PASSED',
        dryRunResult: { status: 'PASSED' },
      },
    ],
  };
}
