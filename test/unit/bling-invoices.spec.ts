import { Prisma } from '@prisma/client';
import { AppConfigService } from '../../src/config/app-config.service';
import {
  calculateInvoiceSourceHash,
  calculateXmlHash,
  normalizeAccessKey,
  normalizeInvoiceExternalId,
  normalizeInvoiceMoney,
  normalizeInvoiceStatus,
  sanitizeInvoiceXmlForLogs,
} from '../../src/domain/invoices/invoice-normalization';
import {
  InvoiceDataValidationError,
  InvoiceMagazordSyncNotReadyError,
} from '../../src/domain/invoices/invoice.errors';
import { InvoiceMagazordSyncService } from '../../src/domain/invoices/invoice-magazord-sync.service';
import { InvoiceMappingRepository } from '../../src/domain/invoices/invoice-mapping.repository';
import { InvoicePreparationService } from '../../src/domain/invoices/invoice-preparation.service';
import { InvoiceReadinessService } from '../../src/domain/invoices/invoice-readiness.service';
import { BlingInvoicesClient } from '../../src/integrations/bling/invoices/bling-invoices.client';
import {
  BlingInvoiceRawSchema,
  BlingInvoiceXmlResponseSchema,
} from '../../src/integrations/bling/invoices/bling-invoices.schemas';
import { MagazordInvoicesClient } from '../../src/integrations/magazord/invoices/magazord-invoices.client';
import { MagazordInvoicePayloadSchema } from '../../src/integrations/magazord/invoices/magazord-invoices.schemas';
import { BlingInvoiceToCanonicalMapper } from '../../src/mappers/bling/bling-invoice-to-canonical.mapper';
import { CanonicalInvoiceToMagazordInvoiceMapper } from '../../src/mappers/magazord/canonical-invoice-to-magazord-invoice.mapper';
import { ExternalHttpClient } from '../../src/http/external-http-client';
import { ExternalHttpClientMetrics } from '../../src/http/external-http-client.metrics';
import {
  ExternalHttpTransport,
  NormalizedExternalHttpRequest,
} from '../../src/http/external-http-client.types';
import { RateLimitService } from '../../src/http/rate-limit/rate-limit.service';
import { InMemoryRateLimitStore } from '../../src/http/rate-limit/in-memory-rate-limit-store';
import { RetryPolicyService } from '../../src/domain/sync/retry-policy.service';
import { SecretRedactionService } from '../../src/security/secret-redaction.service';

const accessKey = '35191111111111111111550010000001234567890123';
const xml = `<nfeProc><NFe><infNFe Id="NFe${accessKey}"></infNFe></NFe></nfeProc>`;

class CapturingTransport implements ExternalHttpTransport {
  requests: NormalizedExternalHttpRequest[] = [];
  constructor(private readonly responses: unknown[]) {}

  // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
  request = async <T>(request: NormalizedExternalHttpRequest) => {
    this.requests.push(request);
    return { status: 200, statusText: 'OK', headers: {}, data: this.responses.shift() as T };
  };
}

