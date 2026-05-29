import { Controller, Get } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { ApplicationError } from '../../src/common/errors/application-error';
import { setupApplication } from '../../src/setup-application';

@Controller('boom')
class BoomController {
  @Get()
  throwError(): never {
    throw new ApplicationError('TEST_ERROR', 'Erro controlado', 418, {
      password: 'secret',
      visible: 'ok',
    });
  }
}

describe('GlobalExceptionFilter', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [BoomController],
    }).compile();

    app = moduleRef.createNestApplication();
    setupApplication(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns standardized error responses', async () => {
    const response = await request(app.getHttpServer()).get('/boom').expect(418);

    expect(response.body).toMatchObject({
      success: false,
      error: {
        code: 'TEST_ERROR',
        message: 'Erro controlado',
        details: {
          password: '[REDACTED]',
          visible: 'ok',
        },
      },
      meta: {
        requestId: expect.any(String),
        timestamp: expect.any(String),
      },
    });
  });
});
