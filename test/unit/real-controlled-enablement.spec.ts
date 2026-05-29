import { PilotRunMode } from '@prisma/client';
import {
  RealControlledConfirmationRequiredError,
  RealControlledDisabledError,
  RealControlledFeatureFlagBlockedError,
  RealControlledGuardBlockedError,
  RealControlledLimitExceededError,
  RealControlledUnsafeStepError,
} from '../../src/real-controlled-enablement/real-controlled.errors';
import { RealControlledChecklistService } from '../../src/real-controlled-enablement/services/real-controlled-checklist.service';
import { RealControlledExecutionGuardDebugService } from '../../src/real-controlled-enablement/services/real-controlled-execution-guard-debug.service';
import {
  normalizeRealControlledChecklistBlockers,
  RealControlledExecutionService,
} from '../../src/real-controlled-enablement/services/real-controlled-execution.service';
import { RealControlledPromotionService } from '../../src/real-controlled-enablement/services/real-controlled-promotion.service';
import { isProductionReadinessAcceptable } from '../../src/real-controlled-enablement/services/real-controlled-readiness.rules';
import { RealControlledSafetyService } from '../../src/real-controlled-enablement/services/real-controlled-safety.service';
import { RealControlledStatusService } from '../../src/real-controlled-enablement/services/real-controlled-status.service';

const config = {
  realControlledEnabled: false,
  realControlledAdminEndpointsEnabled: true,
  realControlledRequirePromotionPreview: true,
  realControlledRequireConfirmation: true,
  realControlledConfirmationPhrase: 'I_UNDERSTAND_THIS_EXECUTES_REAL_CONTROLLED_SYNC',
  realControlledMaxSkus: 1,
  realControlledMaxOrders: 1,
  realControlledMaxInvoices: 1,
  realControlledMaxFiscalEvents: 1,
  realControlledRequireExistingDryRun: true,
  realControlledRequireBackup: true,
  realControlledRequireProductionReadiness: true,
  realControlledRequireObservability: true,
  realControlledRequireReconciliation: true,
  realControlledRequireAccountAllowlist: true,
  realControlledRequireEntityAllowlist: true,
  realControlledBlockCatalogRealSyncByDefault: true,
  realControlledBlockOrderRealSyncByDefault: true,
  realControlledBlockInvoiceRealSyncByDefault: true,
  realControlledBlockFiscalEventRealSyncByDefault: true,
};

describe('RealControlledStatusService', () => {
  it('returns blocked-by-default status without secrets', () => {
    const safety: RealControlledSafetyService = new RealControlledSafetyService(config as never);
    const status = new RealControlledStatusService(config as never, safety).getStatus();
    const serialized = JSON.stringify(status);
    expect(serialized).toContain('REAL_CONTROLLED_ENABLEMENT_DISABLED');
    expect(serialized).toContain('"orders":1');
    expect(serialized).not.toContain('access_token');
    expect(serialized).not.toContain('x-admin-api-key');
  });
});

describe('RealControlledSafetyService', () => {
  it('blocks unsafe steps, wrong confirmation and bulk limits', () => {
    const safety: RealControlledSafetyService = new RealControlledSafetyService(config as never);
    expect(() => {
      safety.assertRealStepAllowed('DRY_RUN_ORDER_TO_BLING');
    }).toThrow(RealControlledUnsafeStepError);
    expect(() => {
      safety.assertConfirmation({ confirmationPhrase: 'wrong' });
    }).toThrow(RealControlledConfirmationRequiredError);
    expect(() => {
      safety.assertSingleEntityLimits({
        allowedSkus: ['SKU-1', 'SKU-2'],
        allowedMagazordOrderIds: [],
        allowedBlingInvoiceIds: [],
        allowedAccessKeys: [],
      });
    }).toThrow(RealControlledLimitExceededError);
    expect(() => {
      safety.assertCategoryFeatureFlag('REAL_SYNC_ORDER_TO_BLING');
    }).toThrow(RealControlledFeatureFlagBlockedError);
    expect(() => {
      safety.assertCategoryFeatureFlag('REAL_SYNC_CATALOG');
    }).toThrow(RealControlledFeatureFlagBlockedError);
    expect(() => {
      safety.assertCategoryFeatureFlag('REAL_SYNC_INVOICE_TO_MAGAZORD');
    }).toThrow(RealControlledFeatureFlagBlockedError);
    expect(() => {
      safety.assertCategoryFeatureFlag('OPTIONAL_FISCAL_EVENT_REAL_SYNC');
    }).toThrow(RealControlledFeatureFlagBlockedError);
  });

  it('allows one order with multiple SKUs up to configured limit for order execution', () => {
    const safety: RealControlledSafetyService = new RealControlledSafetyService({
      ...config,
      realControlledMaxSkus: 3,
    } as never);
    expect(() => {
      safety.assertSingleEntityLimits(
        {
          allowedSkus: ['SKU-1', 'SKU-2', 'SKU-3'],
          allowedMagazordOrderIds: ['ORDER-1'],
          allowedBlingInvoiceIds: [],
          allowedAccessKeys: [],
        },
        'REAL_SYNC_ORDER_TO_BLING',
      );
    }).not.toThrow();
  });
});

