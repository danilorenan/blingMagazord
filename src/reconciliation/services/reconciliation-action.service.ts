import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { CatalogImageJobProducer } from '../../jobs/producers/catalog-image-job.producer';
import { CatalogPriceJobProducer } from '../../jobs/producers/catalog-price-job.producer';
import { CatalogProductJobProducer } from '../../jobs/producers/catalog-product-job.producer';
import { CatalogStockJobProducer } from '../../jobs/producers/catalog-stock-job.producer';
import { CatalogVariationJobProducer } from '../../jobs/producers/catalog-variation-job.producer';
import { FiscalEventJobProducer } from '../../jobs/producers/fiscal-event-job.producer';
import { InvoiceJobProducer } from '../../jobs/producers/invoice-job.producer';
import { OrderJobProducer } from '../../jobs/producers/order-job.producer';
import { OperationalJobRetryService } from '../../jobs/services/operational-job-retry.service';
import {
  ReconciliationActionNotAllowedError,
  ReconciliationActionNotSupportedError,
  ReconciliationConfirmationRequiredError,
  ReconciliationFindingNotFoundError,
  ReconciliationStaleFindingError,
} from '../reconciliation.errors';
import {
  ReconciliationActionResult,
  ReconciliationActionType,
  ReconciliationConfirmationInput,
  ReconciliationFinding,
} from '../reconciliation.types';
import { ReconciliationReportService } from './reconciliation-report.service';

@Injectable()
export class ReconciliationActionService {
  constructor(
    private readonly config: AppConfigService,
    private readonly reports: ReconciliationReportService,
    private readonly orderJobs: OrderJobProducer,
    private readonly invoiceJobs: InvoiceJobProducer,
    private readonly fiscalEventJobs: FiscalEventJobProducer,
    private readonly productJobs: CatalogProductJobProducer,
    private readonly variationJobs: CatalogVariationJobProducer,
    private readonly imageJobs: CatalogImageJobProducer,
    private readonly priceJobs: CatalogPriceJobProducer,
    private readonly stockJobs: CatalogStockJobProducer,
    private readonly jobRetry: OperationalJobRetryService,
  ) {}

  async previewAction(
    findingId: string,
    actionType: ReconciliationActionType,
  ): Promise<ReconciliationActionResult> {
    const finding = await this.resolveFinding(findingId, actionType);
    const action = finding.suggestedActions.find(
      (candidate) => candidate.actionType === actionType,
    );

    if (!action) {
      throw new ReconciliationActionNotSupportedError();
    }

    return {
      findingId,
      actionType,
      executed: false,
      status: 'PREVIEW',
      jobPayloadPreview: action.jobPayloadPreview,
      warnings: [
        'Preview does not enqueue jobs.',
        action.riskLevel === 'HIGH' ? 'This action is high risk and may be preview-only.' : '',
      ].filter(Boolean),
    };
  }

  async executeAction(
    findingId: string,
    actionType: ReconciliationActionType,
    confirmation: ReconciliationConfirmationInput = {},
  ): Promise<ReconciliationActionResult> {
    if (!this.config.reconciliationAllowRepairActions) {
      throw new ReconciliationActionNotAllowedError('Repair actions are disabled');
    }

    const finding = await this.resolveFinding(findingId, actionType);
    const action = finding.suggestedActions.find(
      (candidate) => candidate.actionType === actionType,
    );
    if (!action) {
      throw new ReconciliationActionNotSupportedError();
    }

    if (!this.isExecutable(actionType)) {
      throw new ReconciliationActionNotSupportedError();
    }

    if (
      this.config.reconciliationRequireConfirmationForRepair ||
      action.requiresConfirmation ||
      action.riskLevel === 'HIGH'
    ) {
      this.assertConfirmation(confirmation);
    }

    const payload = action.jobPayloadPreview ?? {};
    const result = await this.enqueue(actionType, payload);

    return {
      findingId,
      actionType,
      executed: true,
      queueName: result.queueName,
      jobName: result.jobName,
      jobId: result.jobId,
      status: actionType === 'RETRY_JOB_ATTEMPT' ? 'RETRIED' : 'ENQUEUED',
      jobPayloadPreview: payload,
      warnings: [
        'Action enqueued an existing job only; no external API was called by reconciliation.',
      ],
    };
  }

