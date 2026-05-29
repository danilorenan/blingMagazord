import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { maskSensitiveData } from '../../common/utils/mask-sensitive-data';
import { BlingInvoicesClient } from '../../integrations/bling/invoices/bling-invoices.client';
import { BlingInvoiceRaw } from '../../integrations/bling/invoices/bling-invoices.types';
import { FiscalEventJobProducer } from '../../jobs/producers/fiscal-event-job.producer';
import { InvoiceJobProducer } from '../../jobs/producers/invoice-job.producer';
import { SyncLogService } from '../sync/sync-log.service';
import { normalizeInvoiceStatus } from './invoice-normalization';
import { BlingInvoicePollingGuardService } from '../polling/bling-invoice-polling-guard.service';
import { PollingCursorService } from '../polling/polling-cursor.service';
import { PollingRunService } from '../polling/polling-run.service';
import {
  BlingInvoicePollingInput,
  BlingInvoicePollingInputSchema,
  BlingInvoicePollingResult,
  ParsedBlingInvoicePollingInput,
  PollingWindow,
} from '../polling/polling.types';

type ObjectRecord = Record<string, unknown>;

type InvoicePollingWindow = PollingWindow & {
  maxInvoices: number;
  enqueueSyncToMagazord: boolean;
  enqueueFiscalEvents: boolean;
};

@Injectable()
export class BlingInvoicePollingService {
  constructor(
    private readonly config: AppConfigService,
    private readonly guard: BlingInvoicePollingGuardService,
    private readonly cursorService: PollingCursorService,
    private readonly runService: PollingRunService,
    private readonly invoicesClient: BlingInvoicesClient,
    private readonly invoiceJobs: InvoiceJobProducer,
    private readonly fiscalEventJobs: FiscalEventJobProducer,
    private readonly syncLogs: SyncLogService,
  ) {}

  async dryRunPollInvoices(
    accountId: string,
    input: BlingInvoicePollingInput,
  ): Promise<BlingInvoicePollingResult> {
    const parsed = BlingInvoicePollingInputSchema.parse({ ...input, dryRun: true });
    if (parsed.fetchPreview) {
      await this.guard.assertPollingAllowed(accountId, parsed.mode);
    }
    const cursor = await this.cursorService.getOrCreateCursor(accountId, 'BLING', 'INVOICES');
    const window = this.buildPollingWindowFromCursor(parsed, cursor.lastFetchedUpdatedAt);
    let fetchedCount = 0;
    let pageCount = 0;

    if (parsed.fetchPreview) {
      const preview = await this.fetchInvoices(accountId, window);
      fetchedCount = preview.invoices.length;
      pageCount = preview.pageCount;
    }

    return {
      accountId,
      mode: parsed.mode,
      dryRun: true,
      windowStart: window.windowStart.toISOString(),
      windowEnd: window.windowEnd.toISOString(),
      cursorBefore: cursor.cursorValue,
      cursorAfter: cursor.cursorValue,
      fetchedCount,
      enqueuedCount: 0,
      skippedCount: 0,
      failedCount: 0,
      pageCount,
      warnings: parsed.fetchPreview ? [] : ['FETCH_PREVIEW_DISABLED'],
    };
  }