describe('RealControlledChecklistService', () => {
  it('keeps validating DRY_RUN_ONLY dry-run on the run itself', async () => {
    const service = checklistService({
      run: orderRun({
        allowedSkus: ['SKU-1', 'SKU-2', 'SKU-3'],
        allowedMagazordOrderIds: ['ORDER-1'],
        steps: [{ stepKey: 'DRY_RUN_ORDER_TO_BLING', status: 'PASSED' }],
      }),
      configOverrides: { realControlledMaxSkus: 3 },
      production: readyWithWarnings(),
    });

    const result = (await service.getChecklist('run-1')) as {
      blockers: string[];
      dryRunSourcePilotRunId?: string;
    };

    expect(result.blockers).toEqual([]);
    expect(result.dryRunSourcePilotRunId).toBe('run-1');
  });

  it('passes order dry-run, single entity limits and READY_WITH_WARNINGS without blockers', async () => {
    const service = checklistService({
      run: orderRun({
        allowedSkus: ['SKU-1', 'SKU-2', 'SKU-3'],
        allowedMagazordOrderIds: ['ORDER-1'],
        steps: [{ stepKey: 'DRY_RUN_ORDER_TO_BLING', status: 'PASSED' }],
      }),
      configOverrides: { realControlledMaxSkus: 3 },
      production: readyWithWarnings(),
    });

    const result = (await service.getChecklist('run-1')) as {
      ready: boolean;
      blockers: string[];
      checks: { id: string; passed: boolean }[];
    };

    expect(result.ready).toBe(true);
    expect(result.blockers).toEqual([]);
    expect(result.checks.find((check) => check.id === 'DRY_RUN_COMPLETED')?.passed).toBe(true);
    expect(result.checks.find((check) => check.id === 'SINGLE_ENTITY_LIMITS')?.passed).toBe(true);
    expect(result.checks.find((check) => check.id === 'PRODUCTION_READINESS_OK')?.passed).toBe(
      true,
    );
  });

  it('blocks when production readiness has criticals or blockers', async () => {
    const service = checklistService({
      run: orderRun({
        allowedSkus: ['SKU-1'],
        allowedMagazordOrderIds: ['ORDER-1'],
        steps: [{ stepKey: 'DRY_RUN_ORDER_TO_BLING', status: 'PASSED' }],
      }),
      production: {
        overallStatus: 'NOT_READY',
        summary: { fail: 1, critical: 1 },
        blockers: ['BACKUP: fix backup'],
      },
    });

    const result = (await service.getChecklist('run-1')) as { blockers: string[] };

    expect(result.blockers).toContain('PRODUCTION_READINESS_OK');
  });

  it('blocks when more than one order is allowlisted', async () => {
    const service = checklistService({
      run: orderRun({
        allowedSkus: ['SKU-1'],
        allowedMagazordOrderIds: ['ORDER-1', 'ORDER-2'],
        steps: [{ stepKey: 'DRY_RUN_ORDER_TO_BLING', status: 'PASSED' }],
      }),
      production: readyWithWarnings(),
    });

    const result = (await service.getChecklist('run-1')) as { blockers: string[] };

    expect(result.blockers).toContain('SINGLE_ENTITY_LIMITS');
  });

  it('uses the source dry-run PilotRun for promoted REAL_CONTROLLED checklists', async () => {
    const sourceRun = orderRun({
      allowedSkus: ['SKU-1', 'SKU-2', 'SKU-3'],
      allowedMagazordOrderIds: ['ORDER-1'],
      steps: [{ stepKey: 'DRY_RUN_ORDER_TO_BLING', status: 'PASSED' }],
    });
    const promotedRun = {
      ...sourceRun,
      id: 'real-run-1',
      mode: 'REAL_CONTROLLED',
      steps: [],
      preflightSnapshot: { sourceDryRunPilotRunId: 'run-1' },
    };
    const service = checklistService({
      run: promotedRun,
      sourceRun,
      configOverrides: { realControlledMaxSkus: 3 },
      production: readyWithWarnings(),
    });

    const result = (await service.getChecklist('real-run-1')) as {
      ready: boolean;
      blockers: string[];
      dryRunSourcePilotRunId?: string;
      checks: { id: string; passed: boolean }[];
    };

    expect(result.ready).toBe(true);
    expect(result.blockers).toEqual([]);
    expect(result.dryRunSourcePilotRunId).toBe('run-1');
    expect(result.checks.find((check) => check.id === 'DRY_RUN_COMPLETED')?.passed).toBe(true);
    expect(result.checks.find((check) => check.id === 'PRODUCTION_READINESS_OK')?.passed).toBe(
      true,
    );
  });

  it('accepts enveloped READY_WITH_WARNINGS production readiness for promoted REAL_CONTROLLED checklists', async () => {
    const sourceRun = orderRun({
      allowedSkus: ['SKU-1', 'SKU-2', 'SKU-3'],
      allowedMagazordOrderIds: ['ORDER-1'],
      steps: [{ stepKey: 'DRY_RUN_ORDER_TO_BLING', status: 'PASSED' }],
    });
    const promotedRun = {
      ...sourceRun,
      id: 'real-run-1',
      mode: 'REAL_CONTROLLED',
      steps: [],
      preflightSnapshot: { sourceDryRunPilotRunId: 'run-1' },
    };
    const service = checklistService({
      run: promotedRun,
      sourceRun,
      configOverrides: { realControlledMaxSkus: 3 },
      production: { data: readyWithWarnings() },
    });

    const result = (await service.getChecklist('real-run-1')) as {
      ready: boolean;
      blockers: string[];
      checks: { id: string; passed: boolean }[];
    };

    expect(result.ready).toBe(true);
    expect(result.blockers).toEqual([]);
    expect(result.checks.find((check) => check.id === 'PRODUCTION_READINESS_OK')?.passed).toBe(
      true,
    );
  });

  it('prefers current READY_WITH_WARNINGS readiness over a stale promoted-run snapshot', async () => {
    const sourceRun = orderRun({
      allowedSkus: ['SKU-1', 'SKU-2', 'SKU-3'],
      allowedMagazordOrderIds: ['ORDER-1'],
      steps: [{ stepKey: 'DRY_RUN_ORDER_TO_BLING', status: 'PASSED' }],
    });
    const promotedRun = {
      ...sourceRun,
      id: 'real-run-1',
      mode: 'REAL_CONTROLLED',
      steps: [],
      preflightSnapshot: {
        sourceDryRunPilotRunId: 'run-1',
        productionReadiness: {
          overallStatus: 'NOT_READY',
          summary: { fail: 1, critical: 1 },
          blockers: ['STALE_BLOCKER'],
        },
      },
    };
    const service = checklistService({
      run: promotedRun,
      sourceRun,
      configOverrides: { realControlledMaxSkus: 3 },
      production: {
        result: {
          data: readyWithWarnings(),
        },
      },
    });

    const result = (await service.getChecklist('real-run-1')) as {
      ready: boolean;
      blockers: string[];
      checks: { id: string; passed: boolean }[];
    };

    expect(result.ready).toBe(true);
    expect(result.blockers).toEqual([]);
    expect(result.checks.find((check) => check.id === 'PRODUCTION_READINESS_OK')?.passed).toBe(
      true,
    );
  });

  it('blocks promoted REAL_CONTROLLED checklists when current readiness has failures', async () => {
    const service = promotedChecklistServiceWithProduction({
      ...readyWithWarnings(),
      summary: { pass: 9, warning: 1, fail: 1, skipped: 0, critical: 0 },
    });

    const result = (await service.getChecklist('real-run-1')) as { blockers: string[] };

    expect(result.blockers).toContain('PRODUCTION_READINESS_OK');
  });

  it('blocks promoted REAL_CONTROLLED checklists when current readiness has critical failures', async () => {
    const service = promotedChecklistServiceWithProduction({
      ...readyWithWarnings(),
      summary: { pass: 9, warning: 1, fail: 0, skipped: 0, critical: 1 },
    });

    const result = (await service.getChecklist('real-run-1')) as { blockers: string[] };

    expect(result.blockers).toContain('PRODUCTION_READINESS_OK');
  });

  it('blocks promoted REAL_CONTROLLED checklists when current readiness has blockers', async () => {
    const service = promotedChecklistServiceWithProduction({
      ...readyWithWarnings(),
      blockers: ['DEPLOY_CRITICAL_BLOCKERS'],
    });

    const result = (await service.getChecklist('real-run-1')) as { blockers: string[] };

    expect(result.blockers).toContain('PRODUCTION_READINESS_OK');
  });

  it('blocks promoted REAL_CONTROLLED checklists when dry-run source provenance is missing', async () => {
    const promotedRun = {
      ...orderRun({
        allowedSkus: ['SKU-1', 'SKU-2', 'SKU-3'],
        allowedMagazordOrderIds: ['ORDER-1'],
        steps: [],
      }),
      id: 'real-run-1',
      mode: 'REAL_CONTROLLED',
      preflightSnapshot: { promotionPreviewAt: '2026-05-21T00:00:00.000Z' },
    };
    const service = checklistService({
      run: promotedRun,
      configOverrides: { realControlledMaxSkus: 3 },
      production: readyWithWarnings(),
    });

    const result = (await service.getChecklist('real-run-1')) as { blockers: string[] };

    expect(result.blockers).toContain('DRY_RUN_SOURCE_FOUND');
    expect(result.blockers).toContain('DRY_RUN_COMPLETED');
  });
});

