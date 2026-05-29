import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { DatabaseService } from '../../database/database.service';
import { OrderBlingSyncService } from '../../domain/orders/order-bling-sync.service';
import { OrderDepositSplitService } from '../../domain/orders/order-deposit-split.service';
import { OrderItemMappingService } from '../../domain/orders/order-item-mapping.service';
import { OrderMappingService } from '../../domain/orders/order-mapping.service';
import { RealOrderPilotRunNotFoundError } from '../real-order-pilot.errors';
import { RealOrderPilotBlingVerificationService } from './real-order-pilot-bling-verification.service';
import { RealOrderPilotContactFlowService } from './real-order-pilot-contact-flow.service';
import { RealOrderPilotReadinessService } from './real-order-pilot-readiness.service';
import { RealOrderPilotSafetyService } from './real-order-pilot-safety.service';

@Injectable()
export class RealOrderPilotReportService {
  constructor(
    private readonly config: AppConfigService,
    private readonly db: DatabaseService,
    private readonly orders: OrderMappingService,
    private readonly items: OrderItemMappingService,
    private readonly safety: RealOrderPilotSafetyService,
    private readonly readiness: RealOrderPilotReadinessService,
    private readonly blingVerification: RealOrderPilotBlingVerificationService,
    private readonly orderBlingSync: OrderBlingSyncService,
    private readonly orderDepositSplit: OrderDepositSplitService,
    private readonly contactFlow: RealOrderPilotContactFlowService,
  ) {}

  async getPostExecutionReport(accountId: string, magazordOrderId: string) {
    const order = await this.orders.findByMagazordOrderId(accountId, magazordOrderId);
    const items = order ? await this.items.listByOrder(order.id) : [];
    const runs = await this.db.pilotRun.findMany({
      where: { accountId },
      include: { steps: true },
      orderBy: { updatedAt: 'desc' },
      take: 5,
    });
    const relatedRun = runs.find((run) =>
      Array.isArray(run.allowedMagazordOrderIds)
        ? run.allowedMagazordOrderIds.includes(magazordOrderId)
        : JSON.stringify(run.allowedMagazordOrderIds).includes(magazordOrderId),
    );
    const dryRunStep = relatedRun?.steps.find((step) => step.stepKey === 'DRY_RUN_ORDER_TO_BLING');
    const realStep = relatedRun?.steps.find((step) => step.stepKey === 'REAL_SYNC_ORDER_TO_BLING');
    const manualStep = relatedRun?.steps.find(
      (step) => step.stepKey === 'MANUAL_VERIFY_ORDER_IN_BLING',
    );
    return this.safety.sanitizeOutput({
      orderMapping: order
        ? {
            id: order.id,
            magazordOrderId: order.magazordOrderId,
            syncStatus: order.syncStatus,
            status: order.status,
            blingOrderIdPresent: Boolean(order.blingOrderId),
            lastSyncedAt: order.lastSyncedAt,
            lastError: order.lastError,
          }
        : null,
      itemCount: items.length,
      pilotRun: relatedRun
        ? { id: relatedRun.id, status: relatedRun.status, mode: relatedRun.mode }
        : null,
      dryRunTimestamp: dryRunStep?.finishedAt,
      realExecutionTimestamp: realStep?.finishedAt,
      manualVerificationPending: manualStep?.status !== 'PASSED',
      nextRecommendedAction: order?.blingOrderId
        ? 'Manually verify the order in Bling and update manual verification.'
        : 'Do not retry real execution until blockers and idempotency state are reviewed.',
    });
  }

  async assertRunExists(pilotRunId: string) {
    const run = await this.db.pilotRun.findUnique({ where: { id: pilotRunId } });
    if (!run) throw new RealOrderPilotRunNotFoundError();
    return run;
  }