  async pollInvoicesOnce(
    accountId: string,
    input: BlingInvoicePollingInput,
  ): Promise<BlingInvoicePollingResult> {
    const parsed = BlingInvoicePollingInputSchema.parse(input);
    await this.guard.assertPollingAllowed(accountId, parsed.mode);

    const cursor = await this.cursorService.getOrCreateCursor(accountId, 'BLING', 'INVOICES');
    const window = this.buildPollingWindowFromCursor(parsed, cursor.lastFetchedUpdatedAt);
    const run = await this.runService.createRun({
      accountId,
      source: 'BLING',
      resource: 'INVOICES',
      mode: parsed.mode,
      windowStart: window.windowStart,
      windowEnd: window.windowEnd,
      cursorBefore: cursor.cursorValue,
      limit: window.maxInvoices,
      metadata: {
        pageSize: window.pageSize,
        maxPages: window.maxPages,
        enqueueSyncToMagazord: window.enqueueSyncToMagazord,
        enqueueFiscalEvents: window.enqueueFiscalEvents,
      },
    });

    await this.cursorService.markRunning(cursor.id);
    await this.syncLogs.logInfo({
      accountId,
      entity: 'POLLING_RUN',
      entityId: run.id,
      action: 'bling_invoice_polling_started',
      direction: 'BLING_TO_MAGAZORD',
      message: 'Bling invoice polling started',
      requestPayload: {
        mode: parsed.mode,
        windowStart: window.windowStart.toISOString(),
        windowEnd: window.windowEnd.toISOString(),
        pageSize: window.pageSize,
        maxPages: window.maxPages,
        maxInvoices: window.maxInvoices,
      },
    });

    const counters = {
      fetchedCount: 0,
      enqueuedCount: 0,
      skippedCount: 0,
      failedCount: 0,
      pageCount: 0,
    };

    try {
      const fetched = await this.fetchInvoices(accountId, window);
      counters.fetchedCount = fetched.invoices.length;
      counters.pageCount = fetched.pageCount;

      const seen = new Set<string>();
      let latestUpdatedAt: Date | null = cursor.lastFetchedUpdatedAt;
      let latestExternalId: string | null = cursor.lastFetchedExternalId;

      for (const invoice of fetched.invoices) {
        const externalId = this.getInvoiceExternalId(invoice);
        const accessKey = this.getInvoiceAccessKey(invoice);
        const dedupeKey = accessKey ?? externalId;
        if (!dedupeKey) {
          counters.skippedCount += 1;
          counters.failedCount += 1;
          continue;
        }
        if (seen.has(dedupeKey)) {
          counters.skippedCount += 1;
          continue;
        }
        seen.add(dedupeKey);

        try {
          const enqueued = await this.enqueueFetchedInvoice(accountId, invoice, {
            enqueueSyncToMagazord: window.enqueueSyncToMagazord,
            enqueueFiscalEvents: window.enqueueFiscalEvents,
          });
          counters.enqueuedCount += enqueued;
          const updatedAt = this.getInvoiceUpdatedAt(invoice);
          if (updatedAt && (!latestUpdatedAt || updatedAt >= latestUpdatedAt)) {
            latestUpdatedAt = updatedAt;
            latestExternalId = externalId ?? accessKey;
          }
        } catch {
          counters.failedCount += 1;
        }
      }

      const cursorAfter = latestUpdatedAt?.toISOString() ?? cursor.cursorValue;
      await this.cursorService.markSuccess(cursor.id, {
        cursorValue: cursorAfter,
        lastFetchedUpdatedAt: latestUpdatedAt,
        lastFetchedExternalId: latestExternalId,
        metadata: { runId: run.id },
      });
      await (counters.failedCount > 0
        ? this.runService.markPartial(run.id, { ...counters, cursorAfter })
        : this.runService.markSuccess(run.id, { ...counters, cursorAfter }));
      await this.syncLogs.logSuccess({
        accountId,
        entity: 'POLLING_RUN',
        entityId: run.id,
        action: 'bling_invoice_polling_succeeded',
        direction: 'BLING_TO_MAGAZORD',
        message: 'Bling invoice polling finished',
        responsePayload: counters,
      });

      return {
        accountId,
        mode: parsed.mode,
        dryRun: false,
        runId: run.id,
        windowStart: window.windowStart.toISOString(),
        windowEnd: window.windowEnd.toISOString(),
        cursorBefore: cursor.cursorValue,
        cursorAfter,
        ...counters,
        warnings: counters.failedCount > 0 ? ['POLLING_RUN_PARTIAL'] : [],
      };
    } catch (error) {
      await this.cursorService.markError(cursor.id, error);
      await this.runService.markError(run.id, error, counters);
      await this.syncLogs.logError({
        accountId,
        entity: 'POLLING_RUN',
        entityId: run.id,
        action: 'bling_invoice_polling_failed',
        direction: 'BLING_TO_MAGAZORD',
        message: error instanceof Error ? error.message : 'Bling invoice polling failed',
        retryable: true,
      });
      throw error;
    }
  }

