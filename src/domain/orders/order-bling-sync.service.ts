import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { maskSensitiveData } from '../../common/utils/mask-sensitive-data';
import { calculateOrderSourceHash } from './order-normalization';
import { IdempotencyService } from '../idempotency/idempotency.service';
import { SyncLogService } from '../sync/sync-log.service';
import { BlingOrdersClient } from '../../integrations/bling/orders/bling-orders.client';
import { BlingContactsClient } from '../../integrations/bling/contacts/bling-contacts.client';
import {
  BlingOrderApiError,
  BlingOrderConflictError,
  BlingOrderValidationError,
} from '../../integrations/bling/orders/bling-orders.errors';
import { BlingOrderPayloadSchema } from '../../integrations/bling/orders/bling-orders.schemas';
import { MagazordOrderToCanonicalMapper } from '../../mappers/magazord/magazord-order-to-canonical.mapper';
import { CanonicalOrderToBlingOrderMapper } from '../../mappers/bling/canonical-order-to-bling-order.mapper';
import { AppConfigService } from '../../config/app-config.service';
import { OrderItemMappingService } from './order-item-mapping.service';
import { OrderMappingService } from './order-mapping.service';
import { OrderReadinessService } from './order-readiness.service';
import { ProductMappingService } from '../products/product-mapping.service';
import { ProductVariationMappingService } from '../products/product-variation-mapping.service';
import { OrderRoutingResolverService } from './order-routing-resolver.service';
import { OrderDepositSplitService } from './order-deposit-split.service';
import {
  BlingOrderUpdateNotSupportedError,
  OrderBlingExternalSyncError,
  OrderBlingPayloadValidationError,
  OrderBlingSyncConflictError,
  OrderBlingSyncNotReadyError,
} from './order.errors';
import { OrderBlingSyncOptions, OrderBlingSyncResult } from './order-bling-sync.types';
import { validateBlingOrderPayloadForRealExecution } from './order-bling-real-payload-validation';

const IDEMPOTENCY_SCOPE = 'ORDER_BLING_SYNC';

@Injectable()
export class OrderBlingSyncService {
  private readonly orderMapper = new MagazordOrderToCanonicalMapper();
  private readonly blingMapper: CanonicalOrderToBlingOrderMapper;

  constructor(
    config: AppConfigService,
    private readonly orderMappings: OrderMappingService,
    private readonly itemMappings: OrderItemMappingService,
    private readonly readiness: OrderReadinessService,
    private readonly blingOrders: BlingOrdersClient,
    private readonly blingContacts: BlingContactsClient,
    private readonly productMappings: ProductMappingService,
    private readonly variationMappings: ProductVariationMappingService,
    private readonly routing: OrderRoutingResolverService,
    private readonly orderDepositSplit: OrderDepositSplitService,
    private readonly idempotency: IdempotencyService,
    private readonly syncLogs: SyncLogService,
  ) {
    this.blingMapper = new CanonicalOrderToBlingOrderMapper(config);
  }

  async dryRunSyncOrderToBling(
    accountId: string,
    magazordOrderId: string,
    options: OrderBlingSyncOptions = {},
  ): Promise<OrderBlingSyncResult> {
    const startedAt = Date.now();
    await this.syncLogs.logInfo({
      accountId,
      entity: 'OrderMapping',
      entityId: magazordOrderId,
      action: 'order_bling_dry_run_started',
      direction: 'MAGAZORD_TO_BLING',
      message: 'Order Bling dry-run started',
      requestPayload: { magazordOrderId, options },
    });
    const built = await this.buildBlingPayloadForOrder(accountId, magazordOrderId, options);

    await this.syncLogs.logSuccess({
      accountId,
      entity: 'OrderMapping',
      entityId: built.order.id,
      action: 'order_bling_dry_run_succeeded',
      direction: 'MAGAZORD_TO_BLING',
      message: 'Order Bling dry-run succeeded',
      responsePayload: { ready: built.ready, blockers: built.blockers },
    });

    return {
      orderMappingId: built.order.id,
      magazordOrderId: built.order.magazordOrderId,
      orderNumber: built.order.magazordOrderNumber,
      blingOrderId: built.order.blingOrderId,
      action: 'DRY_RUN',
      status: built.ready ? 'READY' : 'NOT_READY',
      ready: built.ready,
      warnings: built.warnings,
      blockers: built.blockers,
      payloadPreview: built.payload,
      durationMs: Date.now() - startedAt,
    };
  }

