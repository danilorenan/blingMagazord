import { FirstRealOrderWizardSession } from '@prisma/client';
import { FirstRealOrderWizardAdminController } from '../../src/admin/first-real-order-wizard-admin.controller';
import { FirstRealOrderWizardRealExecutionBlockedError } from '../../src/first-real-order-wizard/first-real-order-wizard.errors';
import { FirstRealOrderExecutionFlowService } from '../../src/first-real-order-wizard/services/first-real-order-execution-flow.service';
import { FirstRealOrderSafetyService } from '../../src/first-real-order-wizard/services/first-real-order-safety.service';
import { FirstRealOrderSessionService } from '../../src/first-real-order-wizard/services/first-real-order-session.service';
import { FirstRealOrderSkuMappingService } from '../../src/first-real-order-wizard/services/first-real-order-sku-mapping.service';
import { FirstRealOrderWizardStatusService } from '../../src/first-real-order-wizard/services/first-real-order-wizard-status.service';
import { RealControlledChecklistService } from '../../src/real-controlled-enablement/services/real-controlled-checklist.service';
import {
  normalizeRealControlledChecklistBlockers,
  RealControlledExecutionService,
} from '../../src/real-controlled-enablement/services/real-controlled-execution.service';
import { RealControlledSafetyService } from '../../src/real-controlled-enablement/services/real-controlled-safety.service';
import { RealOrderPilotExecutionService } from '../../src/real-order-pilot/services/real-order-pilot-execution.service';
import { RealOrderPilotSafetyService } from '../../src/real-order-pilot/services/real-order-pilot-safety.service';
import { RealPilotGuardService } from '../../src/real-pilot/services/real-pilot-guard.service';
import { RealPilotStepService } from '../../src/real-pilot/services/real-pilot-step.service';
import { RealPilotService } from '../../src/real-pilot/services/real-pilot.service';

