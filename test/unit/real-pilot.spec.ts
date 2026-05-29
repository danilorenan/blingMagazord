import { RealPilotGuardService } from '../../src/real-pilot/services/real-pilot-guard.service';
import { RealPilotStepService } from '../../src/real-pilot/services/real-pilot-step.service';
import { RealPilotService } from '../../src/real-pilot/services/real-pilot.service';
import {
  RealPilotConfirmationRequiredError,
  RealPilotDisabledError,
  RealPilotDryRunRequiredError,
  RealPilotGuardBlockedError,
  RealPilotStepOutOfOrderError,
} from '../../src/real-pilot/real-pilot.errors';

function config(overrides: Record<string, unknown> = {}) {
  return {
    realPilotEnabled: false,
    realPilotAdminEndpointsEnabled: true,
    realPilotRequireAdminAuth: true,
    adminAuthEnabled: false,
    realPilotRequireAccountAllowlist: true,
    realPilotAllowedAccountSlugs: ['test-account'],
    realPilotAllowedSkus: ['SKU-1'],
    realPilotAllowedMagazordOrderIds: ['mag-order-1'],
    realPilotAllowedBlingInvoiceIds: ['bling-inv-1'],
    realPilotAllowedAccessKeys: ['351'],
    realPilotRequireStepConfirmation: true,
    realPilotConfirmationPhrase: 'I_UNDERSTAND_THIS_IS_A_REAL_PILOT',
    realPilotRequireRecentBackup: true,
    realPilotMaxBackupAgeHours: 24,
    realPilotRequireDryRunBeforeWrite: true,
    realPilotMaxProducts: 3,
    realPilotMaxOrders: 1,
    realPilotMaxInvoices: 1,
    realPilotMaxFiscalEvents: 1,
    realPilotAllowRealMagazordWrite: false,
    realPilotAllowRealBlingWrite: false,
    realPilotAllowRealBlingRead: false,
    realPilotAllowRealMagazordRead: false,
    ...overrides,
  };
}

describe('RealPilotGuardService', () => {
  it('blocks execution when pilot is disabled', () => {
    const service = new RealPilotGuardService(config() as never, {} as never, {} as never);

    expect(() => {
      service.assertPilotEnabled();
    }).toThrow(RealPilotDisabledError);
  });

  it('blocks account and entity outside allowlists', async () => {
    const accounts = { getAccountById: jest.fn().mockResolvedValue({ slug: 'other' }) };
    const service = new RealPilotGuardService(
      config({ realPilotEnabled: true }) as never,
      accounts as never,
      {} as never,
    );

    await expect(service.assertAccountAllowed('account-1')).rejects.toThrow(
      RealPilotGuardBlockedError,
    );
    expect(() => {
      service.assertSkuAllowed('SKU-2');
    }).toThrow(RealPilotGuardBlockedError);
    expect(() => {
      service.assertMagazordOrderAllowed('mag-order-2');
    }).toThrow(RealPilotGuardBlockedError);
    expect(() => {
      service.assertBlingInvoiceAllowed('bling-inv-2');
    }).toThrow(RealPilotGuardBlockedError);
    expect(() => {
      service.assertAccessKeyAllowed('999');
    }).toThrow(RealPilotGuardBlockedError);
  });

  it('requires confirmation and previous dry-run', () => {
    const service = new RealPilotGuardService(
      config({ realPilotEnabled: true }) as never,
      {} as never,
      {} as never,
    );

    expect(() => {
      service.assertConfirmation({});
    }).toThrow(RealPilotConfirmationRequiredError);
    expect(() => {
      service.assertConfirmation({
        confirmRealPilot: true,
        confirmationPhrase: 'I_UNDERSTAND_THIS_IS_A_REAL_PILOT',
      });
    }).not.toThrow();
    expect(() => {
      service.assertDryRunCompleted(false);
    }).toThrow(RealPilotDryRunRequiredError);
  });

  it('blocks when recent backup is required and missing', async () => {
    const backups = {
      getStatus: jest.fn().mockResolvedValue({
        blockers: [],
        lastBackupAgeHours: null,
      }),
    };
    const service = new RealPilotGuardService(
      config({ realPilotEnabled: true }) as never,
      {} as never,
      backups as never,
    );

    await expect(service.assertRecentBackup()).rejects.toThrow(RealPilotGuardBlockedError);
  });
});

describe('RealPilotStepService', () => {
  it('returns the default controlled pilot checklist', () => {
    const steps = new RealPilotStepService().getDefinitions();

    expect(steps).toHaveLength(20);
    expect(steps.find((step) => step.stepKey === 'REAL_SYNC_ORDER_TO_BLING')?.dryRunStepKey).toBe(
      'DRY_RUN_ORDER_TO_BLING',
    );
  });
});

