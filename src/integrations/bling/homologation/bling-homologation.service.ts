import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../../config/app-config.service';
import { DatabaseService } from '../../../database/database.service';
import { IntegrationAccountService } from '../../../domain/accounts/integration-account.service';
import { InvoiceReadinessService } from '../../../domain/invoices/invoice-readiness.service';
import { OrderBlingSyncService } from '../../../domain/orders/order-bling-sync.service';
import { OrderReadinessService } from '../../../domain/orders/order-readiness.service';
import { JobAttemptService } from '../../../domain/sync/job-attempt.service';
import { SyncLogService } from '../../../domain/sync/sync-log.service';
import { maskSensitiveData } from '../../../common/utils/mask-sensitive-data';
import { BlingAuthService } from '../auth/bling-auth.service';
import { BlingTokenService } from '../auth/bling-token.service';
import { BlingHttpClientFactory } from '../http/bling-http-client.factory';
import { BlingInvoicesClient } from '../invoices/bling-invoices.client';
import { BlingHomologationNotReadyError } from './bling-homologation.errors';
import {
  BlingRealInvoiceListPreviewInput,
  BlingRealWriteConfirmation,
} from './bling-homologation.schemas';
import { BlingHomologationReport } from './bling-homologation.types';
import { BlingRealOperationGuardService } from './bling-real-operation-guard.service';

interface SafeResult {
  ok: boolean;
  data?: unknown;
  error?: string;
}

@Injectable()
export class BlingHomologationService {
  constructor(
    private readonly config: AppConfigService,
    private readonly accounts: IntegrationAccountService,
    private readonly auth: BlingAuthService,
    private readonly tokenService: BlingTokenService,
    private readonly httpClientFactory: BlingHttpClientFactory,
    private readonly guard: BlingRealOperationGuardService,
    private readonly orderReadiness: OrderReadinessService,
    private readonly orderSync: OrderBlingSyncService,
    private readonly invoiceReadiness: InvoiceReadinessService,
    private readonly invoices: BlingInvoicesClient,
    private readonly syncLogs: SyncLogService,
    private readonly jobAttempts: JobAttemptService,
    private readonly database: DatabaseService,
  ) {}

  async getHomologationStatus(accountId: string): Promise<unknown> {
    const [account, readiness, oauthStatus, guardStatus] = await Promise.all([
      this.accounts.getAccountById(accountId),
      this.accounts.validateAccountReadiness(accountId),
      this.auth.getAuthStatus(accountId),
      this.guard.getGuardStatus(accountId),
    ]);
    const blockers = [...guardStatus.blockers];

    return {
      accountId,
      accountSlug: account.slug,
      realReadEnabled: this.config.blingRealReadEnabled,
      realSyncEnabled: this.config.blingRealSyncEnabled,
      homologationMode: this.config.blingHomologationMode,
      reportsEnabled: this.config.blingHomologationReportsEnabled,
      requiresConfirmation: this.config.blingRealSyncRequireConfirmation,
      accountAllowed: guardStatus.accountAllowed,
      oauthReady: oauthStatus.authorized,
      accountReadiness: readiness,
      oauthStatus,
      guardStatus,
      warnings: [...readiness.warnings, ...guardStatus.warnings],
      blockers,
    };
  }

  validateOAuthStatus(accountId: string) {
    return this.auth.getAuthStatus(accountId);
  }

  async validateRealReadConnection(accountId: string): Promise<unknown> {
    await this.guard.assertRealReadAllowed(accountId, 'test-read-connection-real');
    const token = await this.tokenService.getValidAccessToken(accountId);
    const client = this.httpClientFactory.createApiClient();
    const response = await client.get<unknown>(this.config.blingHomologationTestConnectionPath, {
      headers: { authorization: `Bearer ${token}` },
      query: { limite: 1 },
      retryEnabled: false,
      maxRetries: 0,
      timeoutMs: this.config.blingRealRequestTimeoutMs,
    });
    return {
      ok: true,
      path: this.config.blingHomologationTestConnectionPath,
      status: response.status,
      responsePreview: safePreview(response.data),
    };
  }

