import { AppConfigService } from '../../src/config/app-config.service';
import { IntegrationAccountService } from '../../src/domain/accounts/integration-account.service';
import { OrderMappingService } from '../../src/domain/orders/order-mapping.service';
import { SyncLogService } from '../../src/domain/sync/sync-log.service';
import { BlingContactsClient } from '../../src/integrations/bling/contacts/bling-contacts.client';
import {
  RealOrderPilotContactConfirmationRequiredError,
  RealOrderPilotContactDocumentNotAllowedError,
} from '../../src/real-order-pilot/real-order-pilot.errors';
import { REAL_ORDER_PILOT_CONTACT_CONFIRMATION_PHRASE } from '../../src/real-order-pilot/real-order-pilot.types';
import { RealOrderPilotContactFlowService } from '../../src/real-order-pilot/services/real-order-pilot-contact-flow.service';

const rawOrder = {
  id: 'mag-order-1',
  numero: '1001',
  data: '2026-05-22',
  status: 'novo',
  cliente: {
    nome: 'Cliente Teste',
    documento: '123.456.789-01',
    email: 'cliente@example.com',
    telefone: '(11) 99999-9999',
  },
  enderecoEntrega: {
    logradouro: 'Rua Teste',
    numero: '123',
    bairro: 'Centro',
    cidade: 'Sao Paulo',
    uf: 'SP',
    cep: '01001-000',
  },
  itens: [
    {
      id: 'item-1',
      sku: 'SKU-001',
      nome: 'Produto Teste',
      quantidade: 1,
      valorUnitario: 99.9,
      valorTotal: 99.9,
    },
  ],
  pagamentos: [{ metodo: 'Pix', status: 'pago', valor: 99.9, parcelas: 1 }],
  valorTotal: 99.9,
};

