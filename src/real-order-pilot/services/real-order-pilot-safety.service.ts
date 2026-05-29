import { Injectable } from '@nestjs/common';
import { PilotRun } from '@prisma/client';
import { maskSensitiveData } from '../../common/utils/mask-sensitive-data';
import { AppConfigService } from '../../config/app-config.service';
import {
  RealOrderPilotBulkBlockedError,
  RealOrderPilotConfirmationRequiredError,
  RealOrderPilotOrderNotAllowedError,
  RealOrderPilotSkuNotAllowedError,
  RealOrderPilotUnsafePayloadError,
  RealOrderPilotWarningAcceptanceRequiredError,
} from '../real-order-pilot.errors';
import { REAL_ORDER_PILOT_WARNING_ACCEPTANCE_PHRASE } from '../real-order-pilot.types';

@Injectable()
export class RealOrderPilotSafetyService {
  constructor(private readonly config: AppConfigService) {}

  sanitizeOutput<T>(value: T): T {
    return maskSensitiveData(value);
  }

  sanitizeOrderPreview(order: unknown) {
    const safe = toRecord(maskSensitiveData(order));
    const items: unknown[] = Array.isArray(safe.itens)
      ? (safe.itens as unknown[])
      : Array.isArray(safe.produtos)
        ? (safe.produtos as unknown[])
        : [];
    const skus = items
      .map((item) => (typeof item === 'object' && item ? getString(item, ['sku', 'codigo']) : ''))
      .filter(Boolean);
    return this.sanitizeOutput({
      id: getString(safe, ['id', 'codigo', 'numeroPedido']),
      numero: getString(safe, ['numero', 'numeroPedido']),
      status: getString(safe, ['status', 'situacao']),
      total: safe.valorTotal ?? safe.total,
      itemCount: items.length,
      skus,
      customer: sanitizeCustomer(safe.cliente ?? safe.comprador),
    });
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
      throw new RealOrderPilotUnsafePayloadError();
    }
  }

  assertSingleOrder(count = 1): void {
    if (count !== 1 || this.config.realOrderPilotMaxOrders !== 1) {
      throw new RealOrderPilotBulkBlockedError();
    }
  }

  assertItemLimit(itemCount: number): void {
    if (itemCount > this.config.realOrderPilotMaxItems) throw new RealOrderPilotBulkBlockedError();
  }

  assertAllowedAccount(accountSlug?: string | null): void {
    const allowed = this.config.realOrderPilotAllowedAccountSlugs;
    if (allowed.length > 0 && (!accountSlug || !allowed.includes(accountSlug))) {
      throw new RealOrderPilotOrderNotAllowedError();
    }
  }

  assertAllowedOrder(magazordOrderId: string): void {
    const allowed = this.config.realOrderPilotAllowedMagazordOrderIds;
    if (allowed.length > 0 && !allowed.includes(magazordOrderId)) {
      throw new RealOrderPilotOrderNotAllowedError();
    }
  }

  assertAllowedSkus(skus: string[]): void {
    const allowed = this.config.realOrderPilotAllowedSkus;
    if (allowed.length === 0) return;
    for (const sku of skus) {
      if (!allowed.includes(sku)) throw new RealOrderPilotSkuNotAllowedError(sku);
    }
  }

  assertConfirmation(input: { confirmRealOrderPilot?: boolean; confirmationPhrase?: string }) {
    if (
      this.config.realOrderPilotRequireConfirmation &&
      (!input.confirmRealOrderPilot ||
        input.confirmationPhrase !== this.config.realOrderPilotConfirmationPhrase)
    ) {
      throw new RealOrderPilotConfirmationRequiredError();
    }
  }

  assertWarningAcceptance(
    warnings: string[],
    input: {
      overrideWarnings?: boolean;
      acceptedWarnings?: string[];
      warningAcceptancePhrase?: string;
    },
  ) {
    if (warnings.length === 0) return;
    const accepted = new Set(input.acceptedWarnings ?? []);
    const missing = warnings.filter((warning) => !accepted.has(warning));
    if (
      !input.overrideWarnings ||
      input.warningAcceptancePhrase !== REAL_ORDER_PILOT_WARNING_ACCEPTANCE_PHRASE ||
      missing.length > 0
    ) {
      throw new RealOrderPilotWarningAcceptanceRequiredError(warnings);
    }
  }

  assertPilotRunRealControlled(run: PilotRun): void {
    if (run.mode !== 'REAL_CONTROLLED') throw new RealOrderPilotOrderNotAllowedError();
  }
}

function getString(source: object, keys: string[]): string | undefined {
  const record = toRecord(source);
  for (const key of keys) {
    const value = toSafeString(record[key]);
    if (value) return value;
  }
  return undefined;
}

function sanitizeCustomer(value: unknown) {
  if (!value || typeof value !== 'object') return undefined;
  const record = toRecord(value);
  return {
    name: record.nome ?? record.razaoSocial,
    document: maskDocument(record.documento ?? record.cpf ?? record.cnpj),
    email: maskEmail(record.email),
    phone: maskPhone(record.telefone ?? record.celular),
  };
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
