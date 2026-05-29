import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { RealPilotAssistantAdminController } from '../../src/admin/real-pilot-assistant-admin.controller';
import { AppConfigService } from '../../src/config/app-config.service';
import { RealPilotAssistantInvalidModeError } from '../../src/real-pilot-assistant/real-pilot-assistant.errors';
import { RealPilotAssistantCreateService } from '../../src/real-pilot-assistant/services/real-pilot-assistant-create.service';
import { RealPilotAssistantStatusService } from '../../src/real-pilot-assistant/services/real-pilot-assistant-status.service';
import { RealPilotDryRunOrchestratorService } from '../../src/real-pilot-assistant/services/real-pilot-dry-run-orchestrator.service';
import { RealPilotEnvAdvisorService } from '../../src/real-pilot-assistant/services/real-pilot-env-advisor.service';
import { RealPilotOperatorGuideService } from '../../src/real-pilot-assistant/services/real-pilot-operator-guide.service';
import { RealPilotReadyReportService } from '../../src/real-pilot-assistant/services/real-pilot-ready-report.service';
import { RealPilotSetupPreviewService } from '../../src/real-pilot-assistant/services/real-pilot-setup-preview.service';
import { setupApplication } from '../../src/setup-application';

describe('RealPilotAssistantAdminController (e2e)', () => {
  let app: INestApplication;
  const accountId = '11111111-1111-4111-8111-111111111111';
  const pilotRunId = '22222222-2222-4222-8222-222222222222';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [RealPilotAssistantAdminController],
      providers: [
        {
          provide: AppConfigService,
          useValue: {
            realPilotAssistantEnabled: true,
            realPilotAssistantAdminEndpointsEnabled: true,
          },
        },
        {
          provide: RealPilotAssistantStatusService,
          useValue: {
            getStatus: jest.fn().mockResolvedValue({
              enabled: true,
              realExecutionBlocked: true,
            }),
          },
        },
        {
          provide: RealPilotSetupPreviewService,
          useValue: {
            preview: jest.fn().mockImplementation((input: { mode: string }) => {
              if (input.mode === 'REAL_CONTROLLED') throw new RealPilotAssistantInvalidModeError();
              return Promise.resolve({
                ready: true,
                curlsToRun: ['curl ... SUA_CHAVE_ADMIN'],
              });
            }),
          },
        },
        {
          provide: RealPilotEnvAdvisorService,
          useValue: { getAdvice: jest.fn().mockResolvedValue({ envPreviewForLater: [] }) },
        },
        {
          provide: RealPilotAssistantCreateService,
          useValue: {
            createDryRun: jest.fn().mockResolvedValue({
              pilotRunId,
              mode: 'DRY_RUN_ONLY',
            }),
          },
        },
        {
          provide: RealPilotDryRunOrchestratorService,
          useValue: {
            runDrySequence: jest.fn().mockResolvedValue({
              passed: 1,
              failed: 0,
              realExecutionBlocked: true,
            }),
          },
        },
        {
          provide: RealPilotReadyReportService,
          useValue: {
            getReport: jest.fn().mockResolvedValue({
              readyForRealControlled: false,
              suggestedEnv: ['REAL_PILOT_ENABLED=false'],
            }),
          },
        },
        {
          provide: RealPilotOperatorGuideService,
          useValue: { getGuide: jest.fn().mockResolvedValue({ mode: 'DRY_RUN_ONLY' }) },
        },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    setupApplication(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves status, setup preview, env advice and guide safely', async () => {
    await request(app.getHttpServer()).get('/admin/real-pilot-assistant/status').expect(200);
    await request(app.getHttpServer())
      .post('/admin/real-pilot-assistant/setup-preview')
      .send({ accountId, mode: 'DRY_RUN_ONLY', allowedSkus: ['SKU_PILOTO'] })
      .expect(201);
    await request(app.getHttpServer())
      .get(`/admin/real-pilot-assistant/env-advice/${accountId}`)
      .expect(200);
    const guide = await request(app.getHttpServer())
      .get(`/admin/real-pilot-assistant/operator-guide/${accountId}`)
      .expect(200);
    expect(JSON.stringify(guide.body)).not.toContain('access_token');
  });

  it('creates dry-run, runs dry sequence and reports readiness', async () => {
    await request(app.getHttpServer())
      .post('/admin/real-pilot-assistant/create-dry-run')
      .send({ accountId, name: 'Piloto seco', allowedSkus: ['SKU_PILOTO'] })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/admin/real-pilot-assistant/runs/${pilotRunId}/run-dry-sequence`)
      .send({ stopOnFirstFailure: true })
      .expect(201);
    await request(app.getHttpServer())
      .get(`/admin/real-pilot-assistant/runs/${pilotRunId}/ready-for-real-controlled`)
      .expect(200);
  });

  it('rejects REAL_CONTROLLED setup validation', async () => {
    await request(app.getHttpServer())
      .post('/admin/real-pilot-assistant/setup-preview')
      .send({ accountId, mode: 'REAL_CONTROLLED' })
      .expect(400);
  });
});
