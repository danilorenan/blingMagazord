import {
  RealPilotAssistantLimitExceededError,
  RealPilotAssistantUnsafeStepError,
} from '../../src/real-pilot-assistant/real-pilot-assistant.errors';
import { RealPilotDryRunOrchestratorService } from '../../src/real-pilot-assistant/services/real-pilot-dry-run-orchestrator.service';
import { RealPilotEnvAdvisorService } from '../../src/real-pilot-assistant/services/real-pilot-env-advisor.service';
import { RealPilotOperatorGuideService } from '../../src/real-pilot-assistant/services/real-pilot-operator-guide.service';
import { RealPilotSetupPreviewService } from '../../src/real-pilot-assistant/services/real-pilot-setup-preview.service';

const config = {
  realPilotAssistantMaxSkus: 3,
  realPilotAssistantMaxOrders: 1,
  realPilotAssistantMaxInvoices: 1,
  realPilotAssistantRequireBlingOAuth: true,
  realPilotAssistantRequireMagazordConnection: true,
  realPilotAssistantRequireBackup: true,
  realPilotEnabled: false,
  blingRealSyncEnabled: false,
  magazordRealSyncEnabled: false,
};

describe('RealPilotSetupPreviewService', () => {
  it('returns a safe preview with placeholders and blocks limit overflow', async () => {
    const service = new RealPilotSetupPreviewService(
      config as never,
      {
        getAccountById: jest
          .fn()
          .mockResolvedValue({ id: 'account-1', slug: 'loja-real-oauth', active: true }),
      } as never,
      {
        getAuthStatus: jest.fn().mockResolvedValue({ authorized: true, hasAccessToken: true }),
      } as never,
      {
        validateMagazordReadiness: jest.fn().mockResolvedValue({ ready: true, missing: [] }),
      } as never,
      { getStatus: jest.fn().mockResolvedValue({ lastBackupAgeHours: 1, blockers: [] }) } as never,
      {
        getReport: jest
          .fn()
          .mockResolvedValue({ overallStatus: 'READY', summary: { critical: 0 } }),
      } as never,
      { getAccountReport: jest.fn().mockResolvedValue({ summary: { critical: 0 } }) } as never,
      {
        getDefinitions: jest
          .fn()
          .mockReturnValue([{ stepKey: 'DRY_RUN_ORDER_TO_BLING', title: 'Dry', realWrite: false }]),
      } as never,
    );

    const preview = await service.preview({
      accountId: '00000000-0000-0000-0000-000000000001',
      mode: 'DRY_RUN_ONLY',
      allowedSkus: ['SKU_PILOTO'],
      allowedMagazordOrderIds: ['MAGAZORD_ORDER_ID_PILOTO'],
      allowedBlingInvoiceIds: [],
      allowedAccessKeys: [],
    });
    const serialized = JSON.stringify(preview);
    expect(serialized).toContain('SKU_PILOTO');
    expect(serialized).not.toContain('access_token');
    expect(serialized).not.toContain('client_secret');

    expect(() => {
      service.assertLimits({ allowedSkus: ['1', '2', '3', '4'] });
    }).toThrow(RealPilotAssistantLimitExceededError);
  });
});

describe('RealPilotDryRunOrchestratorService', () => {
  it('rejects real steps and executes safe dry-run sequence', async () => {
    const service = new RealPilotDryRunOrchestratorService(
      {
        pilotRun: {
          findUnique: jest
            .fn()
            .mockResolvedValue({ id: 'pilot-1', mode: 'DRY_RUN_ONLY', steps: [] }),
        },
      } as never,
      { dryRunStep: jest.fn().mockResolvedValue({ writesPerformed: false }) } as never,
    );

    await expect(
      service.runDrySequence('00000000-0000-0000-0000-000000000002', {
        steps: ['REAL_SYNC_ORDER_TO_BLING'],
        stopOnFirstFailure: true,
      }),
    ).rejects.toBeInstanceOf(RealPilotAssistantUnsafeStepError);

    const result = await service.runDrySequence('00000000-0000-0000-0000-000000000002', {
      steps: ['PRECHECK_ADMIN_AUTH'],
      stopOnFirstFailure: true,
    });
    expect(JSON.stringify(result)).toContain('"passed":1');
  });
});

describe('RealPilot assistant guidance', () => {
  it('returns env advice and operator guide without secrets', async () => {
    const accounts = {
      getAccountById: jest.fn().mockResolvedValue({
        id: 'account-1',
        slug: 'loja-real-oauth',
        active: true,
      }),
    };
    const env = await new RealPilotEnvAdvisorService(accounts as never).getAdvice('account-1');
    const guide = await new RealPilotOperatorGuideService(accounts as never).getGuide('account-1');
    const serialized = JSON.stringify({ env, guide });
    expect(serialized).toContain('REAL_PILOT_ENABLED=false');
    expect(serialized).toContain('SUA_CHAVE_ADMIN');
    expect(serialized).not.toContain('Authorization');
    expect(serialized).not.toContain('refresh_token');
  });
});