  async validateOrderPayload(accountId: string, magazordOrderId: string) {
    return this.dryRunOrderToBling(accountId, magazordOrderId);
  }

  async dryRunOrderToBling(accountId: string, magazordOrderId: string): Promise<unknown> {
    const [guardStatus, readiness, dryRun] = await Promise.all([
      this.guard.getGuardStatus(accountId, { operation: 'WRITE', magazordOrderId }),
      safeCall(() => this.orderReadiness.getOrderReadiness(accountId, magazordOrderId)),
      safeCall(() => this.orderSync.dryRunSyncOrderToBling(accountId, magazordOrderId)),
    ]);
    const blockers = [
      ...guardStatus.blockers.filter((blocker) => blocker !== 'CONFIRMATION_REQUIRED'),
      ...(!readiness.ok ? ['ORDER_NOT_PREPARED'] : []),
      ...(!dryRun.ok ? ['ORDER_NOT_READY_FOR_BLING_SYNC'] : []),
    ];

    return {
      accountId,
      magazordOrderId,
      writesPerformed: false,
      guardStatus,
      readiness,
      payloadValidation: dryRun,
      readyForControlledRealSync: blockers.length === 0,
      blockers,
      warnings: guardStatus.warnings,
      nextRecommendedAction: nextAction(blockers),
    };
  }

  async runRealOrderSync(
    accountId: string,
    magazordOrderId: string,
    input: BlingRealWriteConfirmation,
  ): Promise<unknown> {
    await this.guard.assertRealWriteAllowed(accountId, {
      ...input,
      magazordOrderId,
    });
    const preflight = await this.orderSync.dryRunSyncOrderToBling(accountId, magazordOrderId, {
      force: input.force,
    });
    if (!preflight.ready) {
      throw new BlingHomologationNotReadyError(preflight.blockers);
    }

    const result = await this.orderSync.syncOrderToBling(accountId, magazordOrderId, {
      force: input.force,
    });
    await this.syncLogs.logSuccess({
      accountId,
      entity: 'BlingHomologation',
      entityId: magazordOrderId,
      action: 'bling_real_order_sync_succeeded',
      direction: 'MAGAZORD_TO_BLING',
      message: 'Controlled real Bling order sync completed',
      requestPayload: { magazordOrderId, force: input.force },
      responsePayload: result,
    });

    return { writesPerformed: true, result: maskSensitiveData(result) };
  }

  validateInvoiceReadiness(accountId: string, blingInvoiceId: string) {
    return this.invoiceReadiness.getInvoiceReadiness(accountId, blingInvoiceId);
  }

  async runRealInvoiceLookup(accountId: string, blingInvoiceId: string): Promise<unknown> {
    await this.guard.assertRealReadAllowed(accountId, 'invoice-read-real');
    const invoice = await this.invoices.getInvoiceById(accountId, blingInvoiceId);
    return redactXml(invoice);
  }

  async runRealInvoicesSafeList(
    accountId: string,
    input: BlingRealInvoiceListPreviewInput,
  ): Promise<unknown> {
    await this.guard.assertRealReadAllowed(accountId, 'invoice-list-real-preview');
    const limit = Math.min(
      input.limit ?? 1,
      this.config.blingRealReadMaxInvoicesPerRun,
      this.config.blingInvoicePollingPageSize,
    );
    const invoices = input.updatedAfter
      ? await this.invoices.listInvoicesUpdatedAfter(accountId, input.updatedAfter, {
          limit,
          status: input.status,
        })
      : await this.invoices.listInvoices(accountId, { limit, status: input.status });

    return {
      count: Math.min(invoices.length, limit),
      limit,
      invoices: invoices.slice(0, limit).map(redactXml),
    };
  }

