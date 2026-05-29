import { Prisma } from '@prisma/client';
import { AppConfigService } from '../../src/config/app-config.service';
import {
  calculateFiscalEventSourceHash,
  normalizeFiscalEventType,
  normalizeFiscalReason,
} from '../../src/domain/invoices/invoice-cancellation-normalization';
import { CancellationEventService } from '../../src/domain/invoices/cancellation-event.service';
import { FiscalEventPreparationService } from '../../src/domain/invoices/fiscal-event-preparation.service';
import { FiscalEventReadinessService } from '../../src/domain/invoices/fiscal-event-readiness.service';
import { FiscalEventMagazordSyncService } from '../../src/domain/invoices/fiscal-event-magazord-sync.service';
import { FiscalEventNotReadyError } from '../../src/domain/invoices/invoice.errors';
import { MagazordFiscalEventsClient } from '../../src/integrations/magazord/invoices/magazord-fiscal-events.client';
import { MagazordFiscalEventPayloadSchema } from '../../src/integrations/magazord/invoices/magazord-fiscal-events.schemas';
import { BlingFiscalEventToCanonicalMapper } from '../../src/mappers/bling/bling-fiscal-event-to-canonical.mapper';
import { CanonicalFiscalEventToMagazordMapper } from '../../src/mappers/magazord/canonical-fiscal-event-to-magazord.mapper';

const accessKey = '35191111111111111111550010000001234567890123';
const xml = `<nfeProc><NFe><infNFe Id="NFe${accessKey}"></infNFe></NFe></nfeProc>`;

