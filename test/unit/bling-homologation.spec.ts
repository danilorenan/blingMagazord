import { AppConfigService } from '../../src/config/app-config.service';
import { IntegrationAccountService } from '../../src/domain/accounts/integration-account.service';
import { BlingAuthService } from '../../src/integrations/bling/auth/bling-auth.service';
import {
  BlingHomologationGuardCheckQuerySchema,
  BlingRealWriteConfirmationSchema,
} from '../../src/integrations/bling/homologation/bling-homologation.schemas';
import { BlingHomologationService } from '../../src/integrations/bling/homologation/bling-homologation.service';
import { REAL_BLING_WRITE_CONFIRMATION_PHRASE } from '../../src/integrations/bling/homologation/bling-homologation.types';
import { BlingRealOperationGuardService } from '../../src/integrations/bling/homologation/bling-real-operation-guard.service';

describe('Bling controlled homologation', () => {
  it('blocks real read/write by default and reports safe guard status', async () => {
    const guard = guardService(config({}) as unknown as AppConfigService);

    await expect(guard.assertRealReadAllowed('account-1', 'read')).rejects.toThrow(
      'Real Bling read is disabled',
    );
    await expect(
      guard.assertRealWriteAllowed('account-1', confirmation('mag-order-1')),
    ).rejects.toThrow('Real Bling sync is disabled');

    const status = await guard.getGuardStatus('account-1', {
      operation: 'WRITE',
      magazordOrderId: 'mag-order-1',
    });
    expect(status.blockers).toContain('BLING_REAL_SYNC_DISABLED');
    expect(status.blockers).toContain('ORDER_NOT_ALLOWLISTED');
    expectNoSecrets(status);
  });

  it('enforces account, order, sku, OAuth and confirmation rules', async () => {
    const guard = guardService(
      config({
        realReadEnabled: true,
        realSyncEnabled: true,
        allowedAccountSlugs: ['store-one'],
        allowedOrderIds: ['mag-order-1'],
        allowedSkus: ['SKU-001'],
      }) as unknown as AppConfigService,
    );

    await expect(
      guard.assertRealWriteAllowed('account-1', {
        ...confirmation('mag-order-2'),
        sku: 'SKU-001',
      }),
    ).rejects.toThrow('Order is not allowlisted');
    await expect(
      guard.assertRealWriteAllowed('account-1', {
        ...confirmation('mag-order-1'),
        sku: 'SKU-002',
      }),
    ).rejects.toThrow('SKU is not allowlisted');
    await expect(
      guard.assertRealWriteAllowed('account-1', {
        ...confirmation('mag-order-1'),
        sku: 'SKU-001',
        confirmationPhrase: 'WRONG',
      }),
    ).rejects.toThrow('Explicit confirmation is required');
    await expect(
      guard.assertRealWriteAllowed('account-1', {
        ...confirmation('mag-order-1'),
        sku: 'SKU-001',
      }),
    ).resolves.toBeUndefined();
  });

  it('validates schemas and rejects sensitive payloads', () => {
    expect(BlingRealWriteConfirmationSchema.parse(confirmation('mag-order-1'))).toMatchObject({
      confirmRealBlingWrite: true,
      force: false,
    });
    expect(() => BlingRealWriteConfirmationSchema.parse({ force: false })).toThrow();
    expect(() =>
      BlingRealWriteConfirmationSchema.parse({
        ...confirmation('mag-order-1'),
        authorization: 'Bearer secret',
      }),
    ).toThrow();
    expect(BlingHomologationGuardCheckQuerySchema.parse({ operation: 'WRITE' })).toMatchObject({
      operation: 'WRITE',
    });
  });

  it('dry-run-full aggregates readiness without real Bling calls', async () => {
    const { service, mocks } = homologationService();
    const result = await service.dryRunOrderToBling('account-1', 'mag-order-1');

    expect(JSON.stringify(result)).toContain('"writesPerformed":false');
    expect(mocks.orderSync.syncOrderToBling).not.toHaveBeenCalled();
    expectNoSecrets(result);
  });

  it('real sync wrapper calls guard before sync and logs safely', async () => {
    const { service, mocks } = homologationService();
    await service.runRealOrderSync('account-1', 'mag-order-1', confirmation('mag-order-1'));

    expect(mocks.guard.assertRealWriteAllowed.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.orderSync.syncOrderToBling.mock.invocationCallOrder[0],
    );
    expect(mocks.syncLogs.logSuccess).toHaveBeenCalled();
  });

  it('real invoice read wrappers are guarded and redact XML', async () => {
    const { service, mocks } = homologationService();
    const invoice = await service.runRealInvoiceLookup('account-1', 'bling-inv-1');
    const list = await service.runRealInvoicesSafeList('account-1', { limit: 10 });

    expect(mocks.guard.assertRealReadAllowed).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(invoice)).not.toContain('<nfeProc>');
    expect(JSON.stringify(list)).not.toContain('<nfeProc>');
    expect(JSON.stringify(list)).toContain('"limit":5');
  });

  it('report contains OAuth, guard and no secrets', async () => {
    const { service } = homologationService();
    const report = await service.generateBlingHomologationReport('account-1', 'mag-order-1');

    expect(report).toMatchObject({
      accountId: 'account-1',
      nextRecommendedAction: expect.any(String),
    });
    expect(report.lastInvoicePollingRuns).toHaveLength(1);
    expectNoSecrets(report);
  });
});

