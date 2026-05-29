import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { RealControlledAdminController } from '../../src/admin/real-controlled-admin.controller';
import { AppConfigService } from '../../src/config/app-config.service';
import { RealControlledDisabledError } from '../../src/real-controlled-enablement/real-controlled.errors';
import { RealControlledChecklistService } from '../../src/real-controlled-enablement/services/real-controlled-checklist.service';
import { RealControlledExecutionGuardDebugService } from '../../src/real-controlled-enablement/services/real-controlled-execution-guard-debug.service';
import { RealControlledExecutionService } from '../../src/real-controlled-enablement/services/real-controlled-execution.service';
import { RealControlledPromotionService } from '../../src/real-controlled-enablement/services/real-controlled-promotion.service';
import { RealControlledReportService } from '../../src/real-controlled-enablement/services/real-controlled-report.service';
import { RealControlledStatusService } from '../../src/real-controlled-enablement/services/real-controlled-status.service';
import { setupApplication } from '../../src/setup-application';

describe('RealControlledAdminController (e2e)', () => {
  let app: INestApplication;
  const pilotRunId = '11111111-1111-4111-8111-111111111111';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [RealControlledAdminController],
      providers: [
        {
          provide: AppConfigService,
          useValue: { realControlledAdminEndpointsEnabled: true },
        },
        {
          provide: RealControlledStatusService,
          useValue: {
            getStatus: jest.fn().mockReturnValue({
              enabled: false,
              executionBlockedByDefault: true,
            }),
          },
        },
        {
          provide: RealControlledPromotionService,
          useValue: {
            preview: jest.fn().mockResolvedValue({
              readyToPromote: false,
              blockers: ['DRY_RUN_COMPLETED'],
            }),
            promote: jest.fn().mockRejectedValue(new RealControlledDisabledError()),
          },
        },
        {
          provide: RealControlledChecklistService,
          useValue: {
            getChecklist: jest.fn().mockResolvedValue({
              checks: [{ id: 'DRY_RUN_COMPLETED', passed: false }],
            }),
          },
        },
        {
          provide: RealControlledExecutionService,
          useValue: {
            executeRealStep: jest.fn().mockRejectedValue(new RealControlledDisabledError()),
            freeze: jest.fn().mockResolvedValue({ status: 'PAUSED' }),
            abort: jest.fn().mockResolvedValue({ status: 'ABORTED' }),
          },
        },
        {
          provide: RealControlledExecutionGuardDebugService,
          useValue: {
            getExecutionGuardDebug: jest.fn().mockResolvedValue({
              pilotRunId,
              stepKey: 'REAL_SYNC_ORDER_TO_BLING',
              wouldBlock: false,
              normalizedBlockers: [],
            }),
          },
        },
        {
          provide: RealControlledReportService,
          useValue: {
            getPostExecutionReport: jest.fn().mockResolvedValue({
              realStepsExecuted: 0,
            }),
          },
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

  it('serves safe read-only status, preview, checklist and report', async () => {
    await request(app.getHttpServer()).get('/admin/real-controlled/status').expect(200);
    await request(app.getHttpServer())
      .post(`/admin/real-controlled/runs/${pilotRunId}/promotion-preview`)
      .send({})
      .expect(201);
    await request(app.getHttpServer())
      .get(`/admin/real-controlled/runs/${pilotRunId}/promotion-checklist`)
      .expect(200);
    const debug = await request(app.getHttpServer())
      .get(
        `/admin/real-controlled/runs/${pilotRunId}/execution-guard-debug?stepKey=REAL_SYNC_ORDER_TO_BLING`,
      )
      .expect(200);
    expect(debug.body.data.wouldBlock).toBe(false);
    const report = await request(app.getHttpServer())
      .get(`/admin/real-controlled/runs/${pilotRunId}/post-execution-report`)
      .expect(200);
    expect(JSON.stringify(report.body)).not.toContain('access_token');
  });

  it('blocks promote and execute-real by default, and supports freeze/abort', async () => {
    await request(app.getHttpServer())
      .post(`/admin/real-controlled/runs/${pilotRunId}/promote`)
      .send({
        confirmPromotion: true,
        confirmationPhrase: 'I_UNDERSTAND_THIS_EXECUTES_REAL_CONTROLLED_SYNC',
      })
      .expect(403);
    await request(app.getHttpServer())
      .post(`/admin/real-controlled/runs/${pilotRunId}/steps/REAL_SYNC_ORDER_TO_BLING/execute-real`)
      .send({
        confirmRealExecution: true,
        confirmationPhrase: 'I_UNDERSTAND_THIS_EXECUTES_REAL_CONTROLLED_SYNC',
        force: false,
      })
      .expect(403);
    await request(app.getHttpServer())
      .post(`/admin/real-controlled/runs/${pilotRunId}/freeze`)
      .send({ reason: 'pause test' })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/admin/real-controlled/runs/${pilotRunId}/abort-real-controlled`)
      .send({ reason: 'abort test' })
      .expect(201);
  });

  it('rejects unsafe step params before service execution', async () => {
    await request(app.getHttpServer())
      .post(`/admin/real-controlled/runs/${pilotRunId}/steps/DRY_RUN_ORDER_TO_BLING/execute-real`)
      .send({
        confirmRealExecution: true,
        confirmationPhrase: 'I_UNDERSTAND_THIS_EXECUTES_REAL_CONTROLLED_SYNC',
      })
      .expect(403);
  });
});