describe('RealControlledPromotionService', () => {
  it('previews without mutating and blocks promote when feature disabled', async () => {
    const safety = new RealControlledSafetyService(config as never);
    const db = {
      pilotRun: {
        findUnique: jest.fn().mockResolvedValue({
          id: '11111111-1111-4111-8111-111111111111',
          accountId: 'account-1',
          accountSlug: 'loja-real-oauth',
          account: { slug: 'loja-real-oauth' },
          name: 'dry',
          mode: 'DRY_RUN_ONLY' as PilotRunMode,
          allowedSkus: ['SKU_PILOTO'],
          allowedMagazordOrderIds: ['MAGAZORD_ORDER_ID_PILOTO'],
          allowedBlingInvoiceIds: [],
          allowedAccessKeys: [],
        }),
      },
    };
    const checklist = {
      getChecklist: jest.fn().mockResolvedValue({ blockers: [] }),
    };
    const service = new RealControlledPromotionService(
      config as never,
      db as never,
      checklist as never,
      safety,
      { createPilotRun: jest.fn() } as never,
      { logInfo: jest.fn() } as never,
    );
    const preview = await service.preview('11111111-1111-4111-8111-111111111111');
    expect(JSON.stringify(preview)).toContain('REAL_CONTROLLED');
    await expect(
      service.promote('11111111-1111-4111-8111-111111111111', {
        confirmPromotion: true,
        confirmationPhrase: 'I_UNDERSTAND_THIS_EXECUTES_REAL_CONTROLLED_SYNC',
      }),
    ).rejects.toThrow(RealControlledDisabledError);
  });

  it('accepts READY_WITH_WARNINGS in promotion-preview when there are no failures, criticals or blockers', async () => {
    const service = promotionService({
      production: readyWithWarnings(),
      configOverrides: { realControlledMaxSkus: 3 },
    });

    const preview = (await service.preview('run-1')) as {
      readyToPromote: boolean;
      blockers: string[];
    };

    expect(isProductionReadinessAcceptable(readyWithWarnings())).toBe(true);
    expect(preview.readyToPromote).toBe(true);
    expect(preview.blockers).not.toContain('PRODUCTION_READINESS_OK');
  });

  it('blocks promotion-preview when production readiness has failures', async () => {
    const service = promotionService({
      production: {
        ...readyWithWarnings(),
        summary: { pass: 9, warning: 1, fail: 1, skipped: 0, critical: 0 },
      },
      configOverrides: { realControlledMaxSkus: 3 },
    });

    const preview = (await service.preview('run-1')) as { blockers: string[] };

    expect(preview.blockers).toContain('PRODUCTION_READINESS_OK');
  });

  it('blocks promotion-preview when production readiness has criticals', async () => {
    const service = promotionService({
      production: {
        ...readyWithWarnings(),
        summary: { pass: 9, warning: 1, fail: 0, skipped: 0, critical: 1 },
      },
      configOverrides: { realControlledMaxSkus: 3 },
    });

    const preview = (await service.preview('run-1')) as { blockers: string[] };

    expect(preview.blockers).toContain('PRODUCTION_READINESS_OK');
  });

  it('blocks promotion-preview when production readiness has blockers', async () => {
    const service = promotionService({
      production: {
        ...readyWithWarnings(),
        blockers: ['BACKUP_RECENT'],
      },
      configOverrides: { realControlledMaxSkus: 3 },
    });

    const preview = (await service.preview('run-1')) as { blockers: string[] };

    expect(preview.blockers).toContain('PRODUCTION_READINESS_OK');
  });
});