  private async resolveFinding(
    findingId: string,
    actionType: ReconciliationActionType,
  ): Promise<ReconciliationFinding> {
    const finding = await this.reports.getFindingById(findingId);
    if (!finding) {
      throw new ReconciliationFindingNotFoundError();
    }

    if (finding.status === 'RESOLVED_BY_CURRENT_STATE') {
      throw new ReconciliationStaleFindingError();
    }

    if (!finding.suggestedActions.some((action) => action.actionType === actionType)) {
      throw new ReconciliationActionNotSupportedError();
    }

    return finding;
  }

  private assertConfirmation(input: ReconciliationConfirmationInput): void {
    if (
      !input.confirmRepairAction ||
      input.confirmationPhrase !== this.config.reconciliationRepairConfirmationPhrase
    ) {
      throw new ReconciliationConfirmationRequiredError();
    }
  }

  private isExecutable(actionType: ReconciliationActionType): boolean {
    return actionType.startsWith('ENQUEUE_') || actionType === 'RETRY_JOB_ATTEMPT';
  }

  private async enqueue(
    actionType: ReconciliationActionType,
    payload: Record<string, unknown>,
  ): Promise<{ queueName: string; jobName: string; jobId: string }> {
    switch (actionType) {
      case 'ENQUEUE_ORDER_SYNC_TO_BLING':
        return this.orderJobs.enqueueSyncOrderToBling({
          accountId: String(payload.accountId),
          magazordOrderId: String(payload.magazordOrderId),
          force: Boolean(payload.force),
        });
      case 'ENQUEUE_INVOICE_SYNC_TO_MAGAZORD':
        return this.invoiceJobs.enqueueSyncInvoiceToMagazord({
          accountId: String(payload.accountId),
          blingInvoiceId: String(payload.blingInvoiceId),
          force: Boolean(payload.force),
        });
      case 'ENQUEUE_FISCAL_EVENT_SYNC_TO_MAGAZORD':
        return this.fiscalEventJobs.enqueueSyncFiscalEventToMagazord({
          accountId: String(payload.accountId),
          cancellationEventId: String(payload.cancellationEventId),
          force: Boolean(payload.force),
        });
      case 'ENQUEUE_CATALOG_PRODUCT_SYNC':
        return this.productJobs.enqueueSyncSimpleProduct({
          accountId: String(payload.accountId),
          sku: String(payload.sku),
          force: Boolean(payload.force),
        });
      case 'ENQUEUE_VARIATION_SYNC':
        return this.variationJobs.enqueueSyncSingleVariation({
          accountId: String(payload.accountId),
          variationSku: String(payload.variationSku),
          force: Boolean(payload.force),
        });
      case 'ENQUEUE_IMAGE_SYNC':
        return this.imageJobs.enqueueSyncSingleImage({
          accountId: String(payload.accountId),
          imageMappingId: String(payload.imageMappingId),
          force: Boolean(payload.force),
        });
      case 'ENQUEUE_PRICE_SYNC':
        return this.priceJobs.enqueueSyncProductPrice({
          accountId: String(payload.accountId),
          sku: String(payload.sku),
          force: Boolean(payload.force),
        });
      case 'ENQUEUE_STOCK_SYNC':
        return this.stockJobs.enqueueSyncProductStock({
          accountId: String(payload.accountId),
          sku: String(payload.sku),
          force: Boolean(payload.force),
        });
      case 'RETRY_JOB_ATTEMPT':
        return this.jobRetry.retryJobAttempt(String(payload.jobAttemptId));
      default:
        throw new ReconciliationActionNotSupportedError();
    }
  }
}