describe('Fiscal events sync', () => {
  it('normalizes fiscal event type, reason and source hash safely', () => {
    expect(normalizeFiscalEventType('cancelada')).toBe('INVOICE_CANCELED');
    expect(normalizeFiscalEventType('rejected')).toBe('INVOICE_REJECTED');
    expect(normalizeFiscalEventType('denegada')).toBe('INVOICE_DENIED');
    expect(normalizeFiscalEventType('em processamento')).toBe('UNKNOWN');
    expect(normalizeFiscalReason(`  motivo ${xml} `)).toContain('[xml]');
    expect(normalizeFiscalReason(`  motivo ${xml} `)).not.toContain('<infNFe');
    expect(calculateFiscalEventSourceHash({ b: 2, xml, a: 1 })).toBe(
      calculateFiscalEventSourceHash({ a: 1, b: 2, xml: '<other />' }),
    );
  });

  it('maps Bling fiscal event to canonical without keeping full XML', () => {
    const mapped = new BlingFiscalEventToCanonicalMapper().mapFiscalEvent(
      'account-1',
      rawFiscalEvent(),
    );

    expect(mapped.event).toMatchObject({
      accountId: 'account-1',
      externalSource: 'BLING',
      externalEventId: 'cancel-1',
      blingInvoiceId: 'bling-inv-1',
      accessKey,
      eventType: 'INVOICE_CANCELED',
      fiscalStatus: 'INVOICE_CANCELED',
      reason: 'Cancelamento homologado',
    });
    expect(JSON.stringify(mapped.event.rawPayload)).not.toContain('<infNFe');
    expect(mapped.warnings).toEqual([]);
  });

  it('upserts CancellationEvent idempotently and stores safe errors', async () => {
    const db = dbMock();
    const service = new CancellationEventService(db as never);
    db.cancellationEvent.findFirst.mockResolvedValueOnce(null);
    db.cancellationEvent.create.mockResolvedValue(cancellationEvent());

    const canonical = new BlingFiscalEventToCanonicalMapper().mapFiscalEvent(
      'account-1',
      rawFiscalEvent(),
    ).event;
    await service.upsertFromCanonicalFiscalEvent('account-1', canonical, {
      invoiceMappingId: 'invoice-map-1',
    });

    expect(db.cancellationEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          accountId: 'account-1',
          eventType: 'INVOICE_CANCELED',
          accessKey,
          rawPayload: expect.not.objectContaining({ xml }),
        }),
      }),
    );

    await service.markError('cancel-event-1', `${xml} Authorization: Bearer secret`);
    expect(JSON.stringify(db.cancellationEvent.update.mock.calls.at(-1))).not.toContain('<infNFe');
    expect(JSON.stringify(db.cancellationEvent.update.mock.calls.at(-1))).not.toContain('Bearer');
  });

  it('prepares a fiscal event, links invoice and calculates readiness', async () => {
    const cancellationEvents = {
      upsertFromCanonicalFiscalEvent: jest.fn().mockResolvedValue(cancellationEvent()),
    };
    const invoices = {
      findByBlingInvoiceId: jest.fn().mockResolvedValue(invoiceMapping()),
      findByAccessKey: jest.fn().mockResolvedValue(null),
      updateFiscalStatus: jest.fn().mockResolvedValue(invoiceMapping({ status: 'CANCELLED' })),
    };
    const service = new FiscalEventPreparationService(
      cancellationEvents as never,
      invoices as never,
      { findById: jest.fn().mockResolvedValue(orderMapping()) } as never,
      new FiscalEventReadinessService({} as never, {} as never),
      { logInfo: jest.fn(), logSuccess: jest.fn(), logError: jest.fn() } as never,
    );

    const result = await service.prepareFiscalEventFromBling('account-1', rawFiscalEvent());

    expect(result).toMatchObject({
      cancellationEventId: 'cancel-event-1',
      invoiceMappingId: 'invoice-map-1',
      eventType: 'INVOICE_CANCELED',
      readyForMagazordFiscalEventSync: true,
    });
    expect(invoices.updateFiscalStatus).toHaveBeenCalledWith(
      'invoice-map-1',
      'CANCELLED',
      'INVOICE_CANCELED',
    );
  });

  it('readiness blocks UNKNOWN and missing access key', () => {
    const readiness = new FiscalEventReadinessService({} as never, {} as never);
    expect(readiness.build(cancellationEvent()).readyForMagazordFiscalEventSync).toBe(true);
    expect(readiness.build(cancellationEvent({ eventType: 'UNKNOWN' })).blockers).toContain(
      'FISCAL_EVENT_TYPE_UNKNOWN',
    );
    expect(readiness.build(cancellationEvent({ accessKey: null })).blockers).toContain(
      'ACCESS_KEY_INVALID',
    );
  });

  it('maps canonical fiscal event to Magazord payload with blockers and no raw XML', () => {
    const canonical = new BlingFiscalEventToCanonicalMapper().mapFiscalEvent(
      'account-1',
      rawFiscalEvent(),
    ).event;
    const mapped = new CanonicalFiscalEventToMagazordMapper().map(
      canonical,
      cancellationEvent(),
      invoiceMapping(),
      orderMapping(),
      { requireReason: true, requireMagazordInvoiceId: false },
    );

    expect(MagazordFiscalEventPayloadSchema.parse(mapped.payload)).toMatchObject({
      accessKey,
      eventType: 'INVOICE_CANCELED',
      fiscalStatus: 'INVOICE_CANCELED',
    });
    expect(mapped.missingRequirements).toEqual([]);
    expect(JSON.stringify(mapped.payload)).not.toContain('<infNFe');

    const blocked = new CanonicalFiscalEventToMagazordMapper().map(
      { ...canonical, eventType: 'UNKNOWN', accessKey: null, reason: null },
      cancellationEvent({
        eventType: 'UNKNOWN',
        accessKey: null,
        reason: null,
        magazordInvoiceId: null,
      }),
      null,
      null,
      { requireReason: true, requireMagazordInvoiceId: true },
    );
    expect(blocked.missingRequirements).toEqual(
      expect.arrayContaining([
        'ACCESS_KEY_INVALID',
        'FISCAL_EVENT_TYPE_UNKNOWN',
        'MAGAZORD_INVOICE_ID_MISSING',
      ]),
    );
  });

  it('MagazordFiscalEventsClient upserts by access key and uses configured paths', async () => {
    const requests: { path: string; method: string; body?: unknown }[] = [];
    const client = new MagazordFiscalEventsClient(
      magazordConfig() as AppConfigService,
      {
        createForAccount: jest.fn().mockResolvedValue({
          get: jest.fn().mockImplementation((path: string) => {
            requests.push({ path, method: 'GET' });
            return Promise.resolve({
              data: path.includes('11111111111111111111111111111111111111111111')
                ? { found: false }
                : { id: 'event-existing', accessKey },
            });
          }),
          post: jest.fn().mockImplementation((path: string, body: unknown) => {
            requests.push({ path, method: 'POST', body });
            return Promise.resolve({
              data: { id: 'event-new', accessKey, eventType: 'INVOICE_CANCELED', status: 'SYNCED' },
            });
          }),
        }),
      } as never,
    );

    const existing = await client.upsertFiscalEvent('account-1', magazordPayload());
    const created = await client.upsertFiscalEvent('account-1', {
      ...magazordPayload(),
      accessKey: '11111111111111111111111111111111111111111111',
      chaveAcesso: '11111111111111111111111111111111111111111111',
    });

    expect(existing).toMatchObject({ action: 'SKIPPED', eventId: 'event-existing' });
    expect(created).toMatchObject({ action: 'SENT', eventId: 'event-new' });
    expect(requests.map((request) => `${request.method} ${request.path}`)).toEqual([
      `GET /notas-fiscais/eventos?chaveAcesso=${accessKey}`,
      'GET /notas-fiscais/eventos?chaveAcesso=11111111111111111111111111111111111111111111',
      'POST /notas-fiscais/mag-inv-1/cancelamento',
    ]);
    expect(JSON.stringify(created)).not.toContain('magazordApiToken');
  });

  it('dry-runs and syncs fiscal event to Magazord with SKIPPED behavior', async () => {
    const { service, mocks } = makeSyncService();

    const dryRun = await service.dryRunSyncFiscalEventToMagazord('account-1', 'cancel-event-1');
    expect(dryRun).toMatchObject({ action: 'DRY_RUN', ready: true });
    expect(JSON.stringify(dryRun)).not.toContain('<infNFe');
    expect(mocks.magazordFiscalEvents.upsertFiscalEvent).not.toHaveBeenCalled();

    const synced = await service.syncFiscalEventToMagazord('account-1', 'cancel-event-1');
    expect(synced).toMatchObject({ action: 'SENT', status: 'SYNCED' });
    expect(mocks.cancellationEvents.markSynced).toHaveBeenCalled();

    mocks.cancellationEvents.getById.mockResolvedValue(cancellationEvent({ syncStatus: 'SYNCED' }));
    const repeated = await service.syncFiscalEventToMagazord('account-1', 'cancel-event-1');
    expect(repeated.action).toBe('SKIPPED');
  });

  it('blocks not-ready fiscal events before calling Magazord', async () => {
    const { service, mocks } = makeSyncService(['ACCESS_KEY_INVALID']);
    mocks.cancellationEvents.getById.mockResolvedValue(cancellationEvent({ accessKey: null }));

    await expect(service.syncFiscalEventToMagazord('account-1', 'cancel-event-1')).rejects.toThrow(
      FiscalEventNotReadyError,
    );
    expect(mocks.magazordFiscalEvents.upsertFiscalEvent).not.toHaveBeenCalled();
  });
});

