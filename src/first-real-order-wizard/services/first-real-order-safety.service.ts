import { Injectable } from '@nestjs/common';
import { FirstRealOrderWizardSession } from '@prisma/client';
import { maskSensitiveData } from '../../common/utils/mask-sensitive-data';
import { AppConfigService } from '../../config/app-config.service';
import {
  FirstRealOrderWizardBulkBlockedError,
  FirstRealOrderWizardOrderNotAllowedError,
  FirstRealOrderWizardSkuNotAllowedError,
  FirstRealOrderWizardUnsafePayloadError,
} from '../first-real-order-wizard.errors';

@Injectable()
export class FirstRealOrderSafetyService {
  constructor(private readonly config: AppConfigService) {}

  sanitizeOutput<T>(value: T): T {
    return maskSensitiveData(maskPiiDeep(value)) as T;
  }

  sanitizeSession(session: FirstRealOrderWizardSession) {
    return this.sanitizeOutput({
      id: session.id,
      accountId: session.accountId,
      accountSlug: session.accountSlug,
      magazordOrderId: session.magazordOrderId,
      pilotRunId: session.pilotRunId,
      status: session.status,
      mode: session.mode,
      allowedSkus: session.allowedSkus,
      detectedSkus: session.detectedSkus,
      checklist: session.checklist,
      lastPreviewAt: session.lastPreviewAt,
      preparedAt: session.preparedAt,
      dryRunAt: session.dryRunAt,
      promotedAt: session.promotedAt,
      realExecutedAt: session.realExecutedAt,
      manualVerifiedAt: session.manualVerifiedAt,
      blockers: session.blockers,
      warnings: session.warnings,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
    });
  }

  sanitizeOrderPreview(order: unknown) {
    const record = toRecord(maskSensitiveData(order));
    const items = getItems(record);
    const skus = extractSkus(order);
    return this.sanitizeOutput({
      id: getString(record, ['id', 'codigo', 'numeroPedido']),
      numero: getString(record, ['numero', 'numeroPedido']),
      status: getString(record, ['status', 'situacao']),
      total: record.valorTotal ?? record.total,
      itemCount: items.length,
      skus,
      customer: sanitizeCustomer(record.cliente ?? record.comprador),
      blockers: [],
      warnings: [],
    });
  }

  extractSkus(order: unknown): string[] {
    return extractSkus(order);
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
      '<xml',
      '<nfe',
    ];
    if (forbidden.some((token) => serialized.includes(token))) {
      throw new FirstRealOrderWizardUnsafePayloadError();
    }
  }

  assertSingleOrder(count = 1): void {
    if (count !== 1 || this.config.firstRealOrderWizardMaxOrders !== 1) {
      throw new FirstRealOrderWizardBulkBlockedError();
    }
  }

  assertMaxItems(itemCount: number): void {
    if (itemCount > this.config.firstRealOrderWizardMaxItems) {
      throw new FirstRealOrderWizardBulkBlockedError();
    }
  }

  assertAllowedAccount(accountSlug?: string | null): void {
    const allowed = this.config.firstRealOrderWizardAllowedAccountSlugs;
    if (allowed.length > 0 && (!accountSlug || !allowed.includes(accountSlug))) {
      throw new FirstRealOrderWizardOrderNotAllowedError();
    }
  }

  assertAllowedOrder(magazordOrderId: string): void {
    const allowed = this.config.firstRealOrderWizardAllowedMagazordOrderIds;
    if (allowed.length > 0 && !allowed.includes(magazordOrderId)) {
      throw new FirstRealOrderWizardOrderNotAllowedError();
    }
  }

  assertAllowedSkus(skus: string[]): void {
    const allowed = this.config.firstRealOrderWizardAllowedSkus;
    if (allowed.length === 0) return;
    for (const sku of skus) {
      if (!allowed.includes(sku)) throw new FirstRealOrderWizardSkuNotAllowedError(sku);
    }
  }

  assertSafeManualPayload(order: unknown): void {
    if (!order || Array.isArray(order) || typeof order !== 'object') {
      throw new FirstRealOrderWizardUnsafePayloadError();
    }
    this.assertNoSecrets(order);
    const skus = this.extractSkus(order);
    this.assertSingleOrder(1);
    this.assertMaxItems(skus.length);
    this.assertAllowedSkus(skus);
  }
}

export function extractSkus(order: unknown): string[] {
  const record = toRecord(order);
  return getItems(record)
    .map((item) => (item && typeof item === 'object' ? skuFromRecord(toRecord(item)) : ''))
    .filter(Boolean);
}

function getItems(record: Record<string, unknown>): unknown[] {
  return Array.isArray(record.itens)
    ? (record.itens as unknown[])
    : Array.isArray(record.produtos)
      ? (record.produtos as unknown[])
      : [];
}

function skuFromRecord(record: Record<string, unknown>): string {
  return (
    toSafeString(record.sku) ??
    toSafeString(record.codigo) ??
    toSafeString(record.produtoCodigo) ??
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