describe('RealOrderPilotContactFlowService', () => {
  it('returns a masked contact preview without full PII', async () => {
    const { service, upsertContactByDocument } = makeService();

    const result = await service.preview('account-1', 'mag-order-1');
    const serialized = JSON.stringify(result);

    expect(result).toMatchObject({
      success: true,
      action: 'PREVIEW',
      validForContactExecution: true,
      blockers: [],
      writesPerformed: false,
      providerPayloadPreview: {
        tipo: 'F',
        situacao: 'A',
        indicadorIe: 9,
        endereco: { hasGeral: true, hasCobranca: true, uf: 'SP' },
      },
      outboundBlingRequestDebug: {
        providerPath: '/Api/v3/contatos',
        contentType: 'application/json',
        wouldSendBody: true,
        bodyTopLevelKeys: expect.arrayContaining(['nome', 'tipo', 'numeroDocumento', 'endereco']),
      },
      localValidationErrors: [],
      providerContractChecks: expect.arrayContaining([
        { id: 'CONTACT_NOME', passed: true, severity: 'CRITICAL' },
        { id: 'CONTACT_NUMERO_DOCUMENTO', passed: true, severity: 'CRITICAL' },
      ]),
    });
    expect(serialized).not.toContain('12345678901');
    expect(serialized).not.toContain('cliente@example.com');
    expect(serialized).not.toContain('Rua Teste');
    expect(upsertContactByDocument).not.toHaveBeenCalled();
  });

  it('runs contact dry-run without calling Bling write APIs', async () => {
    const { service, upsertContactByDocument, createContact } = makeService();

    await expect(service.dryRun('account-1', 'mag-order-1')).resolves.toMatchObject({
      action: 'DRY_RUN',
      validForContactExecution: true,
      writesPerformed: false,
    });
    expect(upsertContactByDocument).not.toHaveBeenCalled();
    expect(createContact).not.toHaveBeenCalled();
  });

  it('requires strong confirmation before real contact upsert', async () => {
    const { service, upsertContactByDocument } = makeService();

    await expect(
      service.execute('account-1', 'mag-order-1', {
        confirmRealContact: true,
        confirmationPhrase: 'WRONG',
      }),
    ).rejects.toBeInstanceOf(RealOrderPilotContactConfirmationRequiredError);
    expect(upsertContactByDocument).not.toHaveBeenCalled();
  });

  it('does not duplicate an existing contact', async () => {
    const { service, upsertContactByDocument, createContact } = makeService({
      upsertResult: {
        action: 'SKIPPED',
        foundBeforeCreate: true,
        blingContactId: 'bling-contact-1',
        contact: {
          id: 'bling-contact-1',
          nome: 'Cliente Teste',
          numeroDocumento: '12345678901',
          rawPayload: { id: 'bling-contact-1' },
        },
        request: { providerName: 'BLING', status: 200 },
      },
    });

    await expect(
      service.execute('account-1', 'mag-order-1', confirmedInput()),
    ).resolves.toMatchObject({
      action: 'SKIPPED',
      blingContactId: 'bling-contact-1',
      writesPerformed: false,
      saleCreated: false,
      orderCreated: false,
    });
    expect(upsertContactByDocument).toHaveBeenCalledTimes(1);
    expect(createContact).not.toHaveBeenCalled();
  });

  it('creates exactly one contact when no matching document exists', async () => {
    const { service, upsertContactByDocument, logSuccess } = makeService();

    await expect(
      service.execute('account-1', 'mag-order-1', confirmedInput()),
    ).resolves.toMatchObject({
      action: 'CREATED',
      blingContactId: 'bling-contact-created',
      writesPerformed: true,
      saleCreated: false,
      orderCreated: false,
    });
    expect(upsertContactByDocument).toHaveBeenCalledWith(
      'account-1',
      expect.objectContaining({
        nome: 'Cliente Teste',
        tipo: 'F',
        situacao: 'A',
        numeroDocumento: '12345678901',
        indicadorIe: 9,
        endereco: {
          geral: expect.objectContaining({ uf: 'SP', cep: '01001000' }),
          cobranca: expect.objectContaining({ uf: 'SP', cep: '01001000' }),
        },
      }),
    );
    expect(logSuccess).toHaveBeenCalledWith(
      expect.objectContaining({
        entity: 'BlingContact',
        action: 'REAL_ORDER_PILOT_CONTACT_CREATED',
      }),
    );
  });

  it('requires document allowlist before real contact upsert', async () => {
    const { service, upsertContactByDocument } = makeService({
      config: { realOrderPilotAllowedCustomerDocuments: ['00000000000'] },
    });

    await expect(
      service.execute('account-1', 'mag-order-1', confirmedInput()),
    ).rejects.toBeInstanceOf(RealOrderPilotContactDocumentNotAllowedError);
    expect(upsertContactByDocument).not.toHaveBeenCalled();
  });

  it('verifies contact by document using only a read-only lookup', async () => {
    const { service, findContactByDocument, upsertContactByDocument } = makeService();

    await expect(service.verifyByDocument('account-1', 'mag-order-1')).resolves.toMatchObject({
      success: true,
      found: true,
      blingContactId: 'bling-contact-lookup',
      writesPerformed: false,
    });
    expect(findContactByDocument).toHaveBeenCalledWith('account-1', '12345678901');
    expect(upsertContactByDocument).not.toHaveBeenCalled();
  });

  it('reports local validation errors for missing required contact fields', async () => {
    const { service, upsertContactByDocument } = makeService({
      customerDocument: undefined,
      rawMagazordOrder: {
        ...rawOrder,
        cliente: { ...rawOrder.cliente, documento: undefined },
        enderecoEntrega: { ...rawOrder.enderecoEntrega, uf: 'NA', cep: '00000000' },
      },
    });

    const result = await service.preview('account-1', 'mag-order-1');

    expect(result).toMatchObject({
      validForContactExecution: false,
      blockers: expect.arrayContaining([
        'CONTACT_DOCUMENT_INVALID',
        'CONTACT_UF_INVALID',
        'CONTACT_CEP_INVALID',
      ]),
      localValidationErrors: expect.arrayContaining([
        expect.objectContaining({
          code: 'CONTACT_DOCUMENT_INVALID',
          path: 'numeroDocumento',
        }),
      ]),
    });
    expect(upsertContactByDocument).not.toHaveBeenCalled();
  });
});

