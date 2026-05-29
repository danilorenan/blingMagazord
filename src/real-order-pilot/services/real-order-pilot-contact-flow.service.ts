import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { maskSensitiveData } from '../../common/utils/mask-sensitive-data';
import { IntegrationAccountService } from '../../domain/accounts/integration-account.service';
import { CanonicalOrder } from '../../domain/orders/canonical-order.schema';
import { OrderMappingService } from '../../domain/orders/order-mapping.service';
import { SyncLogService } from '../../domain/sync/sync-log.service';
import { BlingContactsClient } from '../../integrations/bling/contacts/bling-contacts.client';
import { BlingContactValidationError } from '../../integrations/bling/contacts/bling-contacts.errors';
import { BlingContactPayload } from '../../integrations/bling/contacts/bling-contacts.types';
import { MagazordOrderToCanonicalMapper } from '../../mappers/magazord/magazord-order-to-canonical.mapper';
import {
  RealOrderPilotContactConfirmationRequiredError,
  RealOrderPilotContactDocumentNotAllowedError,
  RealOrderPilotContactNotReadyError,
  RealOrderPilotDisabledError,
  RealOrderPilotOrderNotAllowedError,
  RealOrderPilotWriteBlockedError,
} from '../real-order-pilot.errors';
import { RealOrderPilotContactExecuteInput } from '../real-order-pilot.schemas';
import { REAL_ORDER_PILOT_CONTACT_CONFIRMATION_PHRASE } from '../real-order-pilot.types';

type ContactAction = 'PREVIEW' | 'DRY_RUN' | 'CREATED' | 'SKIPPED';

@Injectable()
export class RealOrderPilotContactFlowService {
  private readonly mapper = new MagazordOrderToCanonicalMapper();

  constructor(
    private readonly config: AppConfigService,
    private readonly accounts: IntegrationAccountService,
    private readonly orderMappings: OrderMappingService,
    private readonly blingContacts: BlingContactsClient,
    private readonly syncLogs: SyncLogService,
  ) {}

  async preview(accountId: string, magazordOrderId: string): Promise<unknown> {
    const context = await this.buildContext(accountId, magazordOrderId);
    return this.buildResponse('PREVIEW', context, {
      writesPerformed: false,
      nextRecommendedAction:
        context.blockers.length > 0
          ? 'Corrija os dados obrigatorios do contato antes do dry-run.'
          : 'Rode o dry-run de contato antes de qualquer criacao real no Bling.',
    });
  }

  async dryRun(accountId: string, magazordOrderId: string): Promise<unknown> {
    const context = await this.buildContext(accountId, magazordOrderId);
    return this.buildResponse('DRY_RUN', context, {
      writesPerformed: false,
      nextRecommendedAction:
        context.blockers.length > 0
          ? 'Contato ainda nao esta pronto para criacao controlada.'
          : 'Se o documento estiver allowlisted, execute upsert-one-real-contact com confirmacao forte.',
    });
  }

  async verifyByDocument(accountId: string, magazordOrderId: string): Promise<unknown> {
    const context = await this.buildContext(accountId, magazordOrderId);
    const lookup = await this.blingContacts.findContactByDocument(
      accountId,
      context.documentDigits,
    );
    return {
      success: true,
      accountId,
      magazordOrderId,
      found: lookup.found,
      count: lookup.count,
      blingContactId: lookup.exactContact?.id ?? null,
      contacts: lookup.contacts.map((contact) => ({
        id: contact.id,
        nome: maskName(contact.nome),
        numeroDocumento: maskDocument(contact.numeroDocumento),
        rawKeys: Object.keys(contact.rawPayload as Record<string, unknown>).slice(0, 30),
      })),
      request: lookup.request,
      writesPerformed: false,
      nextRecommendedAction: lookup.found
        ? 'Contato encontrado. Revalide bling-payload-debug; BLING_CONTACT_ID_MISSING deve sumir.'
        : 'Contato nao encontrado. Use dry-run e upsert-one-real-contact de forma controlada.',
    };
  }