describe('RealControlledExecutionService', () => {
  it('normalizes stale blockers from current checks only when checks are available', () => {
    expect(
      normalizeRealControlledChecklistBlockers({
        ready: false,
        blockers: ['PRODUCTION_READINESS_OK'],
        checks: [{ id: 'PRODUCTION_READINESS_OK', passed: true, severity: 'INFO' }],
      }),
    ).toEqual([]);
    expect(
      normalizeRealControlledChecklistBlockers({
        ready: false,
        blockers: [],
        checks: [{ id: 'PRODUCTION_READINESS_OK', passed: false, severity: 'CRITICAL' }],
      }),
    ).toEqual(['PRODUCTION_READINESS_OK']);
    expect(
      normalizeRealControlledChecklistBlockers({
        ready: false,
        blockers: [],
        checks: [{ id: 'SOME_REAL_BLOCKER', passed: false, severity: 'CRITICAL' }],
      }),
    ).toEqual(['SOME_REAL_BLOCKER']);
    expect(
      normalizeRealControlledChecklistBlockers({
        ready: false,
        blockers: ['PRODUCTION_READINESS_OK'],
      }),
    ).toEqual(['PRODUCTION_READINESS_OK']);
  });

  it('blocks execute-real when feature disabled before calling RealPilotService', async () => {
    const pilot = { executeStep: jest.fn() };
    const service = new RealControlledExecutionService(
      config as never,
      {} as never,
      pilot as never,
      { getChecklist: jest.fn() } as never,
      new RealControlledSafetyService(config as never),
      { logInfo: jest.fn() } as never,
    );
    await expect(
      service.executeRealStep('11111111-1111-4111-8111-111111111111', 'REAL_SYNC_ORDER_TO_BLING', {
        confirmRealExecution: true,
        confirmationPhrase: 'I_UNDERSTAND_THIS_EXECUTES_REAL_CONTROLLED_SYNC',
        force: false,
      }),
    ).rejects.toThrow(RealControlledDisabledError);
    expect(pilot.executeStep).not.toHaveBeenCalled();
  });

  it('delegates one order real step when checklist is ready and catalog steps are pending', async () => {
    const pilot = { executeStep: jest.fn().mockResolvedValue({ status: 'PASSED' }) };
    const syncLogs = { logInfo: jest.fn().mockResolvedValue(undefined) };
    const service = new RealControlledExecutionService(
      {
        ...config,
        realControlledEnabled: true,
        realControlledBlockOrderRealSyncByDefault: false,
        realControlledMaxSkus: 3,
      } as never,
      {
        pilotRun: {
          findUnique: jest.fn().mockResolvedValue(realControlledOrderRun()),
        },
      } as never,
      pilot as never,
      {
        getChecklist: jest.fn().mockResolvedValue({
          ready: true,
          blockers: [],
          checks: [{ id: 'DRY_RUN_COMPLETED', passed: true }],
        }),
      } as never,
      new RealControlledSafetyService({
        ...config,
        realControlledEnabled: true,
        realControlledBlockOrderRealSyncByDefault: false,
        realControlledMaxSkus: 3,
      } as never),
      syncLogs as never,
    );

    await expect(
      service.executeRealStep('run-1', 'REAL_SYNC_ORDER_TO_BLING', {
        confirmRealExecution: true,
        confirmationPhrase: 'I_UNDERSTAND_THIS_EXECUTES_REAL_CONTROLLED_SYNC',
        force: false,
      }),
    ).resolves.toEqual({ status: 'PASSED' });
    expect(pilot.executeStep).toHaveBeenCalledWith(
      'run-1',
      'REAL_SYNC_ORDER_TO_BLING',
      expect.objectContaining({ force: false }),
    );
  });

  it('delegates one order real step through the real checklist service when READY_WITH_WARNINGS is acceptable', async () => {
    const pilot = { executeStep: jest.fn().mockResolvedValue({ status: 'PASSED' }) };
    const syncLogs = { logInfo: jest.fn().mockResolvedValue(undefined) };
    const sourceRun = orderRun({
      allowedSkus: ['SKU-1', 'SKU-2', 'SKU-3'],
      allowedMagazordOrderIds: ['ORDER-1'],
      steps: [{ stepKey: 'DRY_RUN_ORDER_TO_BLING', status: 'PASSED' }],
    });
    const promotedRun = {
      ...realControlledOrderRun(),
      id: 'real-run-1',
      preflightSnapshot: { sourceDryRunPilotRunId: 'run-1' },
    };
    const checklist = checklistService({
      run: promotedRun,
      sourceRun,
      production: readyWithWarnings(),
      configOverrides: { realControlledMaxSkus: 3 },
    });
    const service = new RealControlledExecutionService(
      {
        ...config,
        realControlledEnabled: true,
        realControlledBlockOrderRealSyncByDefault: false,
        realControlledMaxSkus: 3,
      } as never,
      {
        pilotRun: {
          findUnique: jest.fn().mockResolvedValue(promotedRun),
        },
      } as never,
      pilot as never,
      checklist,
      new RealControlledSafetyService({
        ...config,
        realControlledEnabled: true,
        realControlledBlockOrderRealSyncByDefault: false,
        realControlledMaxSkus: 3,
      } as never),
      syncLogs as never,
    );

    const publicChecklist = (await checklist.getChecklist('real-run-1')) as {
      ready: boolean;
      blockers: string[];
      checks: { id: string; passed: boolean }[];
    };
    expect(publicChecklist.ready).toBe(true);
    expect(publicChecklist.blockers).toEqual([]);
    expect(
      publicChecklist.checks.find((check) => check.id === 'PRODUCTION_READINESS_OK')?.passed,
    ).toBe(true);

    await expect(
      service.executeRealStep('real-run-1', 'REAL_SYNC_ORDER_TO_BLING', {
        confirmRealExecution: true,
        confirmationPhrase: 'I_UNDERSTAND_THIS_EXECUTES_REAL_CONTROLLED_SYNC',
        force: false,
      }),
    ).resolves.toEqual({ status: 'PASSED' });
    expect(pilot.executeStep).toHaveBeenCalledWith(
      'real-run-1',
      'REAL_SYNC_ORDER_TO_BLING',
      expect.objectContaining({ force: false }),
    );
  });

  it('ignores stale production readiness blockers when the checklist check itself passed', async () => {
    const pilot = { executeStep: jest.fn().mockResolvedValue({ status: 'PASSED' }) };
    const service = new RealControlledExecutionService(
      {
        ...config,
        realControlledEnabled: true,
        realControlledBlockOrderRealSyncByDefault: false,
        realControlledMaxSkus: 3,
      } as never,
      {
        pilotRun: {
          findUnique: jest.fn().mockResolvedValue(realControlledOrderRun()),
        },
      } as never,
      pilot as never,
      {
        getChecklist: jest.fn().mockResolvedValue({
          ready: false,
          blockers: ['PRODUCTION_READINESS_OK'],
          checks: [
            { id: 'DRY_RUN_COMPLETED', passed: true, severity: 'INFO' },
            { id: 'PRODUCTION_READINESS_OK', passed: true, severity: 'INFO' },
          ],
        }),
      } as never,
      new RealControlledSafetyService({
        ...config,
        realControlledEnabled: true,
        realControlledBlockOrderRealSyncByDefault: false,
        realControlledMaxSkus: 3,
      } as never),
      { logInfo: jest.fn().mockResolvedValue(undefined) } as never,
    );

    await expect(
      service.executeRealStep('run-1', 'REAL_SYNC_ORDER_TO_BLING', {
        confirmRealExecution: true,
        confirmationPhrase: 'I_UNDERSTAND_THIS_EXECUTES_REAL_CONTROLLED_SYNC',
        force: false,
      }),
    ).resolves.toEqual({ status: 'PASSED' });
    expect(pilot.executeStep).toHaveBeenCalled();
  });

  it('blocks stale production readiness only when the current check is critical and failed', async () => {
    const pilot = { executeStep: jest.fn() };
    const service = new RealControlledExecutionService(
      {
        ...config,
        realControlledEnabled: true,
        realControlledBlockOrderRealSyncByDefault: false,
        realControlledMaxSkus: 3,
      } as never,
      {
        pilotRun: {
          findUnique: jest.fn().mockResolvedValue(realControlledOrderRun()),
        },
      } as never,
      pilot as never,
      {
        getChecklist: jest.fn().mockResolvedValue({
          ready: false,
          blockers: ['PRODUCTION_READINESS_OK'],
          checks: [
            { id: 'DRY_RUN_COMPLETED', passed: true, severity: 'INFO' },
            { id: 'PRODUCTION_READINESS_OK', passed: false, severity: 'CRITICAL' },
          ],
        }),
      } as never,
      new RealControlledSafetyService({
        ...config,
        realControlledEnabled: true,
        realControlledBlockOrderRealSyncByDefault: false,
        realControlledMaxSkus: 3,
      } as never),
      { logInfo: jest.fn().mockResolvedValue(undefined) } as never,
    );

    await expect(
      service.executeRealStep('run-1', 'REAL_SYNC_ORDER_TO_BLING', {
        confirmRealExecution: true,
        confirmationPhrase: 'I_UNDERSTAND_THIS_EXECUTES_REAL_CONTROLLED_SYNC',
        force: false,
      }),
    ).rejects.toThrow(RealControlledGuardBlockedError);
    expect(pilot.executeStep).not.toHaveBeenCalled();
  });

  it('blocks any current critical failed checklist check by its id', async () => {
    const pilot = { executeStep: jest.fn() };
    const service = new RealControlledExecutionService(
      {
        ...config,
        realControlledEnabled: true,
        realControlledBlockOrderRealSyncByDefault: false,
        realControlledMaxSkus: 3,
      } as never,
      {
        pilotRun: {
          findUnique: jest.fn().mockResolvedValue(realControlledOrderRun()),
        },
      } as never,
      pilot as never,
      {
        getChecklist: jest.fn().mockResolvedValue({
          ready: false,
          blockers: [],
          checks: [
            { id: 'DRY_RUN_COMPLETED', passed: true, severity: 'INFO' },
            { id: 'SOME_REAL_BLOCKER', passed: false, severity: 'CRITICAL' },
          ],
        }),
      } as never,
      new RealControlledSafetyService({
        ...config,
        realControlledEnabled: true,
        realControlledBlockOrderRealSyncByDefault: false,
        realControlledMaxSkus: 3,
      } as never),
      { logInfo: jest.fn().mockResolvedValue(undefined) } as never,
    );

    await expect(
      service.executeRealStep('run-1', 'REAL_SYNC_ORDER_TO_BLING', {
        confirmRealExecution: true,
        confirmationPhrase: 'I_UNDERSTAND_THIS_EXECUTES_REAL_CONTROLLED_SYNC',
        force: false,
      }),
    ).rejects.toThrow(RealControlledGuardBlockedError);
    expect(pilot.executeStep).not.toHaveBeenCalled();
  });

  it('blocks one order real step when checklist has critical blockers', async () => {
    const pilot = { executeStep: jest.fn() };
    const service = new RealControlledExecutionService(
      {
        ...config,
        realControlledEnabled: true,
        realControlledBlockOrderRealSyncByDefault: false,
        realControlledMaxSkus: 3,
      } as never,
      {
        pilotRun: {
          findUnique: jest.fn().mockResolvedValue(realControlledOrderRun()),
        },
      } as never,
      pilot as never,
      {
        getChecklist: jest.fn().mockResolvedValue({
          ready: false,
          blockers: ['BACKUP_RECENT'],
          checks: [
            { id: 'DRY_RUN_COMPLETED', passed: true, severity: 'INFO' },
            { id: 'BACKUP_RECENT', passed: false, severity: 'CRITICAL' },
          ],
        }),
      } as never,
      new RealControlledSafetyService({
        ...config,
        realControlledEnabled: true,
        realControlledBlockOrderRealSyncByDefault: false,
        realControlledMaxSkus: 3,
      } as never),
      { logInfo: jest.fn() } as never,
    );

    await expect(
      service.executeRealStep('run-1', 'REAL_SYNC_ORDER_TO_BLING', {
        confirmRealExecution: true,
        confirmationPhrase: 'I_UNDERSTAND_THIS_EXECUTES_REAL_CONTROLLED_SYNC',
        force: false,
      }),
    ).rejects.toThrow(RealControlledGuardBlockedError);
    expect(pilot.executeStep).not.toHaveBeenCalled();
  });

  it('falls back to checklist blockers when no current checks are available', async () => {
    const pilot = { executeStep: jest.fn() };
    const service = new RealControlledExecutionService(
      {
        ...config,
        realControlledEnabled: true,
        realControlledBlockOrderRealSyncByDefault: false,
        realControlledMaxSkus: 3,
      } as never,
      {
        pilotRun: {
          findUnique: jest.fn().mockResolvedValue(realControlledOrderRun()),
        },
      } as never,
      pilot as never,
      {
        getChecklist: jest.fn().mockResolvedValue({
          ready: false,
          blockers: ['PRODUCTION_READINESS_OK'],
        }),
      } as never,
      new RealControlledSafetyService({
        ...config,
        realControlledEnabled: true,
        realControlledBlockOrderRealSyncByDefault: false,
        realControlledMaxSkus: 3,
      } as never),
      { logInfo: jest.fn().mockResolvedValue(undefined) } as never,
    );

    await expect(
      service.executeRealStep('run-1', 'REAL_SYNC_ORDER_TO_BLING', {
        confirmRealExecution: true,
        confirmationPhrase: 'I_UNDERSTAND_THIS_EXECUTES_REAL_CONTROLLED_SYNC',
        force: false,
      }),
    ).rejects.toThrow(RealControlledGuardBlockedError);
    expect(pilot.executeStep).not.toHaveBeenCalled();
  });
});

