import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { setupApplication } from '../../src/setup-application';
import { DatabaseService } from '../../src/database/database.service';
import { RedisHealthService } from '../../src/jobs/redis-health.service';
import { applyTestEnv } from '../test-env';

describe('App e2e', () => {
  let app: INestApplication | undefined;

  function getApp(): INestApplication {
    if (!app) {
      throw new Error('Test application was not initialized');
    }

    return app;
  }

  beforeAll(async () => {
    applyTestEnv();
    const { AppModule } = await import('../../src/app.module');

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DatabaseService)
      .useValue({
        ping: async () => 'ok',
        systemEvent: {
          count: async () => 7,
        },
        $connect: async () => undefined,
        $disconnect: async () => undefined,
      })
      .overrideProvider(RedisHealthService)
      .useValue({
        ping: async () => 'ok',
        onModuleDestroy: async () => undefined,
      })
      .compile();

    app = moduleRef.createNestApplication();
    setupApplication(app);
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('GET /health returns 200 when app, database and redis are ok', async () => {
    const response = await request(getApp().getHttpServer()).get('/health').expect(200);

    expect(response.body).toMatchObject({
      success: true,
      data: {
        status: 'ok',
        dependencies: {
          database: 'ok',
          redis: 'ok',
        },
      },
      meta: {
        requestId: expect.any(String),
        timestamp: expect.any(String),
      },
    });
  });

  it('GET /admin/system-info returns 200 without exposing secrets', async () => {
    const response = await request(getApp().getHttpServer()).get('/admin/system-info').expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data).toMatchObject({
      appName: 'bling-magazord-middleware',
      version: '0.1.0',
      environment: 'test',
      nodeVersion: expect.any(String),
      uptime: expect.any(Number),
    });
    expect(JSON.stringify(response.body)).not.toContain('DATABASE_URL');
    expect(JSON.stringify(response.body)).not.toContain('postgresql://');
    expect(JSON.stringify(response.body)).not.toContain('secret');
  });

  it('GET /admin/database-info returns database metadata without exposing secrets', async () => {
    const response = await request(getApp().getHttpServer())
      .get('/admin/database-info')
      .expect(200);

    expect(response.body.data).toEqual({
      provider: 'postgresql',
      prismaAvailable: true,
      systemEventCount: 7,
    });
    expect(JSON.stringify(response.body)).not.toContain('DATABASE_URL');
    expect(JSON.stringify(response.body)).not.toContain('postgresql://');
    expect(JSON.stringify(response.body)).not.toContain('secret');
  });

  it('GET /admin/http-client-info returns HTTP client capabilities without secrets', async () => {
    const response = await request(getApp().getHttpServer())
      .get('/admin/http-client-info')
      .expect(200);

    expect(response.body.data).toEqual({
      providersConfigurable: false,
      defaultTimeoutMs: 30000,
      rateLimitSupport: true,
      retrySupport: true,
      metricsSupport: true,
    });
    expect(JSON.stringify(response.body)).not.toContain('token');
    expect(JSON.stringify(response.body)).not.toContain('secret');
  });

  it('generates requestId when absent', async () => {
    const response = await request(getApp().getHttpServer()).get('/admin/system-info').expect(200);

    expect(response.body.meta.requestId).toEqual(expect.any(String));
    expect(response.headers['x-request-id']).toBe(response.body.meta.requestId);
  });

  it('reuses x-request-id when present', async () => {
    const requestId = 'req-fixed-123';
    const response = await request(getApp().getHttpServer())
      .get('/admin/system-info')
      .set('x-request-id', requestId)
      .expect(200);

    expect(response.body.meta.requestId).toBe(requestId);
    expect(response.headers['x-request-id']).toBe(requestId);
  });
});