describe('Bling invoices preparation', () => {
  it('normalizes fiscal fields without exposing full XML', () => {
    expect(normalizeInvoiceExternalId(123)).toBe('123');
    expect(() => normalizeInvoiceExternalId('')).toThrow(InvoiceDataValidationError);
    expect(normalizeAccessKey(`NFe ${accessKey}`)).toBe(accessKey);
    expect(normalizeAccessKey('123')).toBeNull();
    expect(normalizeInvoiceStatus('autorizada')).toBe('AUTHORIZED');
    expect(normalizeInvoiceStatus('cancelada')).toBe('CANCELED');
    expect(normalizeInvoiceMoney('R$ 99,90')).toBe(99.9);
    expect(() => normalizeInvoiceMoney(-1)).toThrow(InvoiceDataValidationError);
    expect(calculateXmlHash(xml)).toHaveLength(64);
    expect(calculateInvoiceSourceHash({ b: 2, a: 1 })).toBe(
      calculateInvoiceSourceHash({ a: 1, b: 2 }),
    );
    expect(sanitizeInvoiceXmlForLogs(xml)).not.toContain('<infNFe');
  });

  it('accepts flexible Bling invoice schemas', () => {
    expect(BlingInvoiceRawSchema.parse(rawInvoice()).id).toBe('bling-inv-1');
    expect(BlingInvoiceRawSchema.parse({ ...rawInvoice(), id: 123 }).id).toBe(123);
    expect(BlingInvoiceXmlResponseSchema.parse({ conteudo: xml }).xml).toBe(xml);
  });

  it('maps Bling invoice to canonical invoice with warnings', () => {
    const mapped = new BlingInvoiceToCanonicalMapper().mapInvoice('account-1', rawInvoice());
    expect(mapped.invoice).toMatchObject({
      externalSource: 'BLING',
      externalId: 'bling-inv-1',
      accessKey,
      status: 'AUTHORIZED',
      fiscalStatus: 'AUTHORIZED',
      blingOrderId: 'bling-order-1',
      xmlHash: calculateXmlHash(xml),
      totalAmount: 99.9,
    });
    expect(mapped.warnings).toEqual([]);

    const invalidKey = new BlingInvoiceToCanonicalMapper().mapInvoice('account-1', {
      ...rawInvoice(),
      chaveAcesso: '123',
      xml: undefined,
    });
    expect(invalidKey.warnings).toEqual(
      expect.arrayContaining(['ACCESS_KEY_INVALID_OR_MISSING', 'INVOICE_XML_MISSING']),
    );
  });

  it('upserts InvoiceMapping idempotently and stores safe error data', async () => {
    const db = dbMock();
    const repository = new InvoiceMappingRepository(db as never);
    db.invoiceMapping.findUnique.mockResolvedValue(null);
    db.invoiceMapping.create.mockResolvedValue(invoiceMapping());

    const canonical = new BlingInvoiceToCanonicalMapper().mapInvoice(
      'account-1',
      rawInvoice(),
    ).invoice;
    await repository.upsertFromCanonicalInvoice('account-1', canonical, 'order-map-1');

    expect(db.invoiceMapping.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          accountId: 'account-1',
          blingInvoiceId: 'bling-inv-1',
          accessKey,
          xmlHash: calculateXmlHash(xml),
          rawBlingPayload: expect.not.objectContaining({ xml }),
        }),
      }),
    );

    await repository.markError('invoice-map-1', `${xml} access_token=secret`);
    expect(JSON.stringify(db.invoiceMapping.update.mock.calls.at(-1))).not.toContain(xml);
  });

  it('prepares invoices, links to OrderMapping and calculates readiness', async () => {
    const invoice = invoiceMapping();
    const preparation = new InvoicePreparationService(
      { upsertFromCanonicalInvoice: jest.fn().mockResolvedValue(invoice) } as never,
      { findByBlingOrderId: jest.fn().mockResolvedValue({ id: 'order-map-1' }) } as never,
      {
        build: jest
          .fn()
          .mockReturnValue({ readyForMagazordInvoiceSync: true, warnings: [], blockers: [] }),
      } as never,
      { logInfo: jest.fn(), logSuccess: jest.fn(), logError: jest.fn() } as never,
    );

    const result = await preparation.prepareBlingInvoice('account-1', rawInvoice());
    expect(result.readyForMagazordInvoiceSync).toBe(true);
    expect(result.xmlHash).toBe(calculateXmlHash(xml));
  });

  it('invoice readiness blocks missing XML and canceled invoices', () => {
    const readiness = new InvoiceReadinessService({} as never);
    expect(readiness.build(invoiceMapping()).readyForMagazordInvoiceSync).toBe(true);
    expect(readiness.build(invoiceMapping({ xml: null, xmlHash: null })).blockers).toContain(
      'INVOICE_XML_MISSING',
    );
    expect(readiness.build(invoiceMapping({ status: 'CANCELLED' })).blockers).toContain(
      'INVOICE_CANCELLED',
    );
  });

  it('BlingInvoicesClient uses configured paths, fake transport and internal token only', async () => {
    const transport = new CapturingTransport([
      { data: [rawInvoice()] },
      { data: rawInvoice() },
      { conteudo: xml },
      { data: [rawInvoice()] },
    ]);
    const client = new BlingInvoicesClient(
      {
        blingInvoicesPath: '/notas/fiscais',
        blingInvoiceByIdPath: '/notas/fiscais/{id}',
        blingInvoiceXmlPath: '/notas/fiscais/{id}/xml',
        blingInvoiceByOrderIdPath: '/notas/fiscais?pedidoId={blingOrderId}',
      } as AppConfigService,
      { getValidAccessToken: jest.fn().mockResolvedValue('bling-token') } as never,
      {
        createApiClient: () =>
          new ExternalHttpClient(
            { providerName: 'BLING', baseUrl: 'https://api.bling.test', timeoutMs: 1000 },
            transport,
            new SecretRedactionService(),
            new RetryPolicyService(),
            new RateLimitService(new InMemoryRateLimitStore()),
            new ExternalHttpClientMetrics(),
            'test',
            undefined,
            async () => undefined,
          ),
      } as never,
    );

    await expect(client.listInvoices('account-1')).resolves.toHaveLength(1);
    await expect(client.getInvoiceById('account-1', 'bling-inv-1')).resolves.toMatchObject({
      id: 'bling-inv-1',
    });
    await expect(client.getInvoiceXml('account-1', 'bling-inv-1')).resolves.toMatchObject({ xml });
    await expect(
      client.listInvoicesByBlingOrderId('account-1', 'bling-order-1'),
    ).resolves.toHaveLength(1);
    expect(transport.requests.map((request) => request.path)).toEqual([
      '/notas/fiscais',
      '/notas/fiscais/bling-inv-1',
      '/notas/fiscais/bling-inv-1/xml',
      '/notas/fiscais?pedidoId=bling-order-1',
    ]);
    expect(transport.requests[0]?.headers.authorization).toBe('Bearer bling-token');
    expect(JSON.stringify(transport.requests)).toContain('Bearer');
  });

  it('validates and previews Magazord invoice payload without full XML', () => {
    const canonical = new BlingInvoiceToCanonicalMapper().mapInvoice(
      'account-1',
      rawInvoice(),
    ).invoice;
    const mapped = new CanonicalInvoiceToMagazordInvoiceMapper().map(
      canonical,
      invoiceMapping(),
      orderMapping(),
      { requireOrderMapping: true, requireXml: true },
    );
    const preview = new CanonicalInvoiceToMagazordInvoiceMapper().toPreview(mapped.payload);

    expect(MagazordInvoicePayloadSchema.parse(mapped.payload)).toMatchObject({
      accessKey,
      invoiceNumber: '123',
      series: '1',
      fiscalStatus: 'AUTHORIZED',
    });
    expect(mapped.missingRequirements).toEqual([]);
    expect(preview).toMatchObject({ hasXml: true, xmlHash: calculateXmlHash(xml) });
    expect(JSON.stringify(preview)).not.toContain('<infNFe');

    const blocked = new CanonicalInvoiceToMagazordInvoiceMapper().map(
      { ...canonical, xml: null, xmlHash: null, fiscalStatus: 'CANCELED', status: 'CANCELED' },
      invoiceMapping({ xml: null, xmlHash: null, status: 'CANCELLED' }),
      null,
      { requireOrderMapping: true, requireXml: true },
    );
    expect(blocked.missingRequirements).toEqual(
      expect.arrayContaining([
        'INVOICE_XML_MISSING',
        'INVOICE_XML_HASH_MISSING',
        'INVOICE_CANCELLED',
        'ORDER_MAPPING_NOT_LINKED',
      ]),
    );
  });

  it('MagazordInvoicesClient upserts by access key and never returns credentials', async () => {
    const requests: { path: string; method: string; body?: unknown }[] = [];
    const client = new MagazordInvoicesClient(
      magazordConfig() as AppConfigService,
      {
        createForAccount: jest.fn().mockResolvedValue({
          get: jest.fn().mockImplementation((path: string) => {
            requests.push({ path, method: 'GET' });
            return Promise.resolve({
              data: path.includes('11111111111111111111111111111111111111111111')
                ? { data: [] }
                : { data: [magazordResponse()] },
            });
          }),
          post: jest.fn().mockImplementation((path: string, body: unknown) => {
            requests.push({ path, method: 'POST', body });
            return Promise.resolve({ data: magazordResponse({ id: 'mag-inv-2' }) });
          }),
        }),
      } as never,
    );

    const existing = await client.upsertInvoice('account-1', magazordPayload());
    const created = await client.upsertInvoice('account-1', {
      ...magazordPayload(),
      accessKey: '11111111111111111111111111111111111111111111',
      chaveAcesso: '11111111111111111111111111111111111111111111',
    });

    expect(existing).toMatchObject({ action: 'SKIPPED', magazordInvoiceId: 'mag-inv-1' });
    expect(created).toMatchObject({ action: 'SENT', magazordInvoiceId: 'mag-inv-2' });
    expect(requests.map((request) => `${request.method} ${request.path}`)).toEqual([
      `GET /notas-fiscais?chaveAcesso=${accessKey}`,
      'GET /notas-fiscais?chaveAcesso=11111111111111111111111111111111111111111111',
      'POST /pedidos/mag-order-1/nota-fiscal',
    ]);
    expect(JSON.stringify(existing)).not.toContain('Bearer');
    expect(JSON.stringify(existing)).not.toContain('magazordApiToken');
  });

  it('dry-runs and syncs invoices to Magazord with idempotent SKIPPED behavior', async () => {
    const { service, mocks } = makeMagazordSyncService();

    const dryRun = await service.dryRunSyncInvoiceToMagazord('account-1', 'bling-inv-1');
    expect(dryRun).toMatchObject({ action: 'DRY_RUN', ready: true });
    expect(dryRun.payloadPreview).toMatchObject({ hasXml: true, xmlHash: calculateXmlHash(xml) });
    expect(JSON.stringify(dryRun)).not.toContain('<infNFe');
    expect(mocks.magazordInvoices.upsertInvoice).not.toHaveBeenCalled();

    const synced = await service.syncInvoiceToMagazord('account-1', 'bling-inv-1');
    expect(synced).toMatchObject({
      action: 'SENT',
      status: 'SYNCED',
      magazordInvoiceId: 'mag-inv-1',
    });
    expect(mocks.invoices.markSyncedWithMagazordResult).toHaveBeenCalled();

    mocks.invoices.getByBlingInvoiceId.mockResolvedValue(
      invoiceMapping({ magazordInvoiceId: 'mag-inv-1' }),
    );
    const repeated = await service.syncInvoiceToMagazord('account-1', 'bling-inv-1');
    expect(repeated.action).toBe('SKIPPED');
  });

  it('blocks not-ready invoices before calling Magazord', async () => {
    const { service, mocks } = makeMagazordSyncService(['INVOICE_XML_MISSING']);
    mocks.invoices.getByBlingInvoiceId.mockResolvedValue(
      invoiceMapping({ xml: null, xmlHash: null }),
    );
    await expect(service.syncInvoiceToMagazord('account-1', 'bling-inv-1')).rejects.toThrow(
      InvoiceMagazordSyncNotReadyError,
    );
    expect(mocks.magazordInvoices.upsertInvoice).not.toHaveBeenCalled();
  });
});

