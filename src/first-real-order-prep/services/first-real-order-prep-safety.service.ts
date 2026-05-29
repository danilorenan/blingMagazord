import { Injectable } from '@nestjs/common';
import { maskSensitiveData } from '../../common/utils/mask-sensitive-data';
import { AppConfigService } from '../../config/app-config.service';
import {
  FirstRealOrderPrepAccountNotAllowedError,
  FirstRealOrderPrepBlingWriteBlockedError,
  FirstRealOrderPrepBulkBlockedError,
  FirstRealOrderPrepOrderNotAllowedError,
  FirstRealOrderPrepSkuNotAllowedError,
  FirstRealOrderPrepUnsafePayloadError,
} from '../first-real-order-prep.errors';

@Injectable()
export class FirstRealOrderPrepSafetyService {
  constructor(private readonly config: AppConfigService) {}

  sanitizeOutput<T>(value: T): T {
    return maskSensitiveData(maskPiiDeep(value)) as T;
  }

  sanitizeOrderPreview(order: unknown) {
    const record = unwrapOrderRecord(toRecord(maskSensitiveData(order)));
    const items = getItems(record);
    const skus = extractSkus(order);
    return this.sanitizeOutput({
      id: getString(record, ['id', 'codigo', 'numeroPedido']),
      numero: getString(record, ['numero', 'numeroPedido', 'referencia']),
      reference: getString(record, ['referencia', 'codigo']),
      status: getString(record, ['status', 'situacao']),
      total: record.valorTotal ?? record.total,
      itemCount: items.length,
      skus,
      customer: sanitizeCustomer(record.cliente ?? record.comprador),
      address: sanitizeAddress(record.endereco ?? record.enderecoEntrega),
      blockers: [],
      warnings: [],
    });
  }

  sanitizeSkuAnalysis<T>(value: T): T {
    return this.sanitizeOutput(value);
  }

  sanitizeMappingCommands<T>(value: T): T {
    return this.sanitizeOutput(value);
  }

  sanitizeEnvGuide<T>(value: T): T {
    return this.sanitizeOutput(value);
  }

  sanitizeReport<T>(value: T): T {
    return this.sanitizeOutput(value);
  }

  extractSkus(order: unknown): string[] {
    return Array.from(new Set(extractSkus(order)));
  }

  getItemCount(order: unknown): number {
    return getItems(toRecord(order)).length;
  }

  assertNoSecrets(value: unknown): void {
    const serialized = JSON.stringify(value ?? {});
    const forbidden = [
      'access_token',
      'refresh_token',
      'client_secret',
      'Authorization',
      'Bearer ',
      'x-admin-api-key',
      'ADMIN_AUTH_API_KEY_HASH',
      'ENCRYPTION_KEY',
      'magazordApiToken',
      'magazordApiSecret',
      'password',
      'senha',
      '<xml',
      '<nfe',
    ];
    if (forbidden.some((token) => serialized.includes(token))) {
      throw new FirstRealOrderPrepUnsafePayloadError();
    }
  }

  assertNoXml(value: unknown): void {
    const serialized = JSON.stringify(value ?? {}).toLowerCase();
    if (serialized.includes('<xml') || serialized.includes('<nfe')) {
      throw new FirstRealOrderPrepUnsafePayloadError();
    }
  }

  assertSingleOrder(count = 1): void {
    if (count !== 1 || this.config.firstRealOrderPrepMaxOrders !== 1) {
      throw new FirstRealOrderPrepBulkBlockedError();
    }
  }

  assertMaxItems(itemCount: number): void {
    if (itemCount > this.config.firstRealOrderPrepMaxItems) {
      throw new FirstRealOrderPrepBulkBlockedError();
    }
  }

  assertAllowedAccount(accountSlug?: string | null): void {
    const allowed = this.config.firstRealOrderPrepAllowedAccountSlugs;
    if (
      this.config.firstRealOrderPrepRequireAccountAllowlist &&
      (allowed.length === 0 || !accountSlug || !allowed.includes(accountSlug))
    ) {
      throw new FirstRealOrderPrepAccountNotAllowedError();
    }
  }

  assertAllowedOrder(magazordOrderId: string): void {
    const allowed = this.config.firstRealOrderPrepAllowedMagazordOrderIds;
    if (
      this.config.firstRealOrderPrepRequireOrderAllowlist &&
      (allowed.length === 0 || !allowed.includes(magazordOrderId))
    ) {
      throw new FirstRealOrderPrepOrderNotAllowedError();
    }
  }

  assertAllowedSkus(skus: string[]): void {
    const allowed = this.config.firstRealOrderPrepAllowedSkus;
    if (!this.config.firstRealOrderPrepRequireSkuAllowlist) return;
    for (const sku of skus) {
      if (allowed.length === 0 || !allowed.includes(sku)) {
        throw new FirstRealOrderPrepSkuNotAllowedError(sku);
      }
    }
  }

