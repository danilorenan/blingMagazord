import { Controller, Get, Module, Post } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppConfigService } from '../../src/config/app-config.service';
import { DatabaseService } from '../../src/database/database.service';
import { AdminScopes, SkipAdminAuth } from '../../src/security/admin-auth/admin-auth.decorators';
import { AdminAuthAuditService } from '../../src/security/admin-auth/admin-auth-audit.service';
import { AdminAuthGuard } from '../../src/security/admin-auth/admin-auth.guard';
import { AdminAuthService } from '../../src/security/admin-auth/admin-auth.service';
import { AdminRateLimitService } from '../../src/security/admin-auth/admin-rate-limit.service';
import { hashAdminApiKey } from '../../src/security/admin-auth/admin-api-key.util';
import { setupApplication } from '../../src/setup-application';

@Controller('health')
class TestHealthController {
  @Get()
  getHealth() {
    return { status: 'ok' };
  }
}

@Controller('admin')
class TestAdminController {
  @Get('system-info')
  getSystemInfo() {
    return { appName: 'test' };
  }
}

@Controller('admin/security')
class TestSecurityController {
  constructor(private readonly adminAuthService: AdminAuthService) {}

  @Get('auth-status')
  @AdminScopes('security:read')
  getStatus() {
    return this.adminAuthService.getAuthStatus();
  }
}

@Controller('admin/jobs/operations')
class TestJobsController {
  @Get('queues')
  getQueues() {
    return [];
  }

  @Post('retry')
  retry() {
    return { status: 'ENQUEUED' };
  }
}

@Controller('admin/polling/bling/invoices/:accountId')
class TestPollingController {
  @Get('status')
  getStatus() {
    return { cursor: null };
  }
}

@Controller('admin/bling/homologation/:accountId')
class TestHomologationController {
  @Get('status')
  getStatus() {
    return { realReadEnabled: false };
  }
}

@Controller('admin/bling/oauth')
class TestOAuthController {
  @Get('callback')
  @SkipAdminAuth()
  callback() {
    return { stateValidated: false };
  }
}

@Controller('admin/rate-limit-check')
class TestRateLimitController {
  @Get()
  getRateLimitCheck() {
    return { ok: true };
  }
}

@Controller('admin/observability')
class TestObservabilityController {
  @Get('status')
  getStatus() {
    return { dependencies: { database: { status: 'OK' } } };
  }
}

@Controller('admin/reconciliation')
class TestReconciliationController {
  @Get('report')
  getReport() {
    return { summary: { totalFindings: 0 } };
  }
}

@Controller('admin/production-readiness')
class TestProductionReadinessController {
  @Get('status')
  getStatus() {
    return { overallStatus: 'READY_WITH_WARNINGS' };
  }
}

@Controller('admin/real-pilot')
class TestRealPilotController {
  @Get('status')
  getStatus() {
    return { enabled: false };
  }
}

@Controller('admin/real-controlled')
class TestRealControlledController {
  @Get('status')
  getStatus() {
    return { enabled: false, executionBlockedByDefault: true };
  }
}

@Controller('admin/real-order-pilot')
class TestRealOrderPilotController {
  @Get('status')
  getStatus() {
    return { enabled: false, executionBlockedByDefault: true };
  }
}

@Module({
  controllers: [
    TestHealthController,
    TestAdminController,
    TestSecurityController,
    TestJobsController,
    TestPollingController,
    TestHomologationController,
    TestOAuthController,
    TestRateLimitController,
    TestObservabilityController,
    TestReconciliationController,
    TestProductionReadinessController,
    TestRealPilotController,
    TestRealControlledController,
    TestRealOrderPilotController,
  ],
  providers: [
    AppConfigService,
    DatabaseService,
    AdminAuthService,
    AdminAuthAuditService,
    AdminRateLimitService,
    {
      provide: APP_GUARD,
      useClass: AdminAuthGuard,
    },
  ],
})
class AdminAuthTestModule {}