  async syncOrderToBling(
    accountId: string,
    magazordOrderId: string,
    options: OrderBlingSyncOptions = {},
  ): Promise<OrderBlingSyncResult> {
    const startedAt = Date.now();
    const idempotencyKey = this.idempotency.buildKey({
      accountId,
      scope: IDEMPOTENCY_SCOPE,
      entity: 'OrderMapping',
      externalId: magazordOrderId,
    });

    await this.idempotency.acquireLock({
      accountId,
      scope: IDEMPOTENCY_SCOPE,
      entity: 'OrderMapping',
      externalId: magazordOrderId,
      metadata: { magazordOrderId },
    });

    try {
      const built = await this.buildBlingPayloadForOrder(accountId, magazordOrderId, {
        ...options,
        validateRealPayload: true,
      });

      if (built.order.blingOrderId && !options.force) {
        await this.orderMappings.markSkipped(built.order.id);
        await this.syncLogs.logInfo({
          accountId,
          entity: 'OrderMapping',
          entityId: built.order.id,
          action: 'order_bling_sync_skipped',
          direction: 'MAGAZORD_TO_BLING',
          message: 'Order Bling sync skipped because blingOrderId already exists',
          requestPayload: { magazordOrderId },
          responsePayload: { blingOrderId: built.order.blingOrderId },
        });
        await this.idempotency.markCompleted({
          accountId,
          scope: IDEMPOTENCY_SCOPE,
          key: idempotencyKey,
          metadata: { magazordOrderId, action: 'SKIPPED' },
        });
        return this.toResult(built, 'SKIPPED', 'SKIPPED', startedAt, built.order.blingOrderId);
      }

      if (built.order.blingOrderId && options.force) {
        throw new BlingOrderUpdateNotSupportedError();
      }
      if (!built.ready) {
        throw new OrderBlingSyncNotReadyError(built.blockers);
      }

      await this.syncLogs.logInfo({
        accountId,
        entity: 'OrderMapping',
        entityId: built.order.id,
        action: 'order_bling_sync_started',
        direction: 'MAGAZORD_TO_BLING',
        message: 'Order Bling sync started',
        requestPayload: { magazordOrderId },
      });

      const result = await this.blingOrders.upsertOrder(accountId, built.providerPayload);
      const targetHash = calculateOrderSourceHash(built.providerPayload);
      await this.orderMappings.markSyncedWithBlingResult(built.order.id, {
        blingOrderId: result.blingOrderId,
        targetHash,
        rawBlingResponse: result.response,
      });
      await this.syncLogs.logSuccess({
        accountId,
        entity: 'OrderMapping',
        entityId: built.order.id,
        action: 'order_bling_sync_succeeded',
        direction: 'MAGAZORD_TO_BLING',
        message: 'Order synchronized to Bling',
        requestPayload: { magazordOrderId, payload: built.payload },
        responsePayload: { action: result.action, blingOrderId: result.blingOrderId },
      });
      await this.idempotency.markCompleted({
        accountId,
        scope: IDEMPOTENCY_SCOPE,
        key: idempotencyKey,
        metadata: { magazordOrderId, action: result.action },
      });

      return this.toResult(built, result.action, 'SYNCED', startedAt, result.blingOrderId);
    } catch (error) {
      await this.idempotency.markFailed({
        accountId,
        scope: IDEMPOTENCY_SCOPE,
        key: idempotencyKey,
        metadata: { magazordOrderId, error: error instanceof Error ? error.name : 'UNKNOWN_ERROR' },
      });
      await this.orderMappings
        .findByMagazordOrderId(accountId, magazordOrderId)
        .then((order) =>
          order
            ? this.orderMappings.markError(order.id, this.toSafePersistedError(error))
            : undefined,
        );
      await this.syncLogs.logError({
        accountId,
        entity: 'OrderMapping',
        entityId: magazordOrderId,
        action: 'order_bling_sync_failed',
        direction: 'MAGAZORD_TO_BLING',
        message: error instanceof Error ? error.message : 'Order Bling sync failed',
        errorCode: error instanceof Error ? error.name : 'UNKNOWN_ERROR',
        retryable: error instanceof OrderBlingExternalSyncError,
      });

      throw this.toSafeSyncError(error);
    }
  }