  assertSafeOrderPayload(order: unknown): void {
    if (!order || Array.isArray(order) || typeof order !== 'object') {
      throw new FirstRealOrderPrepUnsafePayloadError();
    }
    this.assertNoSecrets(order);
    this.assertNoXml(order);
    this.assertSingleOrder(1);
    this.assertMaxItems(this.getItemCount(order));
  }

  assertNoBlingWrite(): void {
    if (!this.config.firstRealOrderPrepBlockBlingWrite) {
      throw new FirstRealOrderPrepBlingWriteBlockedError();
    }
  }

  assertNoRealControlledPromotion(): void {
    if (this.config.realControlledEnabled) {
      throw new FirstRealOrderPrepBlingWriteBlockedError();
    }
  }
}

export function extractSkus(order: unknown): string[] {
  const record = unwrapOrderRecord(toRecord(order));
  const explicitSkus = Array.isArray(record.skus)
    ? record.skus.map((item) => toSafeString(item) ?? '').filter(Boolean)
    : [];
  const itemSkus = getItems(record)
    .map((item) => (item && typeof item === 'object' ? skuFromRecord(toRecord(item)) : ''))
    .filter(Boolean);
  return Array.from(new Set([...explicitSkus, ...itemSkus]));
}

function getItems(record: Record<string, unknown>): unknown[] {
  record = unwrapOrderRecord(record);
  if (Array.isArray(record.itens)) return record.itens as unknown[];
  if (Array.isArray(record.produtos)) return record.produtos as unknown[];
  if (Array.isArray(record.items)) return record.items as unknown[];
  if (!Array.isArray(record.arrayPedidoRastreio)) return [];
  return record.arrayPedidoRastreio.flatMap((tracking) => {
    const trackingRecord = toRecord(tracking);
    return Array.isArray(trackingRecord.pedidoItem) ? (trackingRecord.pedidoItem as unknown[]) : [];
  });
}

function unwrapOrderRecord(record: Record<string, unknown>): Record<string, unknown> {
  const data = toRecord(record.data);
  const pedido = toRecord(record.pedido);
  if (Object.keys(data).length > 0) return data;
  if (Object.keys(pedido).length > 0) return pedido;
  return record;
}

function skuFromRecord(record: Record<string, unknown>): string {
  return (
    toSafeString(record.produtoDerivacaoCodigo) ??
    toSafeString(toRecord(toRecord(record.pedidoInfo).source).codigo) ??
    toSafeString(record.codigoPai) ??
    toSafeString(record.sku) ??
    toSafeString(record.codigo) ??
    toSafeString(record.produtoCodigo) ??
    toSafeString(record.productSku) ??
    ''
  );
}

function sanitizeCustomer(value: unknown) {
  const record = toRecord(value);
  if (Object.keys(record).length === 0) return undefined;
  return {
    name: record.nome ?? record.razaoSocial,
    document: maskDocument(record.documento ?? record.cpf ?? record.cnpj),
    email: maskEmail(record.email),
    phone: maskPhone(record.telefone ?? record.celular),
  };
}

function sanitizeAddress(value: unknown) {
  const record = toRecord(value);
  if (Object.keys(record).length === 0) return undefined;
  return {
    city: record.cidade,
    state: record.uf ?? record.estado,
    zipCode: maskZip(record.cep),
  };
}

function maskPiiDeep(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => maskPiiDeep(item));
  if (!value || typeof value !== 'object') return value;
  const result: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    const normalized = key.toLowerCase();
    if (['documento', 'cpf', 'cnpj'].includes(normalized)) result[key] = maskDocument(item);
    else if (normalized.includes('email')) result[key] = maskEmail(item);
    else if (['telefone', 'celular', 'phone'].includes(normalized)) result[key] = maskPhone(item);
    else result[key] = maskPiiDeep(item);
  }
  return result;
}

function maskDocument(value: unknown): string | undefined {
  const digits = (toSafeString(value) ?? '').replace(/\D/g, '');
  if (!digits) return undefined;
  return `${digits.slice(0, 3)}***${digits.slice(-2)}`;
}

function maskEmail(value: unknown): string | undefined {
  const email = toSafeString(value) ?? '';
  const [local, domain] = email.split('@');
  if (!local || !domain) return undefined;
  return `${local.slice(0, 2)}***@${domain}`;
}

function maskPhone(value: unknown): string | undefined {
  const digits = (toSafeString(value) ?? '').replace(/\D/g, '');
  if (!digits) return undefined;
  return `${digits.slice(0, 2)}****${digits.slice(-2)}`;
}

function maskZip(value: unknown): string | undefined {
  const digits = (toSafeString(value) ?? '').replace(/\D/g, '');
  if (!digits) return undefined;
  return `${digits.slice(0, 3)}***`;
}

function getString(source: Record<string, unknown>, keys: string[]): string | undefined {
  for (const key of keys) {
    const value = toSafeString(source[key]);
    if (value) return value;
  }
  return undefined;
}

function toRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function toSafeString(value: unknown): string | undefined {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed || undefined;
  }
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return undefined;
}
