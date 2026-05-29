import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { BlingInvoicesAdminController } from '../../src/admin/bling-invoices-admin.controller';
import { InvoiceMappingRepository } from '../../src/domain/invoices/invoice-mapping.repository';
import { InvoiceMagazordSyncService } from '../../src/domain/invoices/invoice-magazord-sync.service';
import { InvoicePreparationService } from '../../src/domain/invoices/invoice-preparation.service';
import { InvoiceReadinessService } from '../../src/domain/invoices/invoice-readiness.service';
import { BlingInvoicesClient } from '../../src/integrations/bling/invoices/bling-invoices.client';
import { setupApplication } from '../../src/setup-application';

const xml =
  '<nfeProc><NFe><infNFe Id="NFe35191111111111111111550010000001234567890123"></infNFe></NFe></nfeProc>';

describe('Bling invoices admin e2e', () => {
  let app: INestApplication;
  const preparation = {
    prepareBlingInvoice: jest.fn().mockResolvedValue({
      invoiceMappingId: 'invoice-map-1',
      blingInvoiceId: 'bling-inv-1',
      orderMappingId: 'order-map-1',
      accessKey: '35191111111111111111550010000001234567890123',
      invoiceNumber: '123',
      series: '1',
      status: 'AUTHORIZED',
      readyForMagazordInvoiceSync: true,
      warnings: [],
      blockers: [],
      sourceHash: 'source-hash',
      xmlHash: 'xml-hash',
    }),
  };
  const mappings = {
    listByAccount: jest.fn().mockResolvedValue([invoiceMapping()]),
    getByBlingInvoiceId: jest.fn().mockResolvedValue(invoiceMapping()),
  };
  const readiness = {
    getInvoiceReadiness: jest.fn().mockResolvedValue({
      invoiceMappingId: 'invoice-map-1',
      blingInvoiceId: 'bling-inv-1',
      hasAccessKey: true,
      hasXml: true,
      hasXmlHash: true,
      status: 'AUTHORIZED',
      readyForMagazordInvoiceSync: true,
      warnings: [],
      blockers: [],
    }),
  };
  const client = {
    getInvoiceById: jest.fn().mockResolvedValue({ id: 'bling-inv-1', numero: '123' }),
    getInvoiceXml: jest.fn().mockResolvedValue({ xml, rawPayload: { xml } }),
  };
  const magazordSync = {
    dryRunSyncInvoiceToMagazord: jest.fn().mockResolvedValue({
      invoiceMappingId: 'invoice-map-1',
      blingInvoiceId: 'bling-inv-1',
      magazordInvoiceId: null,
      accessKey: '35191111111111111111550010000001234567890123',
      invoiceNumber: '123',
      series: '1',
      action: 'DRY_RUN',
      status: 'READY',
      ready: true,
      warnings: [],
      blockers: [],
      payloadPreview: {
        accessKey: '35191111111111111111550010000001234567890123',
        invoiceNumber: '123',
        series: '1',
        hasXml: true,
        xmlHash: 'xml-hash',
        xmlSize: xml.length,
      },
      durationMs: 1,
    }),
    syncInvoiceToMagazord: jest.fn().mockResolvedValue({
      invoiceMappingId: 'invoice-map-1',
      blingInvoiceId: 'bling-inv-1',
      magazordInvoiceId: 'mag-inv-1',
      accessKey: '35191111111111111111550010000001234567890123',
      invoiceNumber: '123',
      series: '1',
      action: 'SENT',
      status: 'SYNCED',
      ready: true,
      warnings: [],
      blockers: [],
      durationMs: 1,
    }),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [BlingInvoicesAdminController],
      providers: [
        { provide: InvoicePreparationService, useValue: preparation },
        { provide: InvoiceMappingRepository, useValue: mappings },
        { provide: InvoiceReadinessService, useValue: readiness },
        { provide: BlingInvoicesClient, useValue: client },
        { provide: InvoiceMagazordSyncService, useValue: magazordSync },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    setupApplication(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('prepares invoice and exposes list/detail/readiness/xml summary safely', async () => {
    const prepared = await request(app.getHttpServer())
      .post('/admin/bling/invoices/account-1/prepare')
      .send({ invoice: rawInvoice() })
      .expect(201);
    const list = await request(app.getHttpServer())
      .get('/admin/invoices/account-1/mappings')
      .expect(200);
    const detail = await request(app.getHttpServer())
      .get('/admin/invoices/account-1/mappings/bling-inv-1')
      .expect(200);
    const invoiceReadiness = await request(app.getHttpServer())
      .get('/admin/invoices/account-1/mappings/bling-inv-1/readiness')
      .expect(200);
    const summary = await request(app.getHttpServer())
      .get('/admin/invoices/account-1/mappings/bling-inv-1/xml-summary')
      .expect(200);

    expect(prepared.body.data.readyForMagazordInvoiceSync).toBe(true);
    expect(list.body.data[0].hasXml).toBe(true);
    expect(detail.body.data.hasXml).toBe(true);
    expect(invoiceReadiness.body.data.readyForMagazordInvoiceSync).toBe(true);
    expect(summary.body.data).toMatchObject({ hasXml: true, size: xml.length });
    expectNoSecretsOrFullXml([
      prepared.body,
      list.body,
      detail.body,
      invoiceReadiness.body,
      summary.body,
    ]);
  });

  it('fetches Bling invoice and XML summary through mocked client without real network', async () => {
    const invoice = await request(app.getHttpServer())
      .get('/admin/bling/invoices/account-1/bling-inv-1')
      .expect(200);
    const xmlSummary = await request(app.getHttpServer())
      .get('/admin/bling/invoices/account-1/bling-inv-1/xml')
      .expect(200);

    expect(invoice.body.data.id).toBe('bling-inv-1');
    expect(xmlSummary.body.data.hasXml).toBe(true);
    expect(client.getInvoiceById).toHaveBeenCalledWith('account-1', 'bling-inv-1');
    expect(client.getInvoiceXml).toHaveBeenCalledWith('account-1', 'bling-inv-1');
    expectNoSecretsOrFullXml([invoice.body, xmlSummary.body]);
  });

  it('dry-runs, previews and syncs invoice to Magazord without returning full XML', async () => {
    const dryRun = await request(app.getHttpServer())
      .post('/admin/invoices/account-1/mappings/bling-inv-1/dry-run-magazord')
      .send({ force: false })
      .expect(201);
    const preview = await request(app.getHttpServer())
      .get('/admin/invoices/account-1/mappings/bling-inv-1/magazord-payload-preview')
      .expect(200);
    const synced = await request(app.getHttpServer())
      .post('/admin/invoices/account-1/mappings/bling-inv-1/sync-magazord')
      .send({ force: false })
      .expect(201);

    expect(dryRun.body.data).toMatchObject({ action: 'DRY_RUN', ready: true });
    expect(preview.body.data).toMatchObject({ hasXml: true, xmlHash: 'xml-hash' });
    expect(synced.body.data).toMatchObject({
      action: 'SENT',
      status: 'SYNCED',
      magazordInvoiceId: 'mag-inv-1',
    });
    expect(magazordSync.dryRunSyncInvoiceToMagazord).toHaveBeenCalledWith(
      'account-1',
      'bling-inv-1',
      { force: false },
    );
    expect(magazordSync.syncInvoiceToMagazord).toHaveBeenCalledWith('account-1', 'bling-inv-1', {
      force: false,
    });
    expectNoSecretsOrFullXml([dryRun.body, preview.body, synced.body]);
  });
});

function rawInvoice() {
  return {
    id: 'bling-inv-1',
    numero: '123',
    serie: '1',
    chaveAcesso: '35191111111111111111550010000001234567890123',
    status: 'autorizada',
    pedidoId: 'bling-order-1',
    xml,
    valorNota: 99.9,
  };
}

function invoiceMapping() {
  return {
    id: 'invoice-map-1',
    accountId: 'account-1',
    orderMappingId: 'order-map-1',
    blingInvoiceId: 'bling-inv-1',
    invoiceNumber: '123',
    invoiceSeries: '1',
    accessKey: '35191111111111111111550010000001234567890123',
    xml,
    xmlHash: 'xml-hash',
    status: 'AUTHORIZED',
    fiscalStatus: 'AUTHORIZED',
  };
}

function expectNoSecretsOrFullXml(value: unknown): void {
  const serialized = JSON.stringify(value);
  expect(serialized).not.toContain('Authorization');
  expect(serialized).not.toContain('Bearer');
  expect(serialized).not.toContain('access_token');
  expect(serialized).not.toContain('refresh_token');
  expect(serialized).not.toContain('client_secret');
  expect(serialized).not.toContain('<infNFe');
}