describe('First real order wizard', () => {
  it('status is blocked by default and safe', async () => {
    const safety = new FirstRealOrderSafetyService(config() as never);
    const service = new FirstRealOrderWizardStatusService(
      config() as never,
      { integrationAccount: { findFirst: jest.fn().mockResolvedValue(null) } } as never,
      safety,
    );
    const result = await service.getStatus();
    const serialized = JSON.stringify(result);
    expect(serialized).toContain('FIRST_REAL_ORDER_WIZARD_DISABLED');
    expect(serialized).not.toContain('access_token');
    expect(serialized).not.toContain('ENCRYPTION_KEY');
  });

  it('sanitizes manual preview PII and detects SKUs', () => {
    const safety = new FirstRealOrderSafetyService(config() as never);
    const preview = safety.sanitizeOrderPreview(rawOrder());
    const serialized = JSON.stringify(preview);
    expect(serialized).toContain('SKU_PILOTO');
    expect(serialized).not.toContain('12345678901');
    expect(serialized).not.toContain('cliente@example.com');
    expect(serialized).not.toContain('11999999999');
  });

  it('creates a session without calling external services', async () => {
    const db = {
      integrationAccount: {
        findUnique: jest.fn().mockResolvedValue({ id: 'account-1', slug: 'loja', active: true }),
      },
      firstRealOrderWizardSession: { create: jest.fn().mockResolvedValue(session()) },
    };
    const selection = { previewOrder: jest.fn() };
    const service = new FirstRealOrderSessionService(
      config() as never,
      db as never,
      selection as never,
      new FirstRealOrderSafetyService(config() as never),
    );
    const result = await service.createSession({
      accountId: '00000000-0000-4000-8000-000000000001',
      magazordOrderId: 'MAGAZORD_ORDER_ID_PILOTO',
      allowedSkus: ['SKU_PILOTO'],
    });
    expect(JSON.stringify(result)).toContain('WAITING_FOR_ORDER_SELECTION');
    expect(selection.previewOrder).not.toHaveBeenCalled();
  });

  it('SKU checklist reports missing mapping', async () => {
    const service = new FirstRealOrderSkuMappingService(
      {
        productMapping: { findMany: jest.fn().mockResolvedValue([]) },
        productVariationMapping: { findMany: jest.fn().mockResolvedValue([]) },
      } as never,
      {
        getRawSession: jest.fn().mockResolvedValue({
          ...session(),
          detectedSkus: ['SKU_PILOTO'],
          allowedSkus: ['SKU_PILOTO'],
        }),
      } as never,
      new FirstRealOrderSafetyService(config() as never),
    );
    const result = await service.getChecklist('session-1');
    expect(JSON.stringify(result)).toContain('SKU_PILOTO');
    expect((result as { readyForPrepareLocal: boolean }).readyForPrepareLocal).toBe(false);
  });

  it('execute one real order is blocked before delegation by default', async () => {
    const realOrderExecution = { execute: jest.fn() };
    const service = new FirstRealOrderExecutionFlowService(
      config() as never,
      { getRawSession: jest.fn().mockResolvedValue(session()), updateSession: jest.fn() } as never,
      realOrderExecution as never,
      { freeze: jest.fn(), abort: jest.fn() } as never,
      new FirstRealOrderSafetyService(config() as never),
    );
    await expect(
      service.executeOneRealOrder('session-1', {
        confirmRealOrderPilot: true,
        confirmationPhrase: 'I_UNDERSTAND_THIS_CREATES_ONE_REAL_BLING_ORDER',
        force: false,
      }),
    ).rejects.toBeInstanceOf(FirstRealOrderWizardRealExecutionBlockedError);
    expect(realOrderExecution.execute).not.toHaveBeenCalled();
  });

  it('execute one real order uses the promoted PilotRun checklist and does not block on passed production readiness', async () => {
    const promotedRun = realControlledPromotedRun();
    const sourceRun = realControlledSourceRun();
    const realControlledConfig = config({
      firstRealOrderWizardEnabled: true,
      firstRealOrderWizardBlockRealExecutionByDefault: false,
      realPilotEnabled: true,
      realOrderPilotEnabled: true,
      realOrderPilotAllowBlingWrite: true,
      realOrderPilotBlockExecutionByDefault: false,
      blingRealSyncEnabled: true,
      realControlledEnabled: true,
      realControlledBlockOrderRealSyncByDefault: false,
      realControlledMaxSkus: 3,
      realControlledMaxOrders: 1,
      realControlledMaxInvoices: 1,
      realControlledMaxFiscalEvents: 1,
      realControlledRequireConfirmation: true,
      realControlledConfirmationPhrase: 'I_UNDERSTAND_THIS_EXECUTES_REAL_CONTROLLED_SYNC',
    });
    const db = {
      pilotRun: {
        findUnique: jest.fn().mockImplementation(({ where }: { where: { id: string } }) => {
          if (where.id === promotedRun.id) return Promise.resolve(promotedRun);
          if (where.id === sourceRun.id) return Promise.resolve(sourceRun);
          return Promise.resolve(null);
        }),
      },
      pilotRunStep: {
        update: jest.fn().mockResolvedValue({}),
      },
    };
    const checklistDb = {
      pilotRun: {
        findUnique: jest.fn().mockImplementation(({ where }: { where: { id: string } }) => {
          if (where.id === promotedRun.id) return Promise.resolve(promotedRun);
          if (where.id === sourceRun.id) return Promise.resolve(sourceRun);
          return Promise.resolve(null);
        }),
      },
    };
    const checklist = new RealControlledChecklistService(
      checklistDb as never,
      {
        getAuthStatus: jest.fn().mockResolvedValue({
          authorized: true,
          hasAccessToken: true,
          hasRefreshToken: true,
        }),
      } as never,
      {
        validateMagazordReadiness: jest.fn().mockResolvedValue({ ready: true, missing: [] }),
      } as never,
      { getStatus: jest.fn().mockResolvedValue({ lastBackupAgeHours: 1, blockers: [] }) } as never,
      {
        getReport: jest.fn().mockResolvedValue({
          overallStatus: 'READY_WITH_WARNINGS',
          summary: { pass: 10, warning: 1, fail: 0, skipped: 0, critical: 0 },
          blockers: [],
          warnings: ['manual migration check'],
        }),
      } as never,
      { getAlerts: jest.fn().mockResolvedValue([]) } as never,
      {
        getAccountReport: jest.fn().mockResolvedValue({
          overallStatus: 'READY',
          summary: { fail: 0, critical: 0 },
          blockers: [],
        }),
      } as never,
      { getDefinition: jest.fn().mockReturnValue({}) } as never,
      new RealControlledSafetyService(realControlledConfig as never),
    );
    const blingHomologation = {
      runRealOrderSync: jest.fn().mockResolvedValue({
        writesPerformed: true,
        result: {
          blingOrderId: 'BLING_ORDER_ID_RESULTANTE',
          numeroLoja: 'MAGAZORD-0012605146661',
        },
      }),
    };
    const realPilotAccounts = {
      getAccountById: jest.fn().mockResolvedValue({
        slug: 'loja-real-oauth',
        active: true,
      }),
    };
    const realPilotBackups = {
      getStatus: jest.fn().mockResolvedValue({ lastBackupAgeHours: 1, blockers: [] }),
    };
    const realPilot = new RealPilotService(
      db as never,
      new RealPilotStepService(),
      new RealPilotGuardService(
        realControlledConfig as never,
        realPilotAccounts as never,
        realPilotBackups as never,
      ),
      { run: jest.fn() } as never,
      { generate: jest.fn() } as never,
      blingHomologation as never,
      { dryRunSyncInvoiceToMagazord: jest.fn() } as never,
      {
        getAccountReport: jest.fn().mockResolvedValue({
          overallStatus: 'READY',
          summary: { fail: 0, critical: 0 },
          blockers: [],
        }),
      } as never,
      { logInfo: jest.fn().mockResolvedValue(undefined) } as never,
    );
    const realControlled = new RealControlledExecutionService(
      realControlledConfig as never,
      db as never,
      realPilot,
      checklist,
      new RealControlledSafetyService(realControlledConfig as never),
      { logInfo: jest.fn().mockResolvedValue(undefined) } as never,
    );
    const realOrderExecution = new RealOrderPilotExecutionService(
      realControlledConfig as never,
      {
        pilotRun: {
          findUnique: jest.fn().mockResolvedValue(promotedRun),
        },
      } as never,
      {
        getByMagazordOrderId: jest
          .fn()
          .mockResolvedValue({ id: 'order-map-1', blingOrderId: null }),
      } as never,
      {
        listByOrder: jest.fn().mockResolvedValue([
          { id: 'item-1', sku: '57078117-25-MARI' },
          { id: 'item-2', sku: '57104002-25-PRET' },
          { id: 'item-3', sku: '60026155-25-AZUL' },
        ]),
      } as never,
      {
        getReadiness: jest.fn().mockResolvedValue({
          readyForRealExecution: true,
          blockers: [],
          warnings: ['CUSTOMER_DOCUMENT_MISSING', 'PAYMENT_NOT_PREPARED_IN_MAPPING'],
        }),
      } as never,
      realControlled,
      { logInfo: jest.fn().mockResolvedValue(undefined) } as never,
      new RealOrderPilotSafetyService(realControlledConfig as never),
    );
    const sessions = {
      getRawSession: jest.fn().mockResolvedValue({
        ...session(),
        accountId: 'dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66',
        accountSlug: 'loja-real-oauth',
        magazordOrderId: '0012605146661',
        pilotRunId: promotedRun.id,
        dryRunAt: new Date(),
        promotedAt: new Date(),
        status: 'PROMOTED_REAL_CONTROLLED',
        mode: 'ASSISTED_REAL_CONTROLLED',
      }),
      updateSession: jest.fn().mockResolvedValue(undefined),
    };
    const service = new FirstRealOrderExecutionFlowService(
      realControlledConfig as never,
      sessions as never,
      realOrderExecution,
      realControlled,
      new FirstRealOrderSafetyService(realControlledConfig as never),
    );
    const controller = new FirstRealOrderWizardAdminController(
      realControlledConfig as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      service,
      {} as never,
    );

    const publicChecklist = (await checklist.getChecklist(promotedRun.id)) as {
      ready: boolean;
      blockers: string[];
      checks: { id: string; passed: boolean }[];
    };
    expect(publicChecklist.ready).toBe(true);
    expect(publicChecklist.blockers).toEqual([]);
    expect(
      publicChecklist.checks.find((check) => check.id === 'PRODUCTION_READINESS_OK')?.passed,
    ).toBe(true);
    const observedExecutionGuard: {
      pilotRunId?: string;
      checklist?: {
        ready?: boolean;
        blockers?: string[];
        checks?: { id: string; passed: boolean; severity?: string }[];
      };
      normalizedBlockers?: string[];
    } = {};
    const realChecklistGetChecklist = checklist.getChecklist.bind(checklist);
    jest.spyOn(checklist, 'getChecklist').mockImplementation(async (pilotRunId: string) => {
      const result = await realChecklistGetChecklist(pilotRunId);
      const observedChecklist = result as {
        ready?: boolean;
        blockers?: string[];
        checks?: { id: string; passed: boolean; severity?: string }[];
      };
      observedExecutionGuard.pilotRunId = pilotRunId;
      observedExecutionGuard.checklist = observedChecklist;
      observedExecutionGuard.normalizedBlockers =
        normalizeRealControlledChecklistBlockers(observedChecklist);
      return result;
    });

    await expect(
      controller.executeOneRealOrder(
        { sessionId: '9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3' },
        {
          confirmRealExecution: true,
          realOrderPilotConfirmationPhrase: 'I_UNDERSTAND_THIS_CREATES_ONE_REAL_BLING_ORDER',
          confirmRealOrderPilot: true,
          confirmationPhrase: 'I_UNDERSTAND_THIS_CREATES_ONE_REAL_BLING_ORDER',
          overrideWarnings: true,
          acceptedWarnings: ['CUSTOMER_DOCUMENT_MISSING', 'PAYMENT_NOT_PREPARED_IN_MAPPING'],
          warningAcceptancePhrase: 'I_ACCEPT_CUSTOMER_PAYMENT_WARNINGS_FOR_ONE_ORDER',
          force: false,
        },
      ),
    ).resolves.toEqual(
      expect.objectContaining({
        result: expect.objectContaining({ status: 'PASSED' }),
      }),
    );
    expect(blingHomologation.runRealOrderSync).toHaveBeenCalledWith(
      'dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66',
      '0012605146661',
      expect.objectContaining({
        confirmRealBlingWrite: true,
        confirmationPhrase: 'I_UNDERSTAND_THIS_WRITES_TO_BLING',
        force: false,
      }),
    );
    expect(db.pilotRunStep.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          pilotRunId_stepKey: {
            pilotRunId: promotedRun.id,
            stepKey: 'REAL_SYNC_ORDER_TO_BLING',
          },
        },
        data: expect.objectContaining({ status: 'PASSED' }),
      }),
    );
    expect(observedExecutionGuard).toEqual(
      expect.objectContaining({
        pilotRunId: promotedRun.id,
        normalizedBlockers: [],
        checklist: expect.objectContaining({
          ready: true,
          blockers: [],
        }),
      }),
    );
    expect(
      observedExecutionGuard.checklist?.checks?.find(
        (check) => check.id === 'PRODUCTION_READINESS_OK',
      )?.passed,
    ).toBe(true);
  });
});