function guardService(configValue: AppConfigService, authorized = true) {
  return new BlingRealOperationGuardService(
    configValue,
    {
      getAccountById: jest.fn().mockResolvedValue(account()),
    } as unknown as IntegrationAccountService,
    {
      getAuthStatus: jest.fn().mockResolvedValue({ authorized }),
    } as unknown as BlingAuthService,
  );
}

function homologationService() {
  const mocks = {
    guard: {
      getGuardStatus: jest.fn().mockResolvedValue({
        blocked: true,
        blockers: ['BLING_REAL_SYNC_DISABLED', 'CONFIRMATION_REQUIRED'],
        warnings: [],
      }),
      assertRealWriteAllowed: jest.fn().mockResolvedValue(undefined),
      assertRealReadAllowed: jest.fn().mockResolvedValue(undefined),
    },
    orderSync: {
      dryRunSyncOrderToBling: jest.fn().mockResolvedValue({
        ready: true,
        blockers: [],
        payloadPreview: { numeroLoja: 'MAGAZORD-mag-order-1' },
      }),
      syncOrderToBling: jest.fn().mockResolvedValue({ action: 'CREATED', status: 'SYNCED' }),
    },
    syncLogs: { logSuccess: jest.fn().mockResolvedValue({ id: 'log-1' }) },
    invoices: {
      getInvoiceById: jest
        .fn()
        .mockResolvedValue({ id: 'bling-inv-1', xml: '<nfeProc>secret</nfeProc>' }),
      listInvoices: jest
        .fn()
        .mockResolvedValue([{ id: 'bling-inv-1', xml: '<nfeProc>secret</nfeProc>' }]),
      listInvoicesUpdatedAfter: jest.fn(),
    },
  };
  const service = new BlingHomologationService(
    config({ maxInvoices: 5 }) as unknown as AppConfigService,
    {
      getAccountById: jest.fn().mockResolvedValue(account()),
      validateAccountReadiness: jest
        .fn()
        .mockResolvedValue({ readyForBlingAuth: true, warnings: [] }),
    } as never,
    { getAuthStatus: jest.fn().mockResolvedValue({ authorized: true }) } as never,
    { getValidAccessToken: jest.fn().mockResolvedValue('token') } as never,
    { createApiClient: jest.fn() } as never,
    mocks.guard as never,
    { getOrderReadiness: jest.fn().mockResolvedValue({ ready: true }) } as never,
    mocks.orderSync as never,
    { getInvoiceReadiness: jest.fn().mockResolvedValue({ ready: true }) } as never,
    mocks.invoices as never,
    mocks.syncLogs as never,
    { findByEntity: jest.fn().mockResolvedValue([{ id: 'attempt-1' }]) } as never,
    {
      syncLog: { findFirst: jest.fn().mockResolvedValue({ id: 'sync-log-1' }) },
      pollingRun: { findMany: jest.fn().mockResolvedValue([{ id: 'poll-run-1' }]) },
    } as never,
  );
  return { service, mocks };
}

function config(overrides: {
  realReadEnabled?: boolean;
  realSyncEnabled?: boolean;
  allowedAccountSlugs?: string[];
  allowedOrderIds?: string[];
  allowedOrderReferences?: string[];
  allowedSkus?: string[];
  maxInvoices?: number;
}) {
  return {
    blingRealReadEnabled: overrides.realReadEnabled ?? false,
    blingRealSyncEnabled: overrides.realSyncEnabled ?? false,
    blingRealSyncRequireConfirmation: true,
    blingRealAllowedAccountSlugs: overrides.allowedAccountSlugs ?? [],
    blingRealAllowedOrderIds: overrides.allowedOrderIds ?? [],
    blingRealAllowedOrderReferences: overrides.allowedOrderReferences ?? [],
    blingRealAllowedSkus: overrides.allowedSkus ?? [],
    blingHomologationMode: true,
    blingHomologationReportsEnabled: true,
    blingRealReadMaxInvoicesPerRun: overrides.maxInvoices ?? 5,
    blingInvoicePollingPageSize: 50,
    blingHomologationTestConnectionPath: '/produtos',
    blingRealRequestTimeoutMs: 30_000,
  };
}

function account() {
  return { id: 'account-1', slug: 'store-one', active: true };
}

function confirmation(magazordOrderId: string) {
  return {
    confirmRealBlingWrite: true,
    confirmationPhrase: REAL_BLING_WRITE_CONFIRMATION_PHRASE,
    magazordOrderId,
    force: false,
  } as const;
}

function expectNoSecrets(value: unknown): void {
  const serialized = JSON.stringify(value);
  expect(serialized).not.toContain('Authorization');
  expect(serialized).not.toContain('Bearer');
  expect(serialized).not.toContain('access_token');
  expect(serialized).not.toContain('refresh_token');
  expect(serialized).not.toContain('client_secret');
  expect(serialized).not.toContain('encrypted token');
  expect(serialized).not.toContain('encrypted secret');
}