function confirmedInput() {
  return {
    confirmRealContact: true,
    confirmationPhrase: REAL_ORDER_PILOT_CONTACT_CONFIRMATION_PHRASE,
  };
}

function makeService(
  options: {
    config?: Partial<AppConfigService>;
    upsertResult?: Awaited<ReturnType<BlingContactsClient['upsertContactByDocument']>>;
    rawMagazordOrder?: unknown;
    customerDocument?: string;
  } = {},
) {
  const config = {
    realOrderPilotEnabled: true,
    realOrderPilotAllowBlingWrite: true,
    blingRealSyncEnabled: true,
    realOrderPilotAllowedAccountSlugs: ['loja-real-oauth'],
    realOrderPilotAllowedMagazordOrderIds: ['mag-order-1'],
    realOrderPilotAllowedCustomerDocuments: ['12345678901'],
    ...options.config,
  } as AppConfigService;
  const accounts = {
    getAccountById: jest.fn().mockResolvedValue({
      id: 'account-1',
      slug: 'loja-real-oauth',
      active: true,
    }),
  } as unknown as jest.Mocked<IntegrationAccountService>;
  const orderMappings = {
    getByMagazordOrderId: jest.fn().mockResolvedValue({
      id: 'order-mapping-1',
      accountId: 'account-1',
      magazordOrderId: 'mag-order-1',
      customerDocument: 'customerDocument' in options ? options.customerDocument : '12345678901',
      rawMagazordOrder: options.rawMagazordOrder ?? rawOrder,
    }),
  } as unknown as jest.Mocked<OrderMappingService>;
  const defaultUpsert = {
    action: 'CREATED' as const,
    foundBeforeCreate: false,
    blingContactId: 'bling-contact-created',
    contact: {
      id: 'bling-contact-created',
      nome: 'Cliente Teste',
      numeroDocumento: '12345678901',
      rawPayload: { id: 'bling-contact-created' },
    },
    request: { providerName: 'BLING' as const, status: 201 },
  };
  const findContactByDocument = jest.fn().mockResolvedValue({
    found: true,
    count: 1,
    contacts: [
      {
        id: 'bling-contact-lookup',
        nome: 'Cliente Teste',
        numeroDocumento: '12345678901',
        rawPayload: { id: 'bling-contact-lookup' },
      },
    ],
    exactContact: {
      id: 'bling-contact-lookup',
      nome: 'Cliente Teste',
      numeroDocumento: '12345678901',
      rawPayload: { id: 'bling-contact-lookup' },
    },
    request: { providerName: 'BLING' as const, status: 200 },
  });
  const createContact = jest.fn();
  const upsertContactByDocument = jest
    .fn()
    .mockResolvedValue(options.upsertResult ?? defaultUpsert);
  const blingContacts = {
    findContactByDocument,
    createContact,
    upsertContactByDocument,
  } as unknown as jest.Mocked<BlingContactsClient>;
  const logSuccess = jest.fn().mockResolvedValue({ id: 'sync-log-1' });
  const syncLogs = {
    logSuccess,
    logError: jest.fn().mockResolvedValue({ id: 'sync-log-error-1' }),
  } as unknown as jest.Mocked<SyncLogService>;

  return {
    service: new RealOrderPilotContactFlowService(
      config,
      accounts,
      orderMappings,
      blingContacts,
      syncLogs,
    ),
    blingContacts,
    syncLogs,
    findContactByDocument,
    createContact,
    upsertContactByDocument,
    logSuccess,
  };
}