  async generateBlingHomologationReport(
    accountId: string,
    magazordOrderId?: string,
  ): Promise<BlingHomologationReport> {
    const [accountReadiness, blingOAuthStatus, guardStatus] = await Promise.all([
      this.accounts.validateAccountReadiness(accountId),
      safeCall(() => this.auth.getAuthStatus(accountId)),
      this.guard.getGuardStatus(accountId, {
        operation: magazordOrderId ? 'WRITE' : undefined,
        magazordOrderId,
      }),
    ]);
    const [orderReadiness, orderPayloadValidation, lastOrderSyncLog, lastOrderJobAttempts] =
      magazordOrderId
        ? await Promise.all([
            safeCall(() => this.orderReadiness.getOrderReadiness(accountId, magazordOrderId)),
            safeCall(() => this.orderSync.dryRunSyncOrderToBling(accountId, magazordOrderId)),
            this.database.syncLog.findFirst({
              where: { accountId, entityId: magazordOrderId },
              orderBy: { createdAt: 'desc' },
            }),
            this.jobAttempts.findByEntity(accountId, 'ORDER', magazordOrderId),
          ])
        : [undefined, undefined, undefined, []];
    const lastInvoicePollingRuns = await this.database.pollingRun.findMany({
      where: { accountId, source: 'BLING', resource: 'INVOICES' },
      orderBy: { createdAt: 'desc' },
      take: 5,
    });
    const blockers = [
      ...guardStatus.blockers,
      ...(!blingOAuthStatus.ok ? ['BLING_OAUTH_STATUS_UNAVAILABLE'] : []),
    ];

    return {
      accountId,
      generatedAt: new Date().toISOString(),
      blingOAuthStatus,
      accountReadiness,
      guardStatus,
      orderReadiness,
      orderPayloadValidation,
      lastOrderSyncLog: maskSensitiveData(lastOrderSyncLog),
      lastOrderJobAttempts: lastOrderJobAttempts.slice(0, 20).map(maskSensitiveData),
      lastInvoicePollingRuns: lastInvoicePollingRuns.map(maskSensitiveData),
      warnings: guardStatus.warnings,
      blockers,
      nextRecommendedAction: nextAction(blockers),
    };
  }
}

async function safeCall<T>(factory: () => Promise<T>): Promise<SafeResult> {
  try {
    return { ok: true, data: redactXml(await factory()) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

function safePreview(value: unknown): unknown {
  const redacted = redactXml(maskSensitiveData(value));
  const text = JSON.stringify(redacted ?? null);
  return text.length > 2000 ? { truncated: true, size: text.length } : redacted;
}

function redactXml(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => redactXml(item));
  if (!value || typeof value !== 'object') return value;
  const record = value as Record<string, unknown>;
  return Object.keys(record).reduce<Record<string, unknown>>((acc, key) => {
    const item = record[key];
    if (/xml/i.test(key) && typeof item === 'string') {
      acc[key] = { redacted: true, hasXml: item.length > 0, size: Buffer.byteLength(item) };
    } else {
      acc[key] = redactXml(item);
    }
    return acc;
  }, {});
}

function nextAction(blockers: string[]): string {
  if (blockers.includes('BLING_REAL_SYNC_DISABLED'))
    return 'Enable BLING_REAL_SYNC_ENABLED only after dry-run-full is clean';
  if (blockers.includes('BLING_REAL_READ_DISABLED'))
    return 'Enable BLING_REAL_READ_ENABLED only for controlled read checks';
  if (blockers.includes('ACCOUNT_NOT_ALLOWLISTED'))
    return 'Add account slug to BLING_REAL_ALLOWED_ACCOUNT_SLUGS';
  if (blockers.includes('ORDER_NOT_ALLOWLISTED'))
    return 'Add the order id or external reference to the Bling real sync allowlist';
  if (blockers.includes('BLING_OAUTH_NOT_READY'))
    return 'Complete or refresh Bling OAuth before real operations';
  if (blockers.includes('CONFIRMATION_REQUIRED'))
    return 'Repeat the request with the exact confirmation phrase';
  if (blockers.includes('ORDER_NOT_READY_FOR_BLING_SYNC'))
    return 'Fix order readiness before attempting real sync';
  return 'Run dry-run-full, review payload and blockers, then execute one allowlisted real operation';
}
