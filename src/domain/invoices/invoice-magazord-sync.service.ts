import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { IdempotencyService } from '../idempotency/idempotency.service';
import { OrderMappingService } from '../orders/order-mapping.service';
import { SyncLogService } from '../sync/sync-log.service';
import { MagazordInvoicesClient } from '../../integrations/magazord/invoices/magazord-invoices.client';
import { CanonicalInvoiceToMagazordInvoiceMapper } from '../../mappers/magazord/canonical-invoice-to-magazord-invoice.mapper';
import { CanonicalInvoice } from './canonical-invoice.schema';
import {
  InvoiceMagazordExternalSyncError,
  InvoiceMagazordSyncNotReadyError,
  InvoiceMagazordUpdateNotSupportedError,
} from './invoice.errors';
import { InvoiceMappingRepository } from './invoice-mapping.repository';
import { calculateInvoiceSourceHash } from './invoice-normalization';
import { InvoiceReadinessService } from './invoice-readiness.service';
import {
  InvoiceMagazordSyncOptions,
  InvoiceMagazordSyncResult,
} from './invoice-magazord-sync.types';

const SCOPE = 'INVOICE_MAGAZORD_SYNC';

@Injectable()
export class InvoiceMagazordSyncService {
  private readonly mapper = new CanonicalInvoiceToMagazordInvoiceMapper();

  constructor(
    private readonly config: AppConfigService,
    private readonly invoices: InvoiceMappingRepository,
    private readonly orders: OrderMappingService,
    private readonly readiness: InvoiceReadinessService,
    private readonly magazordInvoices: MagazordInvoicesClient,
    private readonly idempotency: IdempotencyService,
    private readonly syncLog: SyncLogService,
  ) {}

  async dryRunSyncInvoiceToMagazord(
    accountId: string,
    blingInvoiceId: string,
    options: InvoiceMagazordSyncOptions = {},
  ): Promise<InvoiceMagazordSyncResult> {
    const startedAt = Date.now();
    await this.syncLog.logInfo({
      accountId,
      entity: 'invoice',
      entityId: blingInvoiceId,
      action: 'invoice_magazord_dry_run_started',
      direction: 'BLING_TO_MAGAZORD',
      message: 'Dry-run Magazord invoice sync started',
    });
    const built = await this.buildMagazordPayloadForInvoice(accountId, blingInvoiceId, options);
    await this.syncLog.logSuccess({
      accountId,
      entity: 'invoice',
      entityId: blingInvoiceId,
      action: 'invoice_magazord_dry_run_succeeded',
      direction: 'BLING_TO_MAGAZORD',
      message: 'Dry-run Magazord invoice sync succeeded',
      responsePayload: {
        ready: built.ready,
        blockers: built.blockers,
        xmlHash: built.payload.xmlHash,
      },
    });
    return this.toResult(built, 'DRY_RUN', 'READY', Date.now() - startedAt);
  }

  async syncInvoiceToMagazord(
    accountId: string,
    blingInvoiceId: string,
    options: InvoiceMagazordSyncOptions = {},
  ): Promise<InvoiceMagazordSyncResult> {
    const startedAt = Date.now();
    const key = this.idempotency.buildKey({
      accountId,
      scope: SCOPE,
      entity: 'INVOICE',
      externalId: blingInvoiceId,
    });
    await this.idempotency.acquireLock({
      accountId,
      scope: SCOPE,
      entity: 'INVOICE',
      externalId: blingInvoiceId,
    });

    try {
      await this.syncLog.logInfo({
        accountId,
        entity: 'invoice',
        entityId: blingInvoiceId,
        action: 'invoice_magazord_sync_started',
        direction: 'BLING_TO_MAGAZORD',
        message: 'Magazord invoice sync started',
      });
      const built = await this.buildMagazordPayloadForInvoice(accountId, blingInvoiceId, options);

      if (built.invoice.magazordInvoiceId && !options.force) {
        await this.invoices.markSkipped(built.invoice.id);
        await this.idempotency.markCompleted({
          accountId,
          scope: SCOPE,
          key,
          metadata: { action: 'SKIPPED' },
        });
        await this.syncLog.logSuccess({
          accountId,
          entity: 'invoice',
          entityId: blingInvoiceId,
          action: 'invoice_magazord_sync_skipped',
          direction: 'BLING_TO_MAGAZORD',
          message: 'Invoice already synced to Magazord',
        });
        return this.toResult(built, 'SKIPPED', 'SKIPPED', Date.now() - startedAt);
      }

      if (built.invoice.magazordInvoiceId && options.force) {
        throw new InvoiceMagazordUpdateNotSupportedError();
      }

      if (!built.ready) throw new InvoiceMagazordSyncNotReadyError(built.blockers);

      const upsert = await this.magazordInvoices.upsertInvoice(accountId, built.payload);
      const targetHash = calculateInvoiceSourceHash({
        ...built.payload,
        xml: undefined,
        xmlHash: built.payload.xmlHash,
        response: upsert.response,
      });
      await this.invoices.markSyncedWithMagazordResult(built.invoice.id, {
        magazordInvoiceId: upsert.magazordInvoiceId,
        targetHash,
        rawMagazordResponse: upsert.response,
      });
      await this.idempotency.markCompleted({
        accountId,
        scope: SCOPE,
        key,
        metadata: { action: upsert.action, magazordInvoiceId: upsert.magazordInvoiceId },
      });
      await this.syncLog.logSuccess({
        accountId,
        entity: 'invoice',
        entityId: blingInvoiceId,
        action: 'invoice_magazord_sync_succeeded',
        direction: 'BLING_TO_MAGAZORD',
        message: 'Invoice synced to Magazord',
        responsePayload: { action: upsert.action, magazordInvoiceId: upsert.magazordInvoiceId },
      });

      return {
        ...this.toResult(built, upsert.action, 'SYNCED', Date.now() - startedAt),
        magazordInvoiceId: upsert.magazordInvoiceId,
      };
    } catch (error) {
      await this.idempotency.markFailed({
        accountId,
        scope: SCOPE,
        key,
        metadata: { error: error instanceof Error ? error.message : 'Unknown error' },
      });
      const invoice = await this.invoices.findByBlingInvoiceId(accountId, blingInvoiceId);
      if (invoice)
        await this.invoices.markError(
          invoice.id,
          error instanceof Error ? error.message : 'Unknown error',
        );
      await this.syncLog.logError({
        accountId,
        entity: 'invoice',
        entityId: blingInvoiceId,
        action: 'invoice_magazord_sync_failed',
        direction: 'BLING_TO_MAGAZORD',
        message: 'Invoice Magazord sync failed',
        errorCode: error instanceof Error ? error.name : 'UNKNOWN_ERROR',
      });
      throw this.toSafeSyncError(error);
    }
  }

