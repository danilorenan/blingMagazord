import { Injectable } from '@nestjs/common';
import { BlingOrdersClient } from './bling-orders.client';
import {
  BlingOrderClientOptions,
  BlingOrderDetailReadResult,
  BlingOrderListReadResult,
  BlingOrderResponse,
} from './bling-orders.types';

type JsonRecord = Record<string, unknown>;

export interface SanitizedBlingOrderSummary {
  id: string;
  numero?: string;
  numeroLoja?: string;
  data?: string;
  dataSaida?: string;
  contato?: {
    nome?: string;
    email?: string;
    telefone?: string;
    numeroDocumento?: string;
  };
  total?: number | string;
  situacao?: string;
  lojaId?: string;
  loja?: unknown;
  canal?: unknown;
  rawKeys: string[];
}

export interface SanitizedBlingOrderDetail extends SanitizedBlingOrderSummary {
  found: true;
  itens: {
    codigo?: string;
    descricao?: string;
    quantidade?: number | string;
    valor?: number | string;
  }[];
}

@Injectable()
export class BlingOrderDiagnosticsService {
  constructor(private readonly orders: BlingOrdersClient) {}

  async findByNumeroLoja(
    accountId: string,
    numeroLoja: string,
    options: BlingOrderClientOptions = {},
  ): Promise<{
    accountId: string;
    numeroLoja: string;
    found: boolean;
    count: number;
    responseCount: number;
    orders: SanitizedBlingOrderSummary[];
    request: BlingOrderListReadResult['request'];
  }> {
    const lookup = await this.orders.listOrdersByExternalReference(accountId, numeroLoja, options);
    const expectedNumeroLoja = normalizeReference(numeroLoja);
    const exactOrders = lookup.orders.filter(
      (order) => normalizeReference(order.numeroLoja) === expectedNumeroLoja,
    );
    return {
      accountId,
      numeroLoja,
      found: exactOrders.length > 0,
      count: exactOrders.length,
      responseCount: lookup.count,
      orders: exactOrders.map((order) => this.sanitizeSummary(order)),
      request: lookup.request,
    };
  }

  async findById(
    accountId: string,
    blingOrderId: string,
    options: BlingOrderClientOptions = {},
  ): Promise<
    | {
        accountId: string;
        blingOrderId: string;
        found: false;
        request?: BlingOrderDetailReadResult['request'];
      }
    | ({
        accountId: string;
        blingOrderId: string;
      } & SanitizedBlingOrderDetail & {
          request?: BlingOrderDetailReadResult['request'];
        })
  > {
    const detail = await this.orders.readOrderById(accountId, blingOrderId, options);
    if (!detail.found || !detail.order) {
      return { accountId, blingOrderId, found: false, request: detail.request };
    }

    return {
      accountId,
      blingOrderId,
      ...this.sanitizeDetail(detail.order),
      request: detail.request,
    };
  }

  sanitizeSummary(order: BlingOrderResponse): SanitizedBlingOrderSummary {
    const raw = asRecord(order.rawPayload) ?? {};
    const contato = asRecord(raw.contato ?? raw.cliente);
    const loja = raw.loja ?? raw.lojaVirtual ?? raw.ecommerce;
    return {
      id: order.id,
      numero: order.numero ?? stringValue(raw.numero),
      numeroLoja: order.numeroLoja ?? stringValue(raw.numeroLoja),
      data: stringValue(raw.data ?? raw.dataEmissao ?? raw.dataVenda),
      dataSaida: stringValue(raw.dataSaida ?? raw.dataPrevista),
      contato: sanitizeContact(contato),
      total: numberOrString(raw.total ?? raw.totalVenda ?? raw.valorTotal ?? raw.valor),
      situacao: order.situacao,
      lojaId: stringValue(raw.lojaId ?? asRecord(loja)?.id),
      loja: sanitizeSmallObject(loja),
      canal: sanitizeSmallObject(raw.canal ?? raw.canalVenda ?? raw.marketplace),
      rawKeys: Object.keys(raw).sort(),
    };
  }

  sanitizeDetail(order: BlingOrderResponse): SanitizedBlingOrderDetail {
    const summary = this.sanitizeSummary(order);
    const raw = asRecord(order.rawPayload) ?? {};
    const itens = arrayValue(raw.itens ?? raw.items ?? raw.produtos).map((item) => {
      const record = asRecord(item) ?? {};
      return {
        codigo: stringValue(record.codigo ?? record.sku),
        descricao: stringValue(record.descricao ?? record.nome),
        quantidade: numberOrString(record.quantidade ?? record.qtde),
        valor: numberOrString(record.valor ?? record.valorUnitario ?? record.preco),
      };
    });

    return {
      ...summary,
      found: true,
      itens,
    };
  }
}

function sanitizeContact(contact: JsonRecord | undefined): SanitizedBlingOrderSummary['contato'] {
  if (!contact) return undefined;
  const sanitized = {
    nome: maskName(stringValue(contact.nome ?? contact.name)),
    email: maskEmail(stringValue(contact.email)),
    telefone: maskPhone(stringValue(contact.telefone ?? contact.fone ?? contact.celular)),
    numeroDocumento: maskDocument(stringValue(contact.numeroDocumento ?? contact.documento)),
  };

  const entries = Object.entries(sanitized).filter(([, value]) => value);
  if (entries.length === 0) return undefined;
  return Object.fromEntries(entries);
}

function sanitizeSmallObject(value: unknown): unknown {
  if (!value || typeof value !== 'object') return value;
  if (Array.isArray(value)) return undefined;
  const record = value as JsonRecord;
  const sanitized: JsonRecord = {};
  for (const key of ['id', 'nome', 'descricao', 'codigo']) {
    const candidate = record[key];
    if (typeof candidate === 'string' || typeof candidate === 'number') sanitized[key] = candidate;
  }
  return Object.keys(sanitized).length > 0 ? sanitized : { rawKeys: Object.keys(record).sort() };
}

function asRecord(value: unknown): JsonRecord | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as JsonRecord)
    : undefined;
}

function arrayValue(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function stringValue(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (typeof value === 'number') return String(value);
  return undefined;
}

function numberOrString(value: unknown): number | string | undefined {
  if (typeof value === 'number') return value;
  if (typeof value === 'string' && value.trim()) return value.trim();
  return undefined;
}

function maskName(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (trimmed.length <= 3) return '***';
  return `${trimmed.slice(0, 3)}***`;
}

function maskEmail(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const [local, domain] = value.split('@');
  if (!local || !domain) return '***';
  return `${local.slice(0, 1)}***@${domain}`;
}

function maskPhone(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const digits = value.replace(/\D/g, '');
  return digits.length > 4 ? `***${digits.slice(-4)}` : '***';
}

function maskDocument(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const digits = value.replace(/\D/g, '');
  return digits.length > 4 ? `***${digits.slice(-4)}` : '***';
}

function normalizeReference(value: string | undefined): string {
  return value?.trim() ?? '';
}