function rawInvoice() {
  return {
    id: 'bling-inv-1',
    numero: '123',
    serie: '1',
    chaveAcesso: accessKey,
    status: 'autorizada',
    pedidoId: 'bling-order-1',
    xml,
    valorNota: 99.9,
  };
}

function invoiceMapping(overrides: Record<string, unknown> = {}) {
  return {
    id: 'invoice-map-1',
    accountId: 'account-1',
    orderMappingId: 'order-map-1',
    blingInvoiceId: 'bling-inv-1',
    magazordInvoiceId: null,
    blingOrderId: 'bling-order-1',
    magazordOrderId: null,
    invoiceNumber: '123',
    invoiceSeries: '1',
    accessKey,
    xml,
    xmlHash: calculateXmlHash(xml) ?? '',
    status: 'AUTHORIZED',
    fiscalStatus: 'AUTHORIZED',
    issueDate: new Date(),
    authorizedAt: new Date(),
    canceledAt: null,
    issuedAt: new Date(),
    totalAmount: new Prisma.Decimal(99.9),
    sourceHash: 'source-hash',
    targetHash: null,
    syncedToMagazordAt: null,
    lastSyncedAt: null,
    lastError: null,
    rawBlingPayload: {},
    rawMagazordResponse: null,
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
    orderId: 'mag-order-1',
    magazordOrderId: 'mag-order-1',
    accessKey,
    chaveAcesso: accessKey,
    invoiceNumber: '123',
    numero: '123',
    series: '1',
    serie: '1',
    totalAmount: 99.9,
    xml,
    xmlHash: calculateXmlHash(xml) ?? '',
    fiscalStatus: 'AUTHORIZED' as const,
    blingInvoiceId: 'bling-inv-1',
    blingOrderId: 'bling-order-1',
    invoiceMappingId: 'invoice-map-1',
  };
}