  async validateReadyForMagazordSync(
    accountId: string,
    blingInvoiceId: string,
  ): Promise<{ ready: boolean; blockers: string[]; warnings: string[] }> {
    const built = await this.buildMagazordPayloadForInvoice(accountId, blingInvoiceId);
    return { ready: built.ready, blockers: built.blockers, warnings: built.warnings };
  }

  async buildMagazordPayloadForInvoice(
    accountId: string,
    blingInvoiceId: string,
    options: InvoiceMagazordSyncOptions = {},
  ) {
    void options;
    const invoice = await this.invoices.getByBlingInvoiceId(accountId, blingInvoiceId);
    const readiness = this.readiness.build(invoice);
    const order = invoice.orderMappingId
      ? await this.orders.findById(invoice.orderMappingId)
      : null;
    const canonical = toCanonicalInvoice(invoice);
    const mapped = this.mapper.map(canonical, invoice, order, {
      requireOrderMapping: this.config.magazordInvoiceRequireOrderMapping,
      requireXml: this.config.magazordInvoiceRequireXml,
    });
    const blockers = Array.from(new Set([...readiness.blockers, ...mapped.missingRequirements]));
    const warnings = Array.from(new Set([...readiness.warnings, ...mapped.warnings]));

    return {
      invoice,
      order,
      payload: mapped.payload,
      preview: this.mapper.toPreview(mapped.payload),
      ready: blockers.length === 0,
      warnings,
      blockers,
    };
  }

  private toResult(
    built: Awaited<ReturnType<InvoiceMagazordSyncService['buildMagazordPayloadForInvoice']>>,
    action: InvoiceMagazordSyncResult['action'],
    status: string,
    durationMs: number,
  ): InvoiceMagazordSyncResult {
    return {
      invoiceMappingId: built.invoice.id,
      blingInvoiceId: built.invoice.blingInvoiceId,
      magazordInvoiceId: built.invoice.magazordInvoiceId,
      accessKey: built.invoice.accessKey,
      invoiceNumber: built.invoice.invoiceNumber,
      series: built.invoice.invoiceSeries,
      action,
      status,
      ready: built.ready,
      warnings: built.warnings,
      blockers: built.blockers,
      payloadPreview: action === 'DRY_RUN' ? built.preview : undefined,
      durationMs,
    };
  }

  private toSafeSyncError(error: unknown): Error {
    if (error instanceof InvoiceMagazordSyncNotReadyError) return error;
    if (error instanceof InvoiceMagazordUpdateNotSupportedError) return error;
    if (error instanceof Error) return error;
    return new InvoiceMagazordExternalSyncError();
  }
}

function toCanonicalInvoice(
  invoice: Awaited<ReturnType<InvoiceMappingRepository['getByBlingInvoiceId']>>,
): CanonicalInvoice {
  return {
    accountId: invoice.accountId,
    externalSource: 'BLING',
    externalId: invoice.blingInvoiceId ?? invoice.id,
    orderExternalId: invoice.blingOrderId ?? undefined,
    blingOrderId: invoice.blingOrderId ?? undefined,
    magazordOrderId: invoice.magazordOrderId ?? undefined,
    accessKey: invoice.accessKey,
    invoiceNumber: invoice.invoiceNumber ?? undefined,
    series: invoice.invoiceSeries ?? undefined,
    invoiceSeries: invoice.invoiceSeries ?? undefined,
    status:
      invoice.status === 'CANCELLED'
        ? 'CANCELED'
        : invoice.status === 'WAITING' || invoice.status === 'SENT_TO_MAGAZORD'
          ? 'UNKNOWN'
          : invoice.status,
    fiscalStatus:
      invoice.fiscalStatus === 'CANCELED' || invoice.fiscalStatus === 'CANCELLED'
        ? 'CANCELED'
        : invoice.fiscalStatus === 'ISSUED' || invoice.fiscalStatus === 'AUTHORIZED'
          ? invoice.fiscalStatus
          : 'UNKNOWN',
    issueDate: invoice.issueDate,
    issuedAt: invoice.issuedAt ?? undefined,
    authorizedAt: invoice.authorizedAt,
    canceledAt: invoice.canceledAt,
    xml: invoice.xml,
    xmlHash: invoice.xmlHash,
    totalAmount: invoice.totalAmount ? Number(invoice.totalAmount) : null,
    rawPayload: isRecord(invoice.rawBlingPayload) ? invoice.rawBlingPayload : {},
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