describe('RealControlledExecutionGuardDebugService', () => {
  it('reports stale production readiness blockers as non-blocking when current checks pass', async () => {
    const service = executionGuardDebugService({
      checklist: {
        ready: true,
        blockers: ['PRODUCTION_READINESS_OK'],
        checks: [
          { id: 'DRY_RUN_COMPLETED', passed: true, severity: 'INFO' },
          { id: 'PRODUCTION_READINESS_OK', passed: true, severity: 'INFO' },
        ],
        dryRunSourcePilotRunId: 'source-run-1',
      },
    });

    const result = (await service.getExecutionGuardDebug(
      'real-run-1',
      'REAL_SYNC_ORDER_TO_BLING',
    )) as {
      wouldBlock: boolean;
      normalizedBlockers: string[];
      checklist: { blockers: string[] };
      productionReadinessCheck: { id: string; passed: boolean };
      dryRunOrderToBlingStatus: string | null;
      sourceDryRunPilotRunId: string | null;
    };

    expect(result.checklist.blockers).toEqual(['PRODUCTION_READINESS_OK']);
    expect(result.normalizedBlockers).toEqual([]);
    expect(result.wouldBlock).toBe(false);
    expect(result.productionReadinessCheck).toEqual({
      id: 'PRODUCTION_READINESS_OK',
      passed: true,
      severity: 'INFO',
      blocker: undefined,
    });
    expect(result.dryRunOrderToBlingStatus).toBe('PASSED');
    expect(result.sourceDryRunPilotRunId).toBe('source-run-1');
  });

  it('reports current critical production readiness failures as blocking', async () => {
    const service = executionGuardDebugService({
      checklist: {
        ready: false,
        blockers: [],
        checks: [
          { id: 'DRY_RUN_COMPLETED', passed: true, severity: 'INFO' },
          {
            id: 'PRODUCTION_READINESS_OK',
            passed: false,
            severity: 'CRITICAL',
            blocker: 'PRODUCTION_READINESS_OK',
          },
        ],
      },
    });

    const result = (await service.getExecutionGuardDebug(
      'real-run-1',
      'REAL_SYNC_ORDER_TO_BLING',
    )) as { wouldBlock: boolean; normalizedBlockers: string[]; exactBlockReason: string[] };

    expect(result.wouldBlock).toBe(true);
    expect(result.normalizedBlockers).toEqual(['PRODUCTION_READINESS_OK']);
    expect(result.exactBlockReason).toEqual(['PRODUCTION_READINESS_OK']);
  });
});