function magazordResponse(overrides: Record<string, unknown> = {}) {
  return {
    id: 'mag-inv-1',
    accessKey,
    invoiceNumber: '123',
    series: '1',
    status: 'SENT',
    ...overrides,
  };
}

function magazordConfig(): Partial<AppConfigService> {
  return {
    magazordInvoicesPath: '/notas-fiscais',
    magazordInvoiceByIdPath: '/notas-fiscais/{id}',
    magazordInvoiceByAccessKeyPath: '/notas-fiscais?chaveAcesso={accessKey}',
    magazordOrderInvoicePath: '/pedidos/{orderId}/nota-fiscal',
  };
}

function makeMagazordSyncService(blockers: string[] = []) {
  const invoices = {
    getByBlingInvoiceId: jest.fn().mockResolvedValue(invoiceMapping()),
    findByBlingInvoiceId: jest.fn().mockResolvedValue(invoiceMapping()),
    markSkipped: jest.fn().mockResolvedValue(invoiceMapping({ magazordInvoiceId: 'mag-inv-1' })),
    markError: jest.fn().mockResolvedValue(invoiceMapping({ status: 'ERROR' })),
    markSyncedWithMagazordResult: jest
      .fn()
      .mockResolvedValue(invoiceMapping({ magazordInvoiceId: 'mag-inv-1' })),
  };
  const orders = { findById: jest.fn().mockResolvedValue(orderMapping()) };
  const readiness = {
    build: jest.fn().mockImplementation((invoice) => ({
      readyForMagazordInvoiceSync: blockers.length === 0 && Boolean(invoice.xml),
      warnings: [],
      blockers,
      hasMagazordInvoiceId: Boolean(invoice.magazordInvoiceId),
    })),
  };
  const magazordInvoices = {
    upsertInvoice: jest.fn().mockResolvedValue({
      action: 'SENT',
      magazordInvoiceId: 'mag-inv-1',
      response: magazordResponse(),
    }),
  };
  const idempotency = {
    buildKey: jest.fn().mockReturnValue('idem-key'),
    acquireLock: jest.fn().mockResolvedValue({}),
    markCompleted: jest.fn().mockResolvedValue({}),
    markFailed: jest.fn().mockResolvedValue({}),
  };
  const syncLogs = {
    logInfo: jest.fn().mockResolvedValue({}),
    logSuccess: jest.fn().mockResolvedValue({}),
    logError: jest.fn().mockResolvedValue({}),
  };

  return {
    service: new InvoiceMagazordSyncService(
      {
        magazordInvoiceRequireOrderMapping: true,
        magazordInvoiceRequireXml: true,
      } as AppConfigService,
      invoices as never,
      orders as never,
      readiness as never,
      magazordInvoices as never,
      idempotency as never,
      syncLogs as never,
    ),
    mocks: { invoices, orders, readiness, magazordInvoices, idempotency, syncLogs },
  };
}

function dbMock() {
  return {
    invoiceMapping: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };
}