  buildPollingWindow(accountId: string, input: BlingInvoicePollingInput) {
    void accountId;
    return this.buildPollingWindowFromCursor(BlingInvoicePollingInputSchema.parse(input), null);
  }

  processFetchedInvoice(accountId: string, rawInvoice: BlingInvoiceRaw) {
    return this.enqueueFetchedInvoice(accountId, rawInvoice, {
      enqueueSyncToMagazord: false,
      enqueueFiscalEvents: false,
    });
  }

  async enqueueFetchedInvoice(
    accountId: string,
    rawInvoice: BlingInvoiceRaw,
    options: { enqueueSyncToMagazord: boolean; enqueueFiscalEvents: boolean },
  ): Promise<number> {
    const safeInvoice = this.sanitizeInvoiceForJob(rawInvoice);
    await this.invoiceJobs.enqueuePrepareBlingInvoice({
      accountId,
      rawBlingInvoice: safeInvoice,
    });

    let enqueued = 1;
    const externalId = this.getInvoiceExternalId(rawInvoice);
    if (options.enqueueSyncToMagazord && externalId) {
      await this.invoiceJobs.enqueueSyncInvoiceToMagazord({
        accountId,
        blingInvoiceId: externalId,
        force: false,
      });
      enqueued += 1;
    }
    if (options.enqueueFiscalEvents && this.isFiscalEventStatus(rawInvoice)) {
      await this.maybeEnqueueFiscalEvent(accountId, rawInvoice, options);
      enqueued += 1;
    }
    return enqueued;
  }

  async maybeEnqueueFiscalEvent(
    accountId: string,
    rawInvoice: BlingInvoiceRaw,
    options: { enqueueFiscalEvents: boolean },
  ) {
    if (!options.enqueueFiscalEvents || !this.isFiscalEventStatus(rawInvoice)) return null;
    const record = rawInvoice as ObjectRecord;
    return this.fiscalEventJobs.enqueuePrepareFiscalEvent({
      accountId,
      rawFiscalEvent: this.sanitizeInvoiceForJob({
        id: record.id,
        blingInvoiceId: record.id,
        chaveAcesso: record.chaveAcesso ?? record.chave,
        status: record.status ?? record.situacao,
        motivo: record.motivo ?? record.mensagem,
        dataEvento: record.dataCancelamento ?? record.dataAutorizacao ?? record.dataEmissao,
        numero: record.numero ?? record.numeroNota,
        serie: record.serie,
      }),
    });
  }

  updateCursorFromFetchedInvoices(accountId: string, invoices: BlingInvoiceRaw[]) {
    void accountId;
    let lastUpdatedAt: Date | null = null;
    let lastExternalId: string | null = null;
    for (const invoice of invoices) {
      const updatedAt = this.getInvoiceUpdatedAt(invoice);
      if (updatedAt && (!lastUpdatedAt || updatedAt >= lastUpdatedAt)) {
        lastUpdatedAt = updatedAt;
        lastExternalId = this.getInvoiceExternalId(invoice) ?? this.getInvoiceAccessKey(invoice);
      }
    }
    return { lastUpdatedAt, lastExternalId };
  }