function checklistService(input: {
  run: Record<string, unknown>;
  sourceRun?: Record<string, unknown>;
  production?: unknown;
  configOverrides?: Record<string, unknown>;
}) {
  const findUnique = jest.fn().mockImplementation(({ where }: { where: { id: string } }) => {
    if (where.id === input.sourceRun?.id) return Promise.resolve(input.sourceRun);
    if (where.id === input.run.id) return Promise.resolve(input.run);
    return Promise.resolve(null);
  });
  return new RealControlledChecklistService(
    {
      pilotRun: {
        findUnique,
      },
    } as never,
    {
      getAuthStatus: jest
        .fn()
        .mockResolvedValue({ authorized: true, hasAccessToken: true, hasRefreshToken: true }),
    } as never,
    {
      validateMagazordReadiness: jest.fn().mockResolvedValue({ ready: true, missing: [] }),
    } as never,
    { getStatus: jest.fn().mockResolvedValue({ lastBackupAgeHours: 1, blockers: [] }) } as never,
    { getReport: jest.fn().mockResolvedValue(input.production ?? readyWithWarnings()) } as never,
    { getAlerts: jest.fn().mockResolvedValue([]) } as never,
    {
      getAccountReport: jest.fn().mockResolvedValue({
        overallStatus: 'READY',
        summary: { fail: 0, critical: 0 },
        blockers: [],
      }),
    } as never,
    { getDefinition: jest.fn().mockReturnValue({}) } as never,
    new RealControlledSafetyService({ ...config, ...input.configOverrides } as never),
  );
}

