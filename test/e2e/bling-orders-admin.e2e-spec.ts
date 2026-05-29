import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { BlingOrdersAdminController } from '../../src/admin/bling-orders-admin.controller';
import { BlingOrderDiagnosticsService } from '../../src/integrations/bling/orders/bling-order-diagnostics.service';
import { setupApplication } from '../../src/setup-application';

describe('Bling orders admin e2e', () => {
  let app: INestApplication;
  const diagnostics = {
    findByNumeroLoja: jest.fn().mockResolvedValue({
      accountId: 'account-1',
      numeroLoja: 'MAGAZORD-mag-order-1',
      found: true,
      count: 1,
      orders: [{ id: 'bling-order-1', numeroLoja: 'MAGAZORD-mag-order-1', situacao: '6' }],
      request: { providerName: 'BLING', status: 200, durationMs: 1 },
    }),
    findById: jest.fn().mockResolvedValue({
      accountId: 'account-1',
      blingOrderId: 'bling-order-1',
      found: true,
      id: 'bling-order-1',
      numeroLoja: 'MAGAZORD-mag-order-1',
      itens: [{ codigo: 'SKU-001', quantidade: 1, valor: 70 }],
      request: { providerName: 'BLING', status: 200, durationMs: 1 },
    }),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [BlingOrdersAdminController],
      providers: [{ provide: BlingOrderDiagnosticsService, useValue: diagnostics }],
    }).compile();
    app = moduleRef.createNestApplication();
    setupApplication(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns sanitized lookup by numeroLoja and by id', async () => {
    const byNumero = await request(app.getHttpServer())
      .get('/admin/bling/orders/account-1/by-numero-loja/MAGAZORD-mag-order-1')
      .expect(200);
    const byId = await request(app.getHttpServer())
      .get('/admin/bling/orders/account-1/by-id/bling-order-1')
      .expect(200);

    expect(byNumero.body.data).toMatchObject({ found: true, count: 1 });
    expect(byId.body.data).toMatchObject({ found: true, id: 'bling-order-1' });
    expectNoSecrets([byNumero.body, byId.body]);
  });
});

function expectNoSecrets(value: unknown): void {
  const serialized = JSON.stringify(value);
  expect(serialized).not.toContain('access_token');
  expect(serialized).not.toContain('refresh_token');
  expect(serialized).not.toContain('client_secret');
  expect(serialized).not.toContain('Authorization');
  expect(serialized).not.toContain('Bearer');
  expect(serialized).not.toContain('x-admin-api-key');
  expect(serialized).not.toContain('API key');
  expect(serialized).not.toContain('<xml');
}