describe('Admin auth e2e', () => {
  let app: INestApplication;
  let config: Record<string, unknown>;

  beforeEach(async () => {
    config = {
      environment: 'test',
      adminAuthEnabled: true,
      adminAuthHeaderName: 'x-admin-api-key',
      adminAuthApiKeyHash: hashAdminApiKey('test-admin-key'),
      adminAuthAllowPlaintextDevKey: false,
      adminAuthDevApiKey: '',
      adminAuthRequiredInProduction: true,
      adminAuthAuditEnabled: true,
      adminAuthRateLimitEnabled: true,
      adminAuthRateLimitWindowSeconds: 60,
      adminAuthRateLimitMaxRequests: 120,
      adminAuthIpAllowlist: [],
      adminAuthRequireHttpsInProduction: true,
      adminAuthScopeHeaderName: 'x-admin-scope',
      adminAuthDefaultScopes: ['admin:read', 'admin:write'],
      adminAuthEnforceScopes: true,
    };

    const moduleRef = await Test.createTestingModule({
      imports: [AdminAuthTestModule],
    })
      .overrideProvider(AppConfigService)
      .useValue(
        new Proxy(
          {},
          {
            get: (_target, property: string) => config[property],
          },
        ),
      )
      .overrideProvider(DatabaseService)
      .useValue({
        systemEvent: {
          create: jest.fn().mockResolvedValue({}),
        },
      })
      .compile();

    app = moduleRef.createNestApplication();
    setupApplication(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('keeps /health public', async () => {
    await request(app.getHttpServer()).get('/health').expect(200);
  });

  it('blocks /admin without key and with wrong key', async () => {
    await request(app.getHttpServer()).get('/admin/system-info').expect(401);
    await request(app.getHttpServer())
      .get('/admin/system-info')
      .set('x-admin-api-key', 'wrong-key')
      .expect(401);
  });

  it('allows /admin with the correct key', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/system-info')
      .set('x-admin-api-key', 'test-admin-key')
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(JSON.stringify(response.body)).not.toContain('test-admin-key');
  });

  it('protects security status and never returns key material', async () => {
    await request(app.getHttpServer()).get('/admin/security/auth-status').expect(401);
    const response = await request(app.getHttpServer())
      .get('/admin/security/auth-status')
      .set('x-admin-api-key', 'test-admin-key')
      .expect(200);

    const body = JSON.stringify(response.body);
    expect(body).not.toContain('test-admin-key');
    expect(body).not.toContain(hashAdminApiKey('test-admin-key'));
  });

  it('returns 403 for insufficient scope', async () => {
    config.adminAuthDefaultScopes = ['admin:read'];

    await request(app.getHttpServer())
      .post('/admin/jobs/operations/retry')
      .set('x-admin-api-key', 'test-admin-key')
      .expect(403);
  });

  it('protects homologation, polling and jobs routes', async () => {
    await request(app.getHttpServer())
      .get('/admin/bling/homologation/account-1/status')
      .expect(401);
    await request(app.getHttpServer())
      .get('/admin/polling/bling/invoices/account-1/status')
      .expect(401);
    await request(app.getHttpServer()).get('/admin/jobs/operations/queues').expect(401);
    await request(app.getHttpServer()).get('/admin/observability/status').expect(401);
    await request(app.getHttpServer()).get('/admin/reconciliation/report').expect(401);
    await request(app.getHttpServer()).get('/admin/production-readiness/status').expect(401);
    await request(app.getHttpServer()).get('/admin/real-pilot/status').expect(401);
    await request(app.getHttpServer()).get('/admin/real-controlled/status').expect(401);
    await request(app.getHttpServer()).get('/admin/real-order-pilot/status').expect(401);

    await request(app.getHttpServer())
      .get('/admin/bling/homologation/account-1/status')
      .set('x-admin-api-key', 'test-admin-key')
      .expect(200);
    await request(app.getHttpServer())
      .get('/admin/observability/status')
      .set('x-admin-api-key', 'test-admin-key')
      .expect(200);
    await request(app.getHttpServer())
      .get('/admin/reconciliation/report')
      .set('x-admin-api-key', 'test-admin-key')
      .expect(200);
    await request(app.getHttpServer())
      .get('/admin/production-readiness/status')
      .set('x-admin-api-key', 'test-admin-key')
      .expect(200);
    await request(app.getHttpServer())
      .get('/admin/real-pilot/status')
      .set('x-admin-api-key', 'test-admin-key')
      .expect(200);
    await request(app.getHttpServer())
      .get('/admin/real-controlled/status')
      .set('x-admin-api-key', 'test-admin-key')
      .expect(200);
    await request(app.getHttpServer())
      .get('/admin/real-order-pilot/status')
      .set('x-admin-api-key', 'test-admin-key')
      .expect(200);
  });

  it('keeps the OAuth callback auth exception available', async () => {
    await request(app.getHttpServer()).get('/admin/bling/oauth/callback').expect(200);
  });

  it('rate limits admin requests safely', async () => {
    config.adminAuthRateLimitMaxRequests = 1;

    await request(app.getHttpServer())
      .get('/admin/rate-limit-check')
      .set('x-admin-api-key', 'test-admin-key')
      .expect(200);
    await request(app.getHttpServer())
      .get('/admin/rate-limit-check')
      .set('x-admin-api-key', 'test-admin-key')
      .expect(429);
  });
});
