import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { RealPilotAdminController } from '../../src/admin/real-pilot-admin.controller';
import { AppConfigService } from '../../src/config/app-config.service';
import { RealPilotService } from '../../src/real-pilot/services/real-pilot.service';
import { setupApplication } from '../../src/setup-application';

describe('RealPilotAdminController (e2e)', () => {
  let app: INestApplication;
  const pilot = {
    getStatus: jest.fn().mockResolvedValue({
      enabled: false,
      adminEndpointsEnabled: true,
      blockers: ['REAL_PILOT_DISABLED'],
    }),
    createPilotRun: jest.fn().mockResolvedValue({
      id: 'pilot-1',
      status: 'DRAFT',
      steps: [{ stepKey: 'PRECHECK_ADMIN_AUTH', status: 'READY' }],
    }),
    listPilotRuns: jest.fn().mockResolvedValue([]),
    getPilotRun: jest.fn().mockResolvedValue({ id: 'pilot-1', status: 'DRAFT' }),
    getPilotRunStatus: jest.fn().mockResolvedValue({
      id: 'pilot-1',
      steps: [{ stepKey: 'PRECHECK_ADMIN_AUTH', status: 'READY' }],
    }),
    runPreflight: jest.fn().mockResolvedValue({ ready: false, blockers: ['REAL_PILOT_DISABLED'] }),
    dryRunStep: jest.fn().mockResolvedValue({
      stepKey: 'DRY_RUN_ORDER_TO_BLING',
      writesPerformed: false,
      dryRunResult: { ready: true },
    }),
    executeStep: jest.fn().mockRejectedValue(new Error('REAL_PILOT_DISABLED')),
    markStepManuallyVerified: jest.fn().mockResolvedValue({ id: 'pilot-1', status: 'RUNNING' }),
    abortPilotRun: jest.fn().mockResolvedValue({ id: 'pilot-1', status: 'ABORTED' }),
    completePilotRun: jest.fn().mockResolvedValue({ id: 'pilot-1', status: 'COMPLETED' }),
    generateFinalReport: jest.fn().mockResolvedValue({ pilotRunId: 'pilot-1', status: 'DRAFT' }),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [RealPilotAdminController],
      providers: [
        { provide: RealPilotService, useValue: pilot },
        {
          provide: AppConfigService,
          useValue: { realPilotAdminEndpointsEnabled: true },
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

  it('returns safe status and creates a run', async () => {
    await request(app.getHttpServer()).get('/admin/real-pilot/status').expect(200);
    const create = await request(app.getHttpServer())
      .post('/admin/real-pilot/runs')
      .send({
        accountId: 'account-1',
        name: 'Pilot pedido teste',
        mode: 'DRY_RUN_ONLY',
        allowedSkus: ['SKU-1'],
        allowedMagazordOrderIds: ['mag-order-1'],
      })
      .expect(201);

    const serialized = JSON.stringify(create.body);
    expect(serialized).not.toContain('access_token');
    expect(serialized).not.toContain('Authorization');
    expect(pilot.createPilotRun).toHaveBeenCalled();
  });

  it('supports preflight, dry-run, manual verify, abort and report endpoints', async () => {
    await request(app.getHttpServer()).get('/admin/real-pilot/runs/pilot-1/status').expect(200);
    await request(app.getHttpServer()).post('/admin/real-pilot/runs/pilot-1/preflight').expect(201);
    await request(app.getHttpServer())
      .post('/admin/real-pilot/runs/pilot-1/steps/DRY_RUN_ORDER_TO_BLING/dry-run')
      .send({})
      .expect(201);
    await request(app.getHttpServer())
      .post('/admin/real-pilot/runs/pilot-1/steps/MANUAL_VERIFY_ORDER_IN_BLING/manual-verify')
      .send({ verified: true, note: 'Conferido manualmente' })
      .expect(201);
    await request(app.getHttpServer())
      .post('/admin/real-pilot/runs/pilot-1/abort')
      .send({ reason: 'Teste de abort seguro' })
      .expect(201);
    await request(app.getHttpServer()).get('/admin/real-pilot/runs/pilot-1/report').expect(200);
  });

  it('rejects invalid step payload safely', async () => {
    await request(app.getHttpServer())
      .post('/admin/real-pilot/runs/pilot-1/steps/NOT_A_STEP/dry-run')
      .send({})
      .expect(400);
  });
});