  async validateReadyForBlingSync(accountId: string, magazordOrderId: string) {
    const built = await this.buildBlingPayloadForOrder(accountId, magazordOrderId);
    return { ready: built.ready, blockers: built.blockers, warnings: built.warnings };
  }

  async debugBlingPayloadForRealExecution(accountId: string, magazordOrderId: string) {
    const built = await this.buildBlingPayloadForOrder(accountId, magazordOrderId, {
      resolveProviderContract: true,
    });
    return {
      orderMappingId: built.order.id,
      magazordOrderId: built.order.magazordOrderId,
      orderNumber: built.order.magazordOrderNumber,
      validForRealExecution: built.realPayloadValidation.validForRealExecution,
      blockers: built.realPayloadValidation.blockers,
      warnings: built.realPayloadValidation.warnings,
      payloadPreview: built.payload,
      suspectedRiskFields: built.realPayloadValidation.suspectedRiskFields,
      localValidationErrors: built.realPayloadValidation.localValidationErrors,
      providerErrorSample: this.extractProviderErrorSample(built.order.lastError),
      outboundBlingRequestDebug: this.buildOutboundBlingRequestDebug(built.providerPayload),
      providerContractChecks: built.providerContractChecks,
      contatoHasBlingId: built.providerContract.contact.found,
      contatoBlingId: built.providerContract.contact.contactId,
      itemProductMappings: built.providerContract.items,
      parcelas: built.providerContract.payments,
      providerPayloadPreview: built.payload,
      routing: built.routing,
      splitPreview: built.splitPreview,
    };
  }

  async buildBlingPayloadForOrder(
    accountId: string,
    magazordOrderId: string,
    options: OrderBlingSyncOptions = {},
  ) {
    const order = await this.orderMappings.getByMagazordOrderId(accountId, magazordOrderId);
    const items = await this.itemMappings.listByOrder(order.id);
    const readiness = await this.readiness.getOrderReadiness(accountId, magazordOrderId);
    if (!order.rawMagazordOrder) {
      throw new OrderBlingSyncNotReadyError(['RAW_MAGAZORD_ORDER_MISSING']);
    }

    const [canonical, routingDecision] = await Promise.all([
      Promise.resolve(this.orderMapper.mapOrder(accountId, order.rawMagazordOrder)),
      this.routing.resolve({
        sourceMagazordAccountId: accountId,
        magazordOrderId,
        rawPayload: order.rawMagazordOrder,
      }),
    ]);
    const splitPreview = await this.orderDepositSplit.previewFromRaw({
      sourceMagazordAccountId: accountId,
      magazordOrderId,
      rawPayload: order.rawMagazordOrder,
    });
    const mapped = this.blingMapper.map(canonical.order, order, items);
    const providerContract = await this.resolveProviderContract(accountId, mapped.payload, items, {
      enabled: Boolean(options.validateRealPayload ?? options.resolveProviderContract),
    });
    const providerPayload = providerContract.payload;
    const realPayloadValidation = validateBlingOrderPayloadForRealExecution(providerPayload);
    const realPayloadBlockers = options.validateRealPayload ? realPayloadValidation.blockers : [];
    const realPayloadWarnings = options.validateRealPayload ? [] : realPayloadValidation.blockers;
    const routingBlockers = this.routing.buildExecutionBlockers(routingDecision, accountId);
    const legacySuborderBlockers = options.validateRealPayload
      ? this.buildLegacySuborderBlockers(splitPreview)
      : [];
    const blockers = Array.from(
      new Set([
        ...readiness.blockers,
        ...mapped.missingRequirements,
        ...realPayloadBlockers,
        ...routingBlockers,
        ...legacySuborderBlockers,
      ]),
    );
    const warnings = Array.from(
      new Set([...readiness.warnings, ...mapped.warnings, ...realPayloadWarnings]),
    );

    try {
      BlingOrderPayloadSchema.parse(providerPayload);
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new OrderBlingPayloadValidationError('Invalid Bling order payload');
      }
      throw error;
    }