  private buildPollingWindowFromCursor(
    input: ParsedBlingInvoicePollingInput,
    cursorUpdatedAt: Date | null,
  ): InvoicePollingWindow {
    const now = new Date();
    const windowEnd = input.to && input.to < now ? input.to : now;
    const fallbackStart = new Date(
      windowEnd.getTime() - this.config.blingInvoicePollingLookbackMinutes * 60_000,
    );
    const windowStart = input.updatedAfter ?? input.from ?? cursorUpdatedAt ?? fallbackStart;

    return {
      windowStart: windowStart > windowEnd ? windowEnd : windowStart,
      windowEnd,
      pageSize: Math.min(
        input.pageSize ?? this.config.blingInvoicePollingPageSize,
        this.config.blingInvoicePollingPageSize,
      ),
      maxPages: Math.min(
        input.maxPages ?? this.config.blingInvoicePollingMaxPages,
        this.config.blingInvoicePollingMaxPages,
      ),
      maxOrders: Math.min(
        input.maxInvoices ?? this.config.blingInvoicePollingMaxInvoicesPerRun,
        this.config.blingInvoicePollingMaxInvoicesPerRun,
      ),
      maxInvoices: Math.min(
        input.maxInvoices ?? this.config.blingInvoicePollingMaxInvoicesPerRun,
        this.config.blingInvoicePollingMaxInvoicesPerRun,
      ),
      enqueueSyncToBling: false,
      enqueueSyncToMagazord:
        input.enqueueSyncToMagazord ?? this.config.blingInvoicePollingEnqueueSyncToMagazord,
      enqueueFiscalEvents:
        input.enqueueFiscalEvents ?? this.config.blingInvoicePollingEnqueueFiscalEvents,
    };
  }

  private async fetchInvoices(accountId: string, window: InvoicePollingWindow) {
    const invoices: BlingInvoiceRaw[] = [];
    let pageCount = 0;

    for (let page = 1; page <= window.maxPages && invoices.length < window.maxInvoices; page += 1) {
      const pageInvoices = await this.invoicesClient.listInvoicesUpdatedAfter(
        accountId,
        window.windowStart,
        { page, limit: window.pageSize },
      );
      pageCount = page;
      invoices.push(...pageInvoices.slice(0, window.maxInvoices - invoices.length));
      if (pageInvoices.length < window.pageSize || pageInvoices.length === 0) break;
    }

    return { invoices, pageCount };
  }

  private getInvoiceExternalId(invoice: BlingInvoiceRaw): string | null {
    const record = invoice as ObjectRecord;
    const value = record.id ?? record.numero ?? record.numeroNota;
    if (typeof value === 'string' || typeof value === 'number') {
      const normalized = String(value).trim();
      return normalized.length > 0 ? normalized : null;
    }
    return null;
  }

  private getInvoiceAccessKey(invoice: BlingInvoiceRaw): string | null {
    const record = invoice as ObjectRecord;
    const value = record.chaveAcesso ?? record.chave;
    if (typeof value !== 'string' && typeof value !== 'number') return null;
    const digits = String(value).replace(/\D/g, '');
    return digits.length > 0 ? digits : null;
  }

  private getInvoiceUpdatedAt(invoice: BlingInvoiceRaw): Date | null {
    const record = invoice as ObjectRecord;
    const value =
      record.dataAtualizacao ??
      record.updatedAt ??
      record.alteradoEm ??
      record.dataAutorizacao ??
      record.dataEmissao;
    if (typeof value !== 'string' && !(value instanceof Date)) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  private isFiscalEventStatus(invoice: BlingInvoiceRaw): boolean {
    const record = invoice as ObjectRecord;
    const status = normalizeInvoiceStatus(record.status ?? record.situacao);
    return status === 'CANCELED' || status === 'REJECTED' || status === 'DENIED';
  }

  private sanitizeInvoiceForJob<T>(value: T): T {
    return maskSensitiveData(this.redactXml(value));
  }

  private redactXml<T>(value: T): T {
    if (Array.isArray(value)) {
      return value.map((item: unknown) => this.redactXml(item)) as T;
    }
    if (!value || typeof value !== 'object') return value;
    const record = value as Record<string, unknown>;
    const redacted = Object.entries(record).reduce<Record<string, unknown>>((acc, [key, item]) => {
      if (/xml/i.test(key) && typeof item === 'string') {
        const size = Buffer.byteLength(item);
        acc[key] =
          this.config.blingInvoicePollingRejectLargeXml ||
          size > this.config.blingInvoicePollingMaxXmlBytes
            ? { redacted: true, reason: 'XML omitted from polling job payload', size }
            : item;
        return acc;
      }
      acc[key] = this.redactXml(item);
      return acc;
    }, {});
    return redacted as T;
  }
}