function promotionService(input: {
  production?: unknown;
  configOverrides?: Record<string, unknown>;
}) {
  const run = orderRun({
    allowedSkus: ['SKU-1', 'SKU-2', 'SKU-3'],
    allowedMagazordOrderIds: ['ORDER-1'],
    steps: [{ stepKey: 'DRY_RUN_ORDER_TO_BLING', status: 'PASSED' }],
  });
  const db = {
    pilotRun: {
      findUnique: jest.fn().mockResolvedValue(run),
    },
  };
  const safety = new RealControlledSafetyService({
    ...config,
    ...input.configOverrides,
  } as never);
  return new RealControlledPromotionService(
    { ...config, ...input.configOverrides } as never,
    db as never,
    checklistService({ run, production: input.production, configOverrides: input.configOverrides }),
    safety,
    { createPilotRun: jest.fn() } as never,
    { logInfo: jest.fn() } as never,
  );
}

function promotedChecklistServiceWithProduction(production: unknown) {
  const sourceRun = orderRun({
    allowedSkus: ['SKU-1', 'SKU-2', 'SKU-3'],
    allowedMagazordOrderIds: ['ORDER-1'],
    steps: [{ stepKey: 'DRY_RUN_ORDER_TO_BLING', status: 'PASSED' }],
  });
  return checklistService({
    run: {
      ...sourceRun,
      id: 'real-run-1',
      mode: 'REAL_CONTROLLED',
      steps: [],
      preflightSnapshot: { sourceDryRunPilotRunId: 'run-1' },
    },
    sourceRun,
    configOverrides: { realControlledMaxSkus: 3 },
    production,
  });
}