  async execute(
    accountId: string,
    magazordOrderId: string,
    input: RealOrderPilotContactExecuteInput,
  ): Promise<unknown> {
    this.assertConfirmation(input);
    this.assertRealContactWriteEnabled();

    const context = await this.buildContext(accountId, magazordOrderId);
    this.assertAccountAllowed(context.accountSlug);
    this.assertOrderAllowed(magazordOrderId);
    this.assertDocumentAllowed(context.documentDigits);
    if (context.blockers.length > 0) throw new RealOrderPilotContactNotReadyError(context.blockers);

    let result: Awaited<ReturnType<BlingContactsClient['upsertContactByDocument']>>;
    try {
      result = await this.blingContacts.upsertContactByDocument(accountId, context.payload);
      await this.syncLogs.logSuccess({
        accountId,
        entity: 'BlingContact',
        entityId: context.documentFingerprint,
        action: `REAL_ORDER_PILOT_CONTACT_${result.action}`,
        direction: 'MAGAZORD_TO_BLING',
        message:
          result.action === 'CREATED'
            ? 'Controlled Bling contact creation completed'
            : 'Controlled Bling contact creation skipped because the contact already exists',
        requestPayload: context.payload,
        responsePayload: {
          action: result.action,
          blingContactId: result.blingContactId,
          foundBeforeCreate: result.foundBeforeCreate,
        },
      });
    } catch (error) {
      await this.syncLogs.logError({
        accountId,
        entity: 'BlingContact',
        entityId: context.documentFingerprint,
        action: 'REAL_ORDER_PILOT_CONTACT_FAILED',
        direction: 'MAGAZORD_TO_BLING',
        message: 'Controlled Bling contact creation failed',
        requestPayload: context.payload,
        responsePayload:
          error instanceof BlingContactValidationError
            ? { code: error.code, message: error.message, details: error.details }
            : undefined,
        errorCode: error instanceof Error ? error.name : 'UNKNOWN_ERROR',
        retryable: false,
      });
      throw error;
    }

    return this.buildResponse(result.action, context, {
      writesPerformed: result.action === 'CREATED',
      blingContactId: result.blingContactId,
      foundBeforeCreate: result.foundBeforeCreate,
      saleCreated: false,
      orderCreated: false,
      request: result.request,
      nextRecommendedAction:
        'Revalide bling-payload-debug antes de tentar a venda real manualmente.',
    });
  }

  private async buildContext(accountId: string, magazordOrderId: string): Promise<ContactContext> {
    const [account, mapping] = await Promise.all([
      this.accounts.getAccountById(accountId),
      this.orderMappings.getByMagazordOrderId(accountId, magazordOrderId),
    ]);
    const mapped = this.mapper.mapOrder(accountId, mapping.rawMagazordOrder);
    const payload = this.buildContactPayload(mapped.order, mapping.customerDocument ?? undefined);
    const documentDigits = onlyDigits(payload.numeroDocumento);
    const blockers = validateContactPayload(payload);

    return {
      accountId,
      accountSlug: account.slug,
      magazordOrderId,
      orderMappingId: mapping.id,
      canonicalOrder: mapped.order,
      payload,
      documentDigits,
      documentFingerprint: fingerprintDocument(documentDigits),
      blockers,
      warnings: mapped.warnings,
    };
  }

  private buildContactPayload(
    order: CanonicalOrder,
    fallbackDocument?: string,
  ): BlingContactPayload {
    const document = onlyDigits(order.customer.document ?? fallbackDocument);
    const tipoPessoa =
      order.customer.documentType === 'CNPJ' ? 'J' : document.length === 14 ? 'J' : 'F';
    const address = order.shippingAddress;
    const blingAddress = {
      endereco: address.street,
      numero: address.number,
      ...(address.complement ? { complemento: address.complement } : {}),
      ...(address.district ? { bairro: address.district } : {}),
      municipio: address.city,
      uf: address.state,
      cep: onlyDigits(address.postalCode),
    };
    return {
      nome: order.customer.name,
      tipo: tipoPessoa,
      situacao: 'A',
      numeroDocumento: document,
      ...(order.customer.email ? { email: order.customer.email } : {}),
      ...(order.customer.phone ? { telefone: order.customer.phone } : {}),
      indicadorIe: 9,
      ie: '',
      pais: { nome: address.country === 'BR' ? 'Brasil' : address.country },
      endereco: {
        geral: blingAddress,
        cobranca: blingAddress,
      },
    };
  }