  async getFinalReport(accountId: string, magazordOrderId: string) {
    const [
      postExecutionReport,
      readiness,
      blingVerification,
      payloadDebug,
      contactVerification,
      splitPreview,
    ] = await Promise.all([
      this.readOnlySection('postExecutionReport', () =>
        this.getPostExecutionReport(accountId, magazordOrderId),
      ),
      this.readOnlySection('readiness', () =>
        this.readiness.getReadiness(accountId, magazordOrderId),
      ),
      this.readOnlySection('blingVerification', () =>
        this.blingVerification.verify(accountId, magazordOrderId),
      ),
      this.readOnlySection('payloadDebug', () =>
        this.orderBlingSync.debugBlingPayloadForRealExecution(accountId, magazordOrderId),
      ),
      this.readOnlySection('contactVerification', () =>
        this.contactFlow.verifyByDocument(accountId, magazordOrderId),
      ),
      this.readOnlySection('splitPreview', () =>
        this.orderDepositSplit.preview(accountId, magazordOrderId),
      ),
    ]);

    return this.safety.sanitizeOutput({
      success: true,
      reportType: 'FIRST_REAL_ORDER_STAGE_38_FINAL_REPORT',
      accountId,
      magazordOrderId,
      expectedNumeroLoja: `MAGAZORD-${magazordOrderId}`,
      writesPerformed: false,
      noExternalWritesPerformedByReport: true,
      generatedAt: new Date().toISOString(),
      sections: {
        postExecutionReport,
        readiness,
        blingVerification,
        payloadDebug,
        contactVerification,
        splitPreview,
      },
      antiDuplicationEvidence: this.buildAntiDuplicationEvidence(
        postExecutionReport,
        readiness,
        blingVerification,
      ),
      routing: {
        fromReadiness: readSectionData(readiness, ['routing']),
        fromPayloadDebug: readSectionData(payloadDebug, ['routing']),
        splitPreview: readSectionData(splitPreview, ['orderSplitPreview']),
      },
      environmentSafety: this.buildEnvironmentSafety(),
      stage38Closure: {
        contactHandledInControlledStep: sectionFound(contactVerification),
        saleLinkedLocally: localMappingHasBlingOrderId(blingVerification),
        saleVerifiedByNumeroLoja: verificationFlag(blingVerification, 'apiFoundByNumeroLoja'),
        saleVerifiedById: verificationFlag(blingVerification, 'apiFoundById'),
        idMatchesLocal: verificationFlag(blingVerification, 'idMatchesLocal'),
        numeroLojaMatchesExpected: verificationFlag(blingVerification, 'numeroLojaMatchesExpected'),
        parserPostPostFixed: true,
        manualReconciliationRecorded:
          realStepAction(blingVerification) === 'LINKED_AFTER_PROVIDER_SUCCESS',
      },
      nextRecommendedAction: this.buildFinalRecommendedAction(blingVerification),
    });
  }

  private async readOnlySection<T>(
    name: string,
    read: () => Promise<T>,
  ): Promise<ReadOnlySection<T>> {
    try {
      return { ok: true, data: await read() };
    } catch (error) {
      return {
        ok: false,
        error: {
          section: name,
          code: errorCode(error),
          message: safeErrorMessage(error),
        },
      };
    }
  }

  private buildEnvironmentSafety() {
    const flags = {
      blingRealSyncEnabled: this.config.blingRealSyncEnabled,
      realOrderPilotEnabled: this.config.realOrderPilotEnabled,
      realOrderPilotAllowBlingWrite: this.config.realOrderPilotAllowBlingWrite,
      realOrderPilotBlockExecutionByDefault: this.config.realOrderPilotBlockExecutionByDefault,
      realControlledEnabled: this.config.realControlledEnabled,
      realControlledBlockOrderRealSyncByDefault:
        this.config.realControlledBlockOrderRealSyncByDefault,
      realControlledBlockCatalogRealSyncByDefault:
        this.config.realControlledBlockCatalogRealSyncByDefault,
      realControlledBlockInvoiceRealSyncByDefault:
        this.config.realControlledBlockInvoiceRealSyncByDefault,
      realControlledBlockFiscalEventRealSyncByDefault:
        this.config.realControlledBlockFiscalEventRealSyncByDefault,
      magazordRealSyncEnabled: this.config.magazordRealSyncEnabled,
      magazordOrderPollingEnabled: this.config.magazordOrderPollingEnabled,
      blingInvoicePollingEnabled: this.config.blingInvoicePollingEnabled,
    };

    return {
      flags,
      realOrderPilotBlocked:
        !flags.realOrderPilotEnabled ||
        flags.realOrderPilotBlockExecutionByDefault ||
        !flags.realOrderPilotAllowBlingWrite ||
        !flags.blingRealSyncEnabled,
      realControlledOrderSyncBlocked:
        !flags.realControlledEnabled || flags.realControlledBlockOrderRealSyncByDefault,
      blingRealSyncBlocked: !flags.blingRealSyncEnabled,
      massSyncAndPollingBlocked:
        !flags.magazordRealSyncEnabled &&
        !flags.magazordOrderPollingEnabled &&
        !flags.blingInvoicePollingEnabled,
      catalogRealSyncBlocked: flags.realControlledBlockCatalogRealSyncByDefault,
      invoiceRealSyncBlocked: flags.realControlledBlockInvoiceRealSyncByDefault,
      fiscalEventRealSyncBlocked: flags.realControlledBlockFiscalEventRealSyncByDefault,
    };
  }