function rawFiscalEvent(overrides: Record<string, unknown> = {}) {
  return {
    id: 'cancel-1',
    blingInvoiceId: 'bling-inv-1',
    chaveAcesso: accessKey,
    status: 'cancelada',
    motivo: 'Cancelamento homologado',
    dataEvento: '2026-05-18T10:00:00Z',
    xml,
    ...overrides,
  };
}

function cancellationEvent(overrides: Record<string, unknown> = {}) {
  return {
    id: 'cancel-event-1',
    accountId: 'account-1',
    invoiceMappingId: 'invoice-map-1',
    orderMappingId: 'order-map-1',
    source: 'BLING',
    eventType: 'INVOICE_CANCELED',
    externalEventId: 'cancel-1',
    blingInvoiceId: 'bling-inv-1',
    magazordInvoiceId: 'mag-inv-1',
    accessKey,
    reason: 'Cancelamento homologado',
    fiscalStatus: 'INVOICE_CANCELED',
    eventDate: new Date('2026-05-18T10:00:00Z'),
    status: 'PENDING',
    syncStatus: 'PENDING',
    rawPayload: {},
    rawMagazordResponse: null,
    sourceHash: 'source-hash',
    targetHash: null,
    lastSyncedAt: null,
    lastError: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as never;
}

function invoiceMapping(overrides: Record<string, unknown> = {}) {
  return {
    id: 'invoice-map-1',
    accountId: 'account-1',
    orderMappingId: 'order-map-1',
    blingInvoiceId: 'bling-inv-1',
    magazordInvoiceId: 'mag-inv-1',
    blingOrderId: 'bling-order-1',
    magazordOrderId: 'mag-order-1',
    invoiceNumber: '123',
    invoiceSeries: '1',
    accessKey,
    xml,
    xmlHash: 'xml-hash',
    status: 'CANCELLED',
    fiscalStatus: 'INVOICE_CANCELED',
    totalAmount: new Prisma.Decimal(99.9),
    rawBlingPayload: {},
    rawMagazordResponse: null,
    lastError: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as never;
}

function orderMapping(overrides: Record<string, unknown> = {}) {
  return {
    id: 'order-map-1',
    accountId: 'account-1',
    magazordOrderId: 'mag-order-1',
    blingOrderId: 'bling-order-1',
    ...overrides,
  } as never;
}

function magazordPayload() {
  return {
    invoiceId: 'mag-inv-1',
    magazordInvoiceId: 'mag-inv-1',
    accessKey,
    chaveAcesso: accessKey,
    eventType: 'INVOICE_CANCELED' as const,
    fiscalStatus: 'INVOICE_CANCELED',
    reason: 'Cancelamento homologado',
    motivo: 'Cancelamento homologado',
    cancellationEventId: 'cancel-event-1',
    blingInvoiceId: 'bling-inv-1',
  };
}

function magazordConfig(): Partial<AppConfigService> {
  return {
    magazordInvoiceCancelPath: '/notas-fiscais/{invoiceId}/cancelamento',
    magazordInvoiceFiscalEventPath: '/notas-fiscais/{invoiceId}/eventos',
    magazordInvoiceFiscalEventByAccessKeyPath: '/notas-fiscais/eventos?chaveAcesso={accessKey}',
  };
}

function makeSyncService(blockers: string[] = []) {
  const cancellationEvents = {
    getById: jest.fn().mockResolvedValue(cancellationEvent()),
    findById: jest.fn().mockResolvedValue(cancellationEvent()),
    markSkipped: jest.fn().mockResolvedValue(cancellationEvent({ status: 'SKIPPED' })),
    markError: jest.fn().mockResolvedValue(cancellationEvent({ status: 'ERROR' })),
    markSynced: jest.fn().mockResolvedValue(cancellationEvent({ syncStatus: 'SYNCED' })),
  };
  const invoices = {
    findById: jest.fn().mockResolvedValue(invoiceMapping()),
    findByAccessKey: jest.fn().mockResolvedValue(invoiceMapping()),
  };
  const orders = { findById: jest.fn().mockResolvedValue(orderMapping()) };
  const readiness = {
    build: jest.fn().mockImplementation((event) => ({
      readyForMagazordFiscalEventSync: blockers.length === 0 && Boolean(event.accessKey),
      warnings: [],
      blockers,
    })),
  };
  const magazordFiscalEvents = {
    upsertFiscalEvent: jest.fn().mockResolvedValue({
      action: 'SENT',
      eventId: 'event-1',
      response: { id: 'event-1', accessKey, eventType: 'INVOICE_CANCELED', status: 'SYNCED' },
    }),
  };
  const idempotency = {
    buildKey: jest.fn().mockReturnValue('idem-key'),
    acquireLock: jest.fn().mockResolvedValue({}),
    markCompleted: jest.fn().mockResolvedValue({}),
    markFailed: jest.fn().mockResolvedValue({}),
  };
  const syncLog = {
    logInfo: jest.fn().mockResolvedValue({}),
    logSuccess: jest.fn().mockResolvedValue({}),
    logError: jest.fn().mockResolvedValue({}),
  };

  return {
    service: new FiscalEventMagazordSyncService(
      {
        magazordFiscalEventRequireReason: true,
        magazordFiscalEventRequireMagazordInvoiceId: false,
      } as AppConfigService,
      cancellationEvents as never,
      invoices as never,
      orders as never,
      readiness as never,
      magazordFiscalEvents as never,
      idempotency as never,
      syncLog as never,
    ),
    mocks: { cancellationEvents, magazordFiscalEvents },
  };
}

function dbMock() {
  return {
    cancellationEvent: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };
}