  private buildResponse(
    action: ContactAction,
    context: ContactContext,
    extra: Record<string, unknown>,
  ): Record<string, unknown> {
    return maskSensitiveData({
      success: true,
      action,
      accountId: context.accountId,
      accountSlug: context.accountSlug,
      magazordOrderId: context.magazordOrderId,
      orderMappingId: context.orderMappingId,
      validForContactExecution: context.blockers.length === 0,
      blockers: context.blockers,
      warnings: context.warnings,
      contactPreview: sanitizeContactPayload(context.payload),
      providerPayloadPreview: sanitizeProviderPayload(context.payload),
      outboundBlingRequestDebug: buildOutboundBlingRequestDebug(context.payload),
      localValidationErrors: context.blockers.map((blocker) => ({
        code: blocker,
        path: contactBlockerPath(blocker),
        message: contactBlockerMessage(blocker),
      })),
      providerContractChecks: buildProviderContractChecks(context.payload),
      allowlist: {
        accountAllowed: this.config.realOrderPilotAllowedAccountSlugs.includes(context.accountSlug),
        orderAllowed: this.config.realOrderPilotAllowedMagazordOrderIds.includes(
          context.magazordOrderId,
        ),
        documentAllowed: this.config.realOrderPilotAllowedCustomerDocuments
          .map(onlyDigits)
          .includes(context.documentDigits),
        configuredDocumentCount: this.config.realOrderPilotAllowedCustomerDocuments.length,
      },
      ...extra,
    });
  }

  private assertConfirmation(input: RealOrderPilotContactExecuteInput): void {
    if (
      input.confirmRealContact !== true ||
      input.confirmationPhrase !== REAL_ORDER_PILOT_CONTACT_CONFIRMATION_PHRASE
    ) {
      throw new RealOrderPilotContactConfirmationRequiredError();
    }
  }

  private assertRealContactWriteEnabled(): void {
    if (!this.config.realOrderPilotEnabled) throw new RealOrderPilotDisabledError();
    if (!this.config.realOrderPilotAllowBlingWrite || !this.config.blingRealSyncEnabled) {
      throw new RealOrderPilotWriteBlockedError();
    }
  }

  private assertAccountAllowed(accountSlug: string): void {
    const allowed = this.config.realOrderPilotAllowedAccountSlugs;
    if (allowed.length !== 1 || !allowed.includes(accountSlug)) {
      throw new RealOrderPilotOrderNotAllowedError();
    }
  }

  private assertOrderAllowed(magazordOrderId: string): void {
    const allowed = this.config.realOrderPilotAllowedMagazordOrderIds;
    if (allowed.length !== 1 || !allowed.includes(magazordOrderId)) {
      throw new RealOrderPilotOrderNotAllowedError();
    }
  }

  private assertDocumentAllowed(documentDigits: string): void {
    const allowed = this.config.realOrderPilotAllowedCustomerDocuments.map(onlyDigits);
    if (allowed.length !== 1 || !allowed.includes(documentDigits)) {
      throw new RealOrderPilotContactDocumentNotAllowedError();
    }
  }
}

interface ContactContext {
  accountId: string;
  accountSlug: string;
  magazordOrderId: string;
  orderMappingId: string;
  canonicalOrder: CanonicalOrder;
  payload: BlingContactPayload;
  documentDigits: string;
  documentFingerprint: string;
  blockers: string[];
  warnings: string[];
}

function validateContactPayload(payload: BlingContactPayload): string[] {
  const blockers: string[] = [];
  const document = onlyDigits(payload.numeroDocumento);
  const address = payload.endereco?.geral ?? {};
  if (!payload.nome || payload.nome === 'Cliente sem nome') blockers.push('CONTACT_NAME_MISSING');
  if (![11, 14].includes(document.length)) blockers.push('CONTACT_DOCUMENT_INVALID');
  if (!address.endereco || address.endereco === 'Endereco nao informado') {
    blockers.push('CONTACT_ADDRESS_MISSING');
  }
  if (!address.municipio || address.municipio === 'Cidade nao informada') {
    blockers.push('CONTACT_CITY_MISSING');
  }
  if (!address.uf || !/^[A-Z]{2}$/.test(address.uf) || address.uf === 'NA') {
    blockers.push('CONTACT_UF_INVALID');
  }
  if (
    !address.cep ||
    onlyDigits(address.cep).length !== 8 ||
    onlyDigits(address.cep) === '00000000'
  ) {
    blockers.push('CONTACT_CEP_INVALID');
  }
  return Array.from(new Set(blockers));
}

function sanitizeContactPayload(payload: BlingContactPayload): Record<string, unknown> {
  const address = payload.endereco?.geral;
  return {
    nome: maskName(payload.nome),
    tipo: payload.tipo,
    situacao: payload.situacao,
    indicadorIe: payload.indicadorIe,
    numeroDocumento: maskDocument(payload.numeroDocumento),
    email: maskEmail(payload.email),
    telefone: maskPhone(payload.telefone),
    endereco: {
      hasGeral: Boolean(payload.endereco?.geral),
      hasCobranca: Boolean(payload.endereco?.cobranca),
      hasEndereco: Boolean(address?.endereco),
      numero: address?.numero ? '***' : undefined,
      hasBairro: Boolean(address?.bairro),
      municipio: address?.municipio,
      uf: address?.uf,
      cep: maskCep(address?.cep),
    },
    pais: payload.pais?.nome,
  };
}

