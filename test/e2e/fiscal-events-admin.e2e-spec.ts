import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { FiscalEventsAdminController } from '../../src/admin/fiscal-events-admin.controller';
import { CancellationEventService } from '../../src/domain/invoices/cancellation-event.service';
import { FiscalEventMagazordSyncService } from '../../src/domain/invoices/fiscal-event-magazord-sync.service';
import { FiscalEventPreparationService } from '../../src/domain/invoices/fiscal-event-preparation.service';
import { FiscalEventReadinessService } from '../../src/domain/invoices/fiscal-event-readiness.service';
import { setupApplication } from '../../src/setup-application';

const accessKey = '35191111111111111111550010000001234567890123';
const xml = `<nfeProc><NFe><infNFe Id="NFe${accessKey}"></infNFe></NFe></nfeProc>`;

describe('Fiscal events admin e2e', () => {
  let app: INestApplication;
  const preparation = {
    prepareFiscalEventFromBling: jest.fn().mockResolvedValue({
      cancellationEventId: 'cancel-event-1',
      invoiceMappingId: 'invoice-map-1',
      orderMappingId: 'order-map-1',
      blingInvoiceId: 'bling-inv-1',
      accessKey,
      eventType: 'INVOICE_CANCELED',
      fiscalStatus: 'INVOICE_CANCELED',
      readyForMagazordFiscalEventSync: true,
      warnings: [],
      blockers: [],
      sourceHash: 'source-hash',
    }),
    prepareFiscalEventFromInvoice: jest.fn().mockResolvedValue({
      cancellationEventId: 'cancel-event-1',
      invoiceMappingId: 'invoice-map-1',
      orderMappingId: 'order-map-1',
      blingInvoiceId: 'bling-inv-1',
      accessKey,
      eventType: 'INVOICE_CANCELED',
      fiscalStatus: 'INVOICE_CANCELED',
      readyForMagazordFiscalEventSync: true,
      warnings: [],
      blockers: [],
      sourceHash: 'source-hash',
    }),
  };
  const cancellationEvents = {
    listByAccount: jest.fn().mockResolvedValue([cancellationEvent()]),
  };
  const readiness = {
    getFiscalEventReadiness: jest.fn().mockResolvedValue({
      cancellationEventId: 'cancel-event-1',
      invoiceMappingId: 'invoice-map-1',
      hasInvoiceMapping: true,
      hasAccessKey: true,
      hasMagazordInvoiceId: true,
      eventType: 'INVOICE_CANCELED',
      fiscalStatus: 'INVOICE_CANCELED',
      hasReason: true,
      readyForMagazordFiscalEventSync: true,
      warnings: [],
      blockers: [],
    }),
  };
  const sync = {
    dryRunSyncFiscalEventToMagazord: jest.fn().mockResolvedValue({
      cancellationEventId: 'cancel-event-1',
      invoiceMappingId: 'invoice-map-1',
      blingInvoiceId: 'bling-inv-1',
      magazordInvoiceId: 'mag-inv-1',
      accessKey,
      eventType: 'INVOICE_CANCELED',
      action: 'DRY_RUN',
      status: 'READY',
      ready: true,
      warnings: [],
      blockers: [],
      payloadPreview: {
        invoiceId: 'mag-inv-1',
        accessKey,
        eventType: 'INVOICE_CANCELED',
        fiscalStatus: 'INVOICE_CANCELED',
        reason: 'Cancelamento homologado',
      },
      durationMs: 1,
    }),
    syncFiscalEventToMagazord: jest.fn().mockResolvedValue({
      cancellationEventId: 'cancel-event-1',
      invoiceMappingId: 'invoice-map-1',
      blingInvoiceId: 'bling-inv-1',
      magazordInvoiceId: 'mag-inv-1',
      accessKey,
      eventType: 'INVOICE_CANCELED',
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
      controllers: [FiscalEventsAdminController],
      providers: [
        { provide: FiscalEventPreparationService, useValue: preparation },
        { provide: CancellationEventService, useValue: cancellationEvents },
        { provide: FiscalEventReadinessService, useValue: readiness },
        { provide: FiscalEventMagazordSyncService, useValue: sync },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    setupApplication(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('prepares, lists and checks fiscal event readiness safely', async () => {
    const prepared = await request(app.getHttpServer())
      .post('/admin/fiscal-events/account-1/prepare')
      .send({ event: rawFiscalEvent() })
      .expect(201);
    const fromInvoice = await request(app.getHttpServer())
      .post('/admin/invoices/account-1/mappings/bling-inv-1/fiscal-event/prepare-from-invoice')
      .send({})
      .expect(201);
    const list = await request(app.getHttpServer())
      .get('/admin/fiscal-events/account-1')
      .expect(200);
    const fiscalReadiness = await request(app.getHttpServer())
      .get('/admin/fiscal-events/account-1/cancel-event-1/readiness')
      .expect(200);

    expect(prepared.body.data.readyForMagazordFiscalEventSync).toBe(true);
    expect(fromInvoice.body.data.cancellationEventId).toBe('cancel-event-1');
    expect(list.body.data[0].rawPayload).toBeUndefined();
    expect(fiscalReadiness.body.data.readyForMagazordFiscalEventSync).toBe(true);
    expectNoSecretsOrFullXml([prepared.body, fromInvoice.body, list.body, fiscalReadiness.body]);
  });

  it('dry-runs and syncs fiscal event without returning XML or secrets', async () => {
    const dryRun = await request(app.getHttpServer())
      .post('/admin/fiscal-events/account-1/cancel-event-1/dry-run-magazord')
      .send({ force: false })
      .expect(201);
    const synced = await request(app.getHttpServer())
      .post('/admin/fiscal-events/account-1/cancel-event-1/sync-magazord')
      .send({ force: false })
      .expect(201);

    expect(dryRun.body.data).toMatchObject({ action: 'DRY_RUN', ready: true });
    expect(synced.body.data).toMatchObject({ action: 'SENT', status: 'SYNCED' });
    expect(sync.dryRunSyncFiscalEventToMagazord).toHaveBeenCalledWith(
      'account-1',
      'cancel-event-1',
      { force: false },
    );
    expect(sync.syncFiscalEventToMagazord).toHaveBeenCalledWith('account-1', 'cancel-event-1', {
      force: false,
    });
    expectNoSecretsOrFullXml([dryRun.body, synced.body]);
  });
});

function rawFiscalEvent() {
  return {
    id: 'cancel-1',
    blingInvoiceId: 'bling-inv-1',
    chaveAcesso: accessKey,
    status: 'cancelada',
    motivo: 'Cancelamento homologado',
    dataEvento: '2026-05-18T10:00:00Z',
    xml,
  };
}

function cancellationEvent() {
  return {
    id: 'cancel-event-1',
    accountId: 'account-1',
    invoiceMappingId: 'invoice-map-1',
    orderMappingId: 'order-map-1',
    eventType: 'INVOICE_CANCELED',
    blingInvoiceId: 'bling-inv-1',
    magazordInvoiceId: 'mag-inv-1',
    accessKey,
    reason: 'Cancelamento homologado',
    fiscalStatus: 'INVOICE_CANCELED',
    status: 'PENDING',
    syncStatus: 'PENDING',
    rawPayload: { xml },
    rawMagazordResponse: null,
  };
}

function expectNoSecretsOrFullXml(value: unknown): void {
  const serialized = JSON.stringify(value);
  expect(serialized).not.toContain('Authorization');
  expect(serialized).not.toContain('Bearer');
  expect(serialized).not.toContain('access_token');
  expect(serialized).not.toContain('refresh_token');
  expect(serialized).not.toContain('client_secret');
  expect(serialized).not.toContain('magazordApiToken');
  expect(serialized).not.toContain('magazordApiSecret');
  expect(serialized).not.toContain('<infNFe');
}
