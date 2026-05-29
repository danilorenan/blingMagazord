import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { DatabaseService } from '../../database/database.service';
import { OrderPreparationService } from '../../domain/orders/order-preparation.service';
import { MagazordOrdersClient } from '../../integrations/magazord/orders/magazord-orders.client';
import {
  RealOrderPilotReadBlockedError,
  RealOrderPilotUnsafePayloadError,
} from '../real-order-pilot.errors';
import { RealOrderPilotPrepareLocalInput } from '../real-order-pilot.schemas';
import { RealOrderPilotSafetyService } from './real-order-pilot-safety.service';
import { RealOrderPilotReadinessService } from './real-order-pilot-readiness.service';

@Injectable()
export class RealOrderPilotPreparationService {
  constructor(
    private readonly config: AppConfigService,
    private readonly db: DatabaseService,
    private readonly ordersClient: MagazordOrdersClient,
    private readonly preparation: OrderPreparationService,
    private readonly readiness: RealOrderPilotReadinessService,
    private readonly safety: RealOrderPilotSafetyService,
  ) {}

  async prepareLocal(accountId: string, input: RealOrderPilotPrepareLocalInput) {
    const account = await this.db.integrationAccount.findUnique({ where: { id: accountId } });
    this.safety.assertAllowedAccount(account?.slug);
    this.safety.assertAllowedOrder(input.magazordOrderId);
    let order: unknown;
    if (input.source === 'READ_REAL_MAGAZORD') {
      if (!this.config.realOrderPilotAllowMagazordRead) throw new RealOrderPilotReadBlockedError();
      order = await this.ordersClient.getOrderById(accountId, input.magazordOrderId);
    } else {
      order = input.order;
    }
    if (!order || Array.isArray(order)) throw new RealOrderPilotUnsafePayloadError();
    const skus = extractSkus(order);
    this.safety.assertSingleOrder(1);
    this.safety.assertItemLimit(skus.length);
    this.safety.assertAllowedSkus(skus);
    this.safety.assertNoSecrets(order);
    const prepared = await this.preparation.prepareMagazordOrder(accountId, order);
    const readiness = await this.readiness.getReadiness(accountId, input.magazordOrderId);
    return this.safety.sanitizeOutput({
      prepared,
      readiness,
      writesPerformed: false,
      externalCalls: input.source === 'READ_REAL_MAGAZORD' ? ['MAGAZORD_READ'] : [],
    });
  }
}

function extractSkus(order: unknown): string[] {
  if (!order || typeof order !== 'object') return [];
  const record = order as Record<string, unknown>;
  const items: unknown[] = Array.isArray(record.itens)
    ? (record.itens as unknown[])
    : Array.isArray(record.produtos)
      ? (record.produtos as unknown[])
      : [];
  return items
    .map((item) => (item && typeof item === 'object' ? getSkuFromItem(item) : ''))
    .filter(Boolean);
}

function getSkuFromItem(item: object): string {
  const record = item as Record<string, unknown>;
  return (
    toSafeString(record.sku) ??
    toSafeString(record.codigo) ??
    toSafeString(record.produtoCodigo) ??
    ''
  );
}

function toSafeString(value: unknown): string | undefined {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed || undefined;
  }
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return undefined;
}