function sanitizeProviderPayload(payload: BlingContactPayload): Record<string, unknown> {
  return sanitizeContactPayload(payload);
}

function buildOutboundBlingRequestDebug(payload: BlingContactPayload): Record<string, unknown> {
  const serialized = JSON.stringify(payload);
  return {
    providerPath: '/Api/v3/contatos',
    contentType: 'application/json',
    wouldSendBody: serialized.length > 0 && serialized !== '{}',
    bodyByteLength: Buffer.byteLength(serialized, 'utf8'),
    bodyTopLevelKeys: Object.keys(payload),
  };
}

function buildProviderContractChecks(payload: BlingContactPayload): unknown[] {
  const address = payload.endereco?.geral;
  return [
    { id: 'CONTACT_NOME', passed: Boolean(payload.nome), severity: 'CRITICAL' },
    {
      id: 'CONTACT_TIPO',
      passed: payload.tipo === 'F' || payload.tipo === 'J' || payload.tipo === 'E',
      severity: 'CRITICAL',
    },
    {
      id: 'CONTACT_NUMERO_DOCUMENTO',
      passed: [11, 14].includes(onlyDigits(payload.numeroDocumento).length),
      severity: 'CRITICAL',
    },
    { id: 'CONTACT_SITUACAO', passed: Boolean(payload.situacao), severity: 'WARNING' },
    { id: 'CONTACT_INDICADOR_IE', passed: Boolean(payload.indicadorIe), severity: 'WARNING' },
    { id: 'CONTACT_ENDERECO_GERAL', passed: Boolean(address?.endereco), severity: 'CRITICAL' },
    { id: 'CONTACT_ENDERECO_UF', passed: Boolean(address?.uf), severity: 'CRITICAL' },
    { id: 'CONTACT_ENDERECO_CEP', passed: Boolean(address?.cep), severity: 'CRITICAL' },
  ];
}

function contactBlockerPath(blocker: string): string {
  const paths: Record<string, string> = {
    CONTACT_NAME_MISSING: 'nome',
    CONTACT_DOCUMENT_INVALID: 'numeroDocumento',
    CONTACT_ADDRESS_MISSING: 'endereco.geral.endereco',
    CONTACT_CITY_MISSING: 'endereco.geral.municipio',
    CONTACT_UF_INVALID: 'endereco.geral.uf',
    CONTACT_CEP_INVALID: 'endereco.geral.cep',
  };
  return paths[blocker] ?? 'contact';
}

function contactBlockerMessage(blocker: string): string {
  const messages: Record<string, string> = {
    CONTACT_NAME_MISSING: 'Nome do contato e obrigatorio.',
    CONTACT_DOCUMENT_INVALID: 'CPF/CNPJ do contato deve ter 11 ou 14 digitos.',
    CONTACT_ADDRESS_MISSING: 'Endereco geral do contato e obrigatorio.',
    CONTACT_CITY_MISSING: 'Municipio do contato e obrigatorio.',
    CONTACT_UF_INVALID: 'UF do contato deve ter 2 letras validas.',
    CONTACT_CEP_INVALID: 'CEP do contato deve ter 8 digitos validos.',
  };
  return messages[blocker] ?? 'Campo do contato invalido.';
}

function onlyDigits(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number'
    ? String(value).replace(/\D/g, '')
    : '';
}

function maskDocument(value: unknown): string | undefined {
  const digits = onlyDigits(value);
  if (!digits) return undefined;
  return `${digits.slice(0, 3)}***${digits.slice(-2)}`;
}

function fingerprintDocument(value: unknown): string {
  const digits = onlyDigits(value);
  return digits ? `doc:${digits.slice(0, 3)}***${digits.slice(-2)}` : 'doc:missing';
}

function maskName(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined;
  const [first] = value.trim().split(/\s+/);
  return `${first} ***`;
}

function maskEmail(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value.includes('@')) return undefined;
  const [local, domain] = value.split('@');
  return `${local.slice(0, 2)}***@${domain}`;
}

function maskPhone(value: unknown): string | undefined {
  const digits = onlyDigits(value);
  if (!digits) return undefined;
  return `***${digits.slice(-4)}`;
}

function maskCep(value: unknown): string | undefined {
  const digits = onlyDigits(value);
  if (!digits) return undefined;
  return `${digits.slice(0, 2)}***${digits.slice(-3)}`;
}