    return {
      order,
      items,
      canonical: canonical.order,
      providerPayload,
      payload: maskSensitiveData(providerPayload),
      ready: blockers.length === 0,
      warnings,
      blockers,
      realPayloadValidation,
      providerContract,
      providerContractChecks: this.buildProviderContractChecks(providerPayload, providerContract),
      splitPreview: readPath(splitPreview, ['orderSplitPreview']),
      routing: {
        routingRequired: routingDecision.routingRequired,
        routingStatus: routingDecision.status,
        sourceMagazordAccountId: routingDecision.sourceMagazordAccountId,
        targetBlingAccountId: routingDecision.targetBlingAccountId,
        targetBlingAccountSlug: routingDecision.targetBlingAccountSlug,
        matchedRules: routingDecision.matchedRules,
        routingBlockers,
        routingWarnings: routingDecision.warnings,
        confidence: routingDecision.confidence,
      },
    };
  }

  private async resolveProviderContract(
    accountId: string,
    payload: z.infer<typeof BlingOrderPayloadSchema>,
    items: Awaited<ReturnType<OrderItemMappingService['listByOrder']>>,
    options: { enabled: boolean },
  ) {
    const enrichedPayload = structuredClone(payload);
    const document = enrichedPayload.contato.numeroDocumento;
    const contact = {
      attempted: false,
      found: false,
      contactId: undefined as string | undefined,
      count: 0,
    };

    if (options.enabled && document) {
      contact.attempted = true;
      const lookup = await this.blingContacts.findContactByDocument(accountId, document);
      contact.found = lookup.found;
      contact.contactId = lookup.exactContact?.id;
      contact.count = lookup.count;
      if (lookup.exactContact?.id) {
        enrichedPayload.contato = { ...enrichedPayload.contato, id: lookup.exactContact.id };
      }
    }

    const itemContract = await Promise.all(
      enrichedPayload.itens.map(async (item, index) => {
        const sourceItem = items[index];
        const productId = await this.resolveBlingProductId(sourceItem);
        if (productId) {
          enrichedPayload.itens[index] = {
            ...item,
            produto: { id: productId },
          };
        }
        return {
          sku: item.codigo,
          productMappingId: sourceItem.productMappingId,
          variationMappingId: sourceItem.variationMappingId,
          blingProductId: productId,
          hasBlingProductId: Boolean(productId),
        };
      }),
    );

    return {
      payload: enrichedPayload,
      contact,
      items: itemContract,
      payments: (enrichedPayload.parcelas ?? []).map((parcela, index) => ({
        index,
        dataVencimento: parcela.dataVencimento,
        valid: isValidDate(parcela.dataVencimento),
      })),
    };
  }

  private async resolveBlingProductId(
    item: Awaited<ReturnType<OrderItemMappingService['listByOrder']>>[number] | undefined,
  ): Promise<string | undefined> {
    if (!item) return undefined;
    if (item.blingProductId) return item.blingProductId;
    if (item.variationMappingId) {
      const variation = await this.variationMappings.findById(item.variationMappingId);
      if (variation?.blingVariationId) return variation.blingVariationId;
    }
    if (item.productMappingId) {
      const product = await this.productMappings.findById(item.productMappingId);
      if (product?.blingProductId) return product.blingProductId;
    }
    return undefined;
  }

  private buildProviderContractChecks(
    payload: z.infer<typeof BlingOrderPayloadSchema>,
    contract: Awaited<ReturnType<OrderBlingSyncService['resolveProviderContract']>>,
  ) {
    return [
      {
        id: 'BLING_CONTACT_ID',
        passed: Boolean(payload.contato.id),
        severity: 'CRITICAL',
        blocker: 'BLING_CONTACT_ID_MISSING',
      },
      ...contract.items.map((item) => ({
        id: `BLING_PRODUCT_ID:${item.sku}`,
        passed: item.hasBlingProductId,
        severity: 'CRITICAL',
        blocker: 'ITEM_BLING_PRODUCT_ID_MISSING',
      })),
      ...contract.payments.map((payment) => ({
        id: `PAYMENT_DUE_DATE:${String(payment.index)}`,
        passed: payment.valid,
        severity: 'CRITICAL',
        blocker: 'PAYMENT_DUE_DATE_INVALID',
      })),
    ];
  }

  private buildLegacySuborderBlockers(splitPreview: unknown): string[] {
    const orderSplitPreview = readRecord(readPath(splitPreview, ['orderSplitPreview']));
    const splitRequired = orderSplitPreview.splitRequired === true;
    const idempotencyPreview = readArray(orderSplitPreview.suborderIdempotencyPreview);
    const hasExistingSuborderPlan = idempotencyPreview.some(
      (preview) =>
        preview.existingOrderSubMapping === true || preview.existingLocalMapping === true,
    );
    const blockers: string[] = [];
    if (splitRequired) blockers.push('MULTI_DEPOSIT_ORDER_SPLIT_REQUIRED');
    if (splitRequired || hasExistingSuborderPlan) {
      blockers.push(
        'ORDER_HAS_SUBORDER_SPLIT_PLAN',
        'USE_SUBORDER_FLOW_INSTEAD',
        'SUBORDER_REAL_EXECUTION_NOT_ENABLED',
      );
    }
    return blockers;
  }

  private toResult(
    built: Awaited<ReturnType<OrderBlingSyncService['buildBlingPayloadForOrder']>>,
    action: OrderBlingSyncResult['action'],
    status: string,
    startedAt: number,
    blingOrderId?: string | null,
  ): OrderBlingSyncResult {
    return {
      orderMappingId: built.order.id,
      magazordOrderId: built.order.magazordOrderId,
      orderNumber: built.order.magazordOrderNumber,
      blingOrderId,
      action,
      status,
      ready: true,
      warnings: built.warnings,
      blockers: [],
      routing: built.routing,
      durationMs: Date.now() - startedAt,
    };
  }

  private toSafeSyncError(error: unknown): Error {
    if (error instanceof BlingOrderValidationError) {
      return new OrderBlingPayloadValidationError(
        this.validationErrorMessage(error.details),
        error.details,
      );
    }
    if (error instanceof BlingOrderConflictError) {
      return new OrderBlingSyncConflictError();
    }
    if (error instanceof BlingOrderApiError) {
      return new OrderBlingExternalSyncError(error.message, error.retryable);
    }
    return error instanceof Error ? error : new OrderBlingExternalSyncError();
  }

  private validationErrorMessage(details: unknown): string {
    const providerMessage =
      details && typeof details === 'object'
        ? (details as Record<string, unknown>).providerMessage
        : undefined;
    return typeof providerMessage === 'string' && providerMessage.trim().length > 0
      ? `Order Bling payload validation failed: ${providerMessage}`
      : 'Order Bling payload validation failed';
  }

  private toSafePersistedError(error: unknown): string {
    if (error instanceof BlingOrderValidationError) {
      return JSON.stringify({
        code: 'BLING_ORDER_VALIDATION_ERROR',
        message: error.message,
        details: error.details,
      });
    }
    return error instanceof Error ? error.message : 'Order Bling sync failed';
  }

  private extractProviderErrorSample(lastError: string | null): unknown {
    if (!lastError) return null;
    try {
      const parsed = JSON.parse(lastError) as unknown;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
      const details = (parsed as Record<string, unknown>).details;
      if (!details || typeof details !== 'object' || Array.isArray(details)) return null;
      const record = details as Record<string, unknown>;
      return maskSensitiveData({
        providerStatus: record.providerStatus,
        providerErrorCode: record.providerErrorCode,
        providerMessage: record.providerMessage,
        providerValidationErrors: record.providerValidationErrors,
        externalRequestId: record.externalRequestId,
        providerPath: record.providerPath,
        operation: record.operation,
      });
    } catch {
      return null;
    }
  }

  private buildOutboundBlingRequestDebug(payload: unknown): unknown {
    const serialized = JSON.stringify(payload);
    const bodyTopLevelKeys =
      payload && typeof payload === 'object' && !Array.isArray(payload) ? Object.keys(payload) : [];
    return {
      providerPath: '/Api/v3/pedidos/vendas',
      contentType: 'application/json',
      wouldSendBody: serialized.length > 0 && serialized !== '{}',
      bodyByteLength: Buffer.byteLength(serialized, 'utf8'),
      bodyTopLevelKeys,
    };
  }
}

function isValidDate(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value === '0000-00-00') return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function readPath(source: unknown, path: string[]): unknown {
  return path.reduce<unknown>((current, key) => {
    if (!current || typeof current !== 'object' || Array.isArray(current)) return undefined;
    return (current as Record<string, unknown>)[key];
  }, source);
}

function readRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function readArray(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? value.filter(
        (item): item is Record<string, unknown> =>
          Boolean(item) && typeof item === 'object' && !Array.isArray(item),
      )
    : [];
}