  private buildAntiDuplicationEvidence(
    postExecutionReport: ReadOnlySection<unknown>,
    readiness: ReadOnlySection<unknown>,
    blingVerification: ReadOnlySection<unknown>,
  ) {
    return {
      localHasBlingOrderId:
        localMappingHasBlingOrderId(blingVerification) ||
        Boolean(readSectionData(postExecutionReport, ['orderMapping', 'blingOrderIdPresent'])),
      readinessHasBlingOrderId: Boolean(readSectionData(readiness, ['hasBlingOrderId'])),
      apiFoundByNumeroLoja: verificationFlag(blingVerification, 'apiFoundByNumeroLoja'),
      apiFoundById: verificationFlag(blingVerification, 'apiFoundById'),
      idMatchesLocal: verificationFlag(blingVerification, 'idMatchesLocal'),
      numeroLojaMatchesExpected: verificationFlag(blingVerification, 'numeroLojaMatchesExpected'),
      idempotencyPolicy:
        'A linked OrderMapping must block another real execution with ORDER_ALREADY_SYNCED_TO_BLING.',
      lookupPolicy:
        'Only exact numeroLoja matches are accepted for idempotency; broad provider lists are ignored.',
    };
  }

  private buildFinalRecommendedAction(blingVerification: ReadOnlySection<unknown>): string {
    const linked = localMappingHasBlingOrderId(blingVerification);
    const verified =
      verificationFlag(blingVerification, 'apiFoundByNumeroLoja') &&
      verificationFlag(blingVerification, 'apiFoundById') &&
      verificationFlag(blingVerification, 'idMatchesLocal') &&
      verificationFlag(blingVerification, 'numeroLojaMatchesExpected');
    if (linked && verified) {
      return 'Keep real-write flags disabled, manually verify the Bling UI if not already done, then prepare the next unit order from the safe read/dry-run flow.';
    }
    return 'Do not retry real execution; review verification and idempotency evidence first.';
  }
}

type ReadOnlySection<T> =
  | { ok: true; data: T }
  | { ok: false; error: { section: string; code: string; message: string } };

function readSectionData(section: ReadOnlySection<unknown>, path: string[]): unknown {
  if (!section.ok) return undefined;
  let value: unknown = section.data;
  for (const key of path) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
    value = (value as Record<string, unknown>)[key];
  }
  return value;
}

function verificationFlag(section: ReadOnlySection<unknown>, key: string): boolean {
  return Boolean(readSectionData(section, ['consistency', key]));
}

function localMappingHasBlingOrderId(section: ReadOnlySection<unknown>): boolean {
  const value = readSectionData(section, ['localMapping', 'blingOrderId']);
  return typeof value === 'string' && value.trim().length > 0;
}

function sectionFound(section: ReadOnlySection<unknown>): boolean {
  return Boolean(readSectionData(section, ['found']));
}

function realStepAction(section: ReadOnlySection<unknown>): string | undefined {
  const value = readSectionData(section, ['pilotStep', 'result', 'action']);
  return typeof value === 'string' ? value : undefined;
}

function errorCode(error: unknown): string {
  if (error && typeof error === 'object') {
    const record = error as Record<string, unknown>;
    if (typeof record.code === 'string') return record.code;
    if (typeof record.name === 'string') return record.name;
  }
  return 'UNKNOWN_READ_ONLY_REPORT_ERROR';
}

function safeErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return 'Read-only report section failed.';
}
