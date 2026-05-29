import { Controller, Get, INestApplication, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AdminController } from '../../src/admin/admin.controller';
import { AdminService } from '../../src/admin/admin.service';
import { AppConfigService } from '../../src/config/app-config.service';
import { DatabaseService } from '../../src/database/database.service';
import { setupApplication } from '../../src/setup-application';

@Controller('noop')
class NoopController {
  @Get()
  getNoop(): string {
    return 'ok';
  }
}

@Module({
  controllers: [AdminController, NoopController],
  providers: [
    AdminService,
    {
      provide: AppConfigService,
      useValue: {
        name: 'bling-magazord-middleware',
        version: '0.1.0',
        environment: 'test',
      },
    },
    {
      provide: DatabaseService,
      useValue: {
        systemEvent: {
          count: async () => {
            throw new Error('database unavailable');
          },
        },
      },
    },
  ],
})
class TestAdminModule {}

describe('Admin database-info', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [TestAdminModule],
    }).compile();

    app = moduleRef.createNestApplication();
    setupApplication(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns standardized error when database is unavailable', async () => {
    const response = await request(app.getHttpServer()).get('/admin/database-info').expect(503);

    expect(response.body).toMatchObject({
      success: false,
      error: {
        code: 'DATABASE_UNAVAILABLE',
        message: 'Database is not available',
      },
      meta: {
        requestId: expect.any(String),
        timestamp: expect.any(String),
      },
    });
    expect(JSON.stringify(response.body)).not.toContain('postgresql://');
  });
});