describe('RealPilotService', () => {
  it('creates a run with persisted default steps and safe data', async () => {
    interface PilotRunCreateMockInput {
      data: {
        accountId: string;
        name: string;
        status: string;
        mode: string;
        allowedSkus: string[];
        allowedMagazordOrderIds: string[];
        allowedBlingInvoiceIds: string[];
        allowedAccessKeys: string[];
        steps: {
          create: { stepKey: string; status: string }[];
        };
      };
    }
    const db = {
      integrationAccount: {
        findUnique: jest.fn().mockResolvedValue({ id: 'account-1', slug: 'test-account' }),
      },
      pilotRun: {
        create: jest.fn().mockImplementation(({ data }: PilotRunCreateMockInput) => ({
          id: 'pilot-1',
          accountId: data.accountId,
          account: { slug: 'test-account' },
          name: data.name,
          status: data.status,
          mode: data.mode,
          allowedSkus: data.allowedSkus,
          allowedMagazordOrderIds: data.allowedMagazordOrderIds,
          allowedBlingInvoiceIds: data.allowedBlingInvoiceIds,
          allowedAccessKeys: data.allowedAccessKeys,
          startedAt: null,
          finishedAt: null,
          abortedAt: null,
          abortReason: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          steps: data.steps.create.map(
            (step: { stepKey: string; status: string }, index: number) => ({
              id: `step-${String(index)}`,
              ...step,
              lastError: null,
              result: null,
              dryRunResult: null,
            }),
          ),
        })),
      },
    };
    const service = new RealPilotService(
      db as never,
      new RealPilotStepService(),
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      { logInfo: jest.fn().mockResolvedValue(undefined) } as never,
    );

    const result = await service.createPilotRun({
      accountId: 'account-1',
      name: 'Pilot',
      mode: 'DRY_RUN_ONLY',
      allowedSkus: ['SKU-1'],
      allowedMagazordOrderIds: ['mag-order-1'],
    });

    expect(JSON.stringify(result)).not.toContain('access_token');
    expect(db.pilotRun.create).toHaveBeenCalled();
  });

  it('allows scoped order real sync when order dry-run passed and earlier catalog steps are pending', async () => {
    const blingHomologation = {
      runRealOrderSync: jest.fn().mockResolvedValue({
        status: 'PASSED',
        writesPerformed: true,
      }),
    };
    const service = new RealPilotService(
      realPilotDb(
        realControlledRunWithSteps(orderPilotSteps({ orderDryRunStatus: 'PASSED' })),
      ) as never,
      new RealPilotStepService(),
      realPilotGuard() as never,
      {} as never,
      {} as never,
      blingHomologation as never,
      {} as never,
      {} as never,
      { logInfo: jest.fn().mockResolvedValue(undefined) } as never,
    );

    await expect(
      service.executeStep('run-1', 'REAL_SYNC_ORDER_TO_BLING', {
        confirmRealPilot: true,
        confirmationPhrase: 'I_UNDERSTAND_THIS_IS_A_REAL_PILOT',
        force: false,
      }),
    ).resolves.toMatchObject({ stepKey: 'REAL_SYNC_ORDER_TO_BLING', status: 'PASSED' });
    expect(blingHomologation.runRealOrderSync).toHaveBeenCalledTimes(1);
  });

  it('keeps blocking scoped order real sync when order dry-run did not pass', async () => {
    const service = new RealPilotService(
      realPilotDb(
        realControlledRunWithSteps(orderPilotSteps({ orderDryRunStatus: 'PENDING' })),
      ) as never,
      new RealPilotStepService(),
      realPilotGuard() as never,
      {} as never,
      {} as never,
      { runRealOrderSync: jest.fn() } as never,
      {} as never,
      {} as never,
      { logInfo: jest.fn().mockResolvedValue(undefined) } as never,
    );

    await expect(
      service.executeStep('run-1', 'REAL_SYNC_ORDER_TO_BLING', {
        confirmRealPilot: true,
        confirmationPhrase: 'I_UNDERSTAND_THIS_IS_A_REAL_PILOT',
        force: false,
      }),
    ).rejects.toBeInstanceOf(RealPilotStepOutOfOrderError);
  });
});

function realPilotDb(run: Record<string, unknown>) {
  return {
    pilotRun: {
      findUnique: jest.fn().mockResolvedValue(run),
    },
    pilotRunStep: {
      update: jest.fn().mockResolvedValue(undefined),
    },
  };
}

function realPilotGuard() {
  return {
    assertPilotEnabled: jest.fn(),
    assertConfirmation: jest.fn(),
    assertDryRunCompleted: jest.fn(),
  };
}

function realControlledRunWithSteps(steps: Record<string, unknown>[]) {
  return {
    id: 'run-1',
    accountId: 'account-1',
    accountSlug: 'test-account',
    account: { slug: 'test-account' },
    name: 'Pilot',
    status: 'READY',
    mode: 'REAL_CONTROLLED',
    allowedSkus: ['SKU-1', 'SKU-2', 'SKU-3'],
    allowedMagazordOrderIds: ['mag-order-1'],
    allowedBlingInvoiceIds: [],
    allowedAccessKeys: [],
    startedAt: null,
    finishedAt: null,
    abortedAt: null,
    abortReason: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    steps,
  };
}

function orderPilotSteps(input: { orderDryRunStatus: string }) {
  return [
    step('PRECHECK_ADMIN_AUTH', 1, 'READY'),
    step('PRECHECK_BACKUP', 2, 'PENDING'),
    step('PRECHECK_PRODUCTION_READINESS', 3, 'PENDING'),
    step('PRECHECK_OBSERVABILITY', 4, 'PENDING'),
    step('PRECHECK_RECONCILIATION', 5, 'PENDING'),
    step('PRECHECK_ACCOUNT', 6, 'PENDING'),
    step('DRY_RUN_CATALOG', 7, 'PENDING'),
    step('REAL_SYNC_CATALOG', 8, 'PENDING'),
    step('DRY_RUN_ORDER_TO_BLING', 9, input.orderDryRunStatus),
    step('REAL_SYNC_ORDER_TO_BLING', 10, 'PENDING'),
  ];
}

function step(stepKey: string, stepOrder: number, status: string) {
  return {
    id: String(stepOrder),
    stepKey,
    stepOrder,
    status,
    title: stepKey,
    description: stepKey,
    requiresConfirmation: false,
    requiresManualVerification: false,
    lastError: null,
    result: null,
    dryRunResult: null,
  };
}