function executionGuardDebugService(input: { checklist: unknown }) {
  return new RealControlledExecutionGuardDebugService(
    {
      pilotRun: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'real-run-1',
          steps: [
            { stepKey: 'DRY_RUN_ORDER_TO_BLING', status: 'PASSED' },
            { stepKey: 'REAL_SYNC_ORDER_TO_BLING', status: 'PENDING' },
          ],
        }),
      },
    } as never,
    {
      getChecklist: jest.fn().mockResolvedValue(input.checklist),
    } as never,
    new RealControlledSafetyService({ ...config, realControlledMaxSkus: 3 } as never),
  );
}

function orderRun(overrides: {
  allowedSkus: string[];
  allowedMagazordOrderIds: string[];
  steps: { stepKey: string; status: string }[];
}) {
  return {
    id: 'run-1',
    accountId: 'account-1',
    accountSlug: 'loja-real-oauth',
    account: { slug: 'loja-real-oauth', active: true },
    mode: 'DRY_RUN_ONLY',
    allowedSkus: overrides.allowedSkus,
    allowedMagazordOrderIds: overrides.allowedMagazordOrderIds,
    allowedBlingInvoiceIds: [],
    allowedAccessKeys: [],
    preflightSnapshot: { dryRun: true },
    steps: overrides.steps,
  };
}

function realControlledOrderRun() {
  return {
    ...orderRun({
      allowedSkus: ['SKU-1', 'SKU-2', 'SKU-3'],
      allowedMagazordOrderIds: ['ORDER-1'],
      steps: [
        { stepKey: 'PRECHECK_ADMIN_AUTH', status: 'READY' },
        { stepKey: 'PRECHECK_BACKUP', status: 'PENDING' },
        { stepKey: 'DRY_RUN_CATALOG', status: 'PENDING' },
        { stepKey: 'REAL_SYNC_CATALOG', status: 'PENDING' },
        { stepKey: 'DRY_RUN_ORDER_TO_BLING', status: 'PASSED' },
        { stepKey: 'REAL_SYNC_ORDER_TO_BLING', status: 'PENDING' },
      ],
    }),
    mode: 'REAL_CONTROLLED',
    status: 'READY',
  };
}

function readyWithWarnings() {
  return {
    overallStatus: 'READY_WITH_WARNINGS',
    summary: { pass: 10, warning: 2, fail: 0, skipped: 0, critical: 0 },
    blockers: [],
    warnings: ['manual migration check'],
  };
}