function session(): FirstRealOrderWizardSession {
  return {
    id: 'session-1',
    accountId: 'account-1',
    accountSlug: 'loja',
    magazordOrderId: 'MAGAZORD_ORDER_ID_PILOTO',
    pilotRunId: null,
    status: 'WAITING_FOR_ORDER_SELECTION',
    mode: 'ASSISTED_DRY_RUN',
    allowedSkus: ['SKU_PILOTO'],
    detectedSkus: [],
    checklist: null,
    lastPreviewAt: null,
    preparedAt: null,
    dryRunAt: null,
    promotedAt: null,
    realExecutedAt: null,
    manualVerifiedAt: null,
    finalReport: null,
    blockers: null,
    warnings: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

function rawOrder() {
  return {
    id: 'MAGAZORD_ORDER_ID_PILOTO',
    cliente: {
      nome: 'Cliente Teste',
      documento: '12345678901',
      email: 'cliente@example.com',
      telefone: '11999999999',
    },
    itens: [{ sku: 'SKU_PILOTO', quantidade: 1, valorUnitario: 99.9 }],
    valorTotal: 99.9,
  };
}

function config(overrides: Record<string, unknown> = {}) {
  return {
    firstRealOrderWizardEnabled: false,
    firstRealOrderWizardAdminEndpointsEnabled: true,
    firstRealOrderWizardRequireBackup: true,
    firstRealOrderWizardRequireBlingOAuth: true,
    firstRealOrderWizardRequireMagazordConnection: true,
    firstRealOrderWizardRequireSkuMapping: true,
    firstRealOrderWizardRequireDryRun: true,
    firstRealOrderWizardRequireRealControlled: true,
    firstRealOrderWizardRequireManualVerify: true,
    firstRealOrderWizardMaxOrders: 1,
    firstRealOrderWizardMaxItems: 20,
    firstRealOrderWizardAllowedAccountSlugs: [],
    firstRealOrderWizardAllowedMagazordOrderIds: [],
    firstRealOrderWizardAllowedSkus: [],
    firstRealOrderWizardBlockRealExecutionByDefault: true,
    realOrderPilotEnabled: false,
    realOrderPilotAllowBlingWrite: false,
    realOrderPilotMaxOrders: 1,
    realOrderPilotMaxItems: 20,
    realOrderPilotAllowedAccountSlugs: [],
    realOrderPilotAllowedMagazordOrderIds: [],
    realOrderPilotAllowedSkus: [],
    realOrderPilotRequireConfirmation: true,
    realControlledEnabled: false,
    realControlledMaxSkus: 1,
    realControlledMaxOrders: 1,
    realControlledMaxInvoices: 1,
    realControlledMaxFiscalEvents: 1,
    realControlledRequireConfirmation: true,
    realControlledConfirmationPhrase: 'I_UNDERSTAND_THIS_EXECUTES_REAL_CONTROLLED_SYNC',
    realControlledBlockOrderRealSyncByDefault: true,
    realOrderPilotBlockExecutionByDefault: true,
    blingRealSyncEnabled: false,
    realOrderPilotConfirmationPhrase: 'I_UNDERSTAND_THIS_CREATES_ONE_REAL_BLING_ORDER',
    ...overrides,
  };
}

function realControlledSourceRun() {
  return {
    id: 'cddc5388-3d67-4898-815c-4e29122d7cbd',
    accountId: 'dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66',
    accountSlug: 'loja-real-oauth',
    account: { slug: 'loja-real-oauth', active: true },
    mode: 'DRY_RUN_ONLY',
    status: 'READY',
    allowedSkus: ['57078117-25-MARI', '57104002-25-PRET', '60026155-25-AZUL'],
    allowedMagazordOrderIds: ['0012605146661'],
    allowedBlingInvoiceIds: [],
    allowedAccessKeys: [],
    preflightSnapshot: { dryRun: true },
    steps: [
      {
        stepKey: 'DRY_RUN_ORDER_TO_BLING',
        stepOrder: 9,
        status: 'PASSED',
        dryRunResult: { status: 'PASSED' },
      },
    ],
  };
}

function realControlledPromotedRun() {
  return {
    ...realControlledSourceRun(),
    id: '45cbbffe-490c-48e8-bc82-92788f362b81',
    mode: 'REAL_CONTROLLED',
    preflightSnapshot: { sourceDryRunPilotRunId: 'cddc5388-3d67-4898-815c-4e29122d7cbd' },
    steps: [
      { stepKey: 'PRECHECK_ADMIN_AUTH', stepOrder: 1, status: 'READY', dryRunResult: null },
      { stepKey: 'PRECHECK_BACKUP', stepOrder: 2, status: 'PENDING', dryRunResult: null },
      { stepKey: 'DRY_RUN_CATALOG', stepOrder: 7, status: 'PENDING', dryRunResult: null },
      { stepKey: 'REAL_SYNC_CATALOG', stepOrder: 8, status: 'PENDING', dryRunResult: null },
      {
        stepKey: 'DRY_RUN_ORDER_TO_BLING',
        stepOrder: 9,
        status: 'PASSED',
        dryRunResult: { status: 'PASSED' },
      },
      {
        stepKey: 'REAL_SYNC_ORDER_TO_BLING',
        stepOrder: 10,
        status: 'PENDING',
        dryRunResult: null,
      },
    ],
  };
}
