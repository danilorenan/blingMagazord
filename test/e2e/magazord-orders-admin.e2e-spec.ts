import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { MagazordOrdersAdminController } from '../../src/admin/magazord-orders-admin.controller';
import { OrderBlingSyncService } from '../../src/domain/orders/order-bling-sync.service';
import { OrderItemMappingService } from '../../src/domain/orders/order-item-mapping.service';
import { OrderMappingService } from '../../src/domain/orders/order-mapping.service';
import { OrderPreparationService } from '../../src/domain/orders/order-preparation.service';
import { OrderReadinessService } from '../../src/domain/orders/order-readiness.service';
import { MagazordOrdersClient } from '../../src/integrations/magazord/orders/magazord-orders.client';
import { setupApplication } from '../../src/setup-application';

describe('Magazord orders admin e2e', () => {
  let app: INestApplication;
  const preparation = {
    prepareMagazordOrder: jest.fn().mockResolvedValue({
      orderMappingId: 'order-map-1',
      magazordOrderId: 'mag-order-1',
      orderNumber: '1001',
      itemCount: 1,
      unresolvedItemCount: 0,
      readyForBlingOrderSync: true,
      warnings: [],
      errors: [],
      sourceHash: 'hash-1',
    }),
  };
  const mappings = {
    listByAccount: jest
      .fn()
      .mockResolvedValue([{ id: 'order-map-1', magazordOrderId: 'mag-order-1' }]),
    getByMagazordOrderId: jest
      .fn()
      .mockResolvedValue({ id: 'order-map-1', magazordOrderId: 'mag-order-1' }),
  };
  const items = {
    listByOrder: jest.fn().mockResolvedValue([{ id: 'item-map-1', sku: 'SKU-001' }]),
  };
  const readiness = {
    getOrderReadiness: jest.fn().mockResolvedValue({
      orderMappingId: 'order-map-1',
      magazordOrderId: 'mag-order-1',
      readyForBlingOrderSync: true,
      blockers: [],
      warnings: [],
    }),
  };
  const client = {
    getOrderById: jest.fn().mockResolvedValue({ id: 'mag-order-1', numero: '1001' }),
  };
  const orderBlingSync = {
    dryRunSyncOrderToBling: jest.fn().mockResolvedValue({
      orderMappingId: 'order-map-1',
      magazordOrderId: 'mag-order-1',
      action: 'DRY_RUN',
      status: 'READY',
      ready: true,
      warnings: [],
      blockers: [],
      payloadPreview: {
        numeroLoja: 'MAGAZORD-mag-order-1',
        contato: { nome: 'Cliente Teste' },
        itens: [{ codigo: 'SKU-001', descricao: 'Produto Teste', quantidade: 1, valor: 99.9 }],
      },
      durationMs: 1,
    }),
    syncOrderToBling: jest.fn().mockResolvedValue({
      orderMappingId: 'order-map-1',
      magazordOrderId: 'mag-order-1',
      blingOrderId: 'bling-order-1',
      action: 'CREATED',
      status: 'SYNCED',
      ready: true,
      warnings: [],
      blockers: [],
      durationMs: 1,
    }),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [MagazordOrdersAdminController],
      providers: [
        { provide: OrderPreparationService, useValue: preparation },
        { provide: OrderMappingService, useValue: mappings },
        { provide: OrderItemMappingService, useValue: items },
        { provide: OrderReadinessService, useValue: readiness },
        { provide: MagazordOrdersClient, useValue: client },
        { provide: OrderBlingSyncService, useValue: orderBlingSync },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    setupApplication(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('prepares order and exposes mappings/readiness/items without secrets', async () => {
    const prepared = await request(app.getHttpServer())
      .post('/admin/magazord/orders/account-1/prepare')
      .send({ order: rawOrder() })
      .expect(201);
    const list = await request(app.getHttpServer())
      .get('/admin/orders/account-1/mappings')
      .expect(200);
    const detail = await request(app.getHttpServer())
      .get('/admin/orders/account-1/mappings/mag-order-1')
      .expect(200);
    const orderItems = await request(app.getHttpServer())
      .get('/admin/orders/account-1/mappings/mag-order-1/items')
      .expect(200);
    const orderReadiness = await request(app.getHttpServer())
      .get('/admin/orders/account-1/mappings/mag-order-1/readiness')
      .expect(200);

    expect(prepared.body.data.readyForBlingOrderSync).toBe(true);
    expect(list.body.data).toHaveLength(1);
    expect(detail.body.data.magazordOrderId).toBe('mag-order-1');
    expect(orderItems.body.data[0].sku).toBe('SKU-001');
    expect(orderReadiness.body.data.readyForBlingOrderSync).toBe(true);
    expectNoSecrets([prepared.body, list.body, detail.body, orderItems.body, orderReadiness.body]);
  });

  it('fetches Magazord order through mocked client and never creates Bling order', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/magazord/orders/account-1/mag-order-1')
      .expect(200);
    expect(response.body.data.id).toBe('mag-order-1');
    expect(client.getOrderById).toHaveBeenCalledWith('account-1', 'mag-order-1');
    expectNoSecrets(response.body);
  });

  it('dry-runs and syncs Bling order through mocked service without secrets', async () => {
    const dryRun = await request(app.getHttpServer())
      .post('/admin/orders/account-1/mappings/mag-order-1/dry-run-bling')
      .send({ force: false })
      .expect(201);
    const sync = await request(app.getHttpServer())
      .post('/admin/orders/account-1/mappings/mag-order-1/sync-bling')
      .send({ force: false })
      .expect(201);
    const preview = await request(app.getHttpServer())
      .get('/admin/orders/account-1/mappings/mag-order-1/bling-payload-preview')
      .expect(200);

    expect(dryRun.body.data.action).toBe('DRY_RUN');
    expect(sync.body.data.blingOrderId).toBe('bling-order-1');
    expect(preview.body.data.payloadPreview.numeroLoja).toBe('MAGAZORD-mag-order-1');
    expectNoSecrets([dryRun.body, sync.body, preview.body]);
  });
});

function rawOrder() {
  return {
    id: 'mag-order-1',
    numero: '1001',
    cliente: { nome: 'Cliente Teste', documento: '12345678901' },
    enderecoEntrega: {
      logradouro: 'Rua Teste',
      numero: '123',
      cidade: 'Sao Paulo',
      uf: 'SP',
      cep: '01001000',
    },
    itens: [{ id: 'item-1', sku: 'SKU-001', quantidade: 1, valorUnitario: 99.9, valorTotal: 99.9 }],
    valorTotal: 99.9,
  };
}

function expectNoSecrets(value: unknown): void {
  const serialized = JSON.stringify(value);
  expect(serialized).not.toContain('Authorization');
  expect(serialized).not.toContain('Bearer');
  expect(serialized).not.toContain('access_token');
  expect(serialized).not.toContain('refresh_token');
  expect(serialized).not.toContain('magazordApiToken');
  expect(serialized).not.toContain('magazordApiSecret');
}
