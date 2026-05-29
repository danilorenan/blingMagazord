import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { AppConfigService } from '../../config/app-config.service';
import { ReconciliationFinding } from '../reconciliation.types';
import { ReconciliationSafetyService } from './reconciliation-safety.service';

const INVALID_FISCAL_STATUSES = [
  'cancelada',
  'cancelado',
  'rejeitada',
  'rejeitado',
  'denegada',
  'denied',
];

@Injectable()
export class InvoiceReconciliationService {
  constructor(
    private readonly db: DatabaseService,
    private readonly config: AppConfigService,
    private readonly safety: ReconciliationSafetyService,
  ) {}

  async findFindings(accountId?: string): Promise<ReconciliationFinding[]> {
    const [invoices, deadJobs] = await Promise.all([
      this.db.invoiceMapping.findMany({
        where: {
          accountId,
          OR: [{ magazordInvoiceId: null }, { xml: null }, { lastError: { not: null } }],
        },
        include: { cancellationEvents: true },
        take: this.config.reconciliationMaxFindingsPerEntity,
      }),
      this.db.jobAttempt.findMany({
        where: { accountId, entity: 'INVOICE', status: 'DEAD' },
        orderBy: { updatedAt: 'desc' },
        take: this.config.reconciliationMaxFindingsPerEntity,
      }),
    ]);

    const findings: ReconciliationFinding[] = [];

    for (const invoice of invoices) {
      const validAccessKey = Boolean(invoice.accessKey && /^\d{44}$/.test(invoice.accessKey));
      const fiscalStatus = (invoice.fiscalStatus ?? invoice.status).toLowerCase();
      const isFiscalEventStatus = INVALID_FISCAL_STATUSES.some((status) =>
        fiscalStatus.includes(status),
      );

      if (
        !invoice.magazordInvoiceId &&
        invoice.status === 'AUTHORIZED' &&
        invoice.xml &&
        validAccessKey
      ) {
        findings.push(
          this.safety.buildFinding({
            accountId: invoice.accountId,
            entityType: 'INVOICE',
            entityId: invoice.blingInvoiceId ?? invoice.accessKey ?? invoice.id,
            code: 'INVOICE_READY_NOT_SYNCED_TO_MAGAZORD',
            severity: 'ERROR',
            title: 'Invoice is ready but not synced to Magazord',
            message:
              'Invoice has authorized status, XML and access key, but no Magazord invoice id.',
            suggestedActions: [
              this.safety.suggestedAction({
                actionType: 'ENQUEUE_INVOICE_SYNC_TO_MAGAZORD',
                label: 'Enqueue invoice sync to Magazord',
                reason: 'Prepared invoice can be sent through the existing invoice queue.',
                jobPayloadPreview: {
                  accountId: invoice.accountId,
                  blingInvoiceId: invoice.blingInvoiceId,
                  force: false,
                },
              }),
            ],
            safeMetadata: {
              invoiceNumber: invoice.invoiceNumber,
              series: invoice.invoiceSeries,
              hasXml: true,
            },
          }),
        );
      }

      if (!invoice.xml) {
        findings.push(
          this.safety.buildFinding({
            accountId: invoice.accountId,
            entityType: 'INVOICE',
            entityId: invoice.blingInvoiceId ?? invoice.accessKey ?? invoice.id,
            code: 'INVOICE_XML_MISSING',
            severity: 'WARNING',
            title: 'Invoice XML is missing',
            message: 'Invoice cannot be sent to Magazord while XML is required and missing.',
            suggestedActions: [
              this.safety.suggestedAction({
                actionType: 'NO_SAFE_AUTOMATIC_ACTION',
                label: 'Fetch or prepare invoice XML through controlled flow',
                reason: 'Reconciliation cannot call Bling or manufacture XML.',
                riskLevel: 'MEDIUM',
              }),
            ],
            safeMetadata: { accessKey: invoice.accessKey, xmlHash: invoice.xmlHash, hasXml: false },
          }),
        );
      }

      if (invoice.accessKey && !validAccessKey) {
        findings.push(
          this.safety.buildFinding({
            accountId: invoice.accountId,
            entityType: 'INVOICE',
            entityId: invoice.blingInvoiceId ?? invoice.id,
            code: 'INVOICE_ACCESS_KEY_INVALID',
            severity: 'ERROR',
            title: 'Invoice access key is invalid',
            message: 'Access key must contain 44 digits before invoice sync is safe.',
            suggestedActions: [
              this.safety.suggestedAction({
                actionType: 'NO_SAFE_AUTOMATIC_ACTION',
                label: 'Review invoice access key',
                reason: 'Invalid fiscal identifiers require manual correction at the source.',
                riskLevel: 'HIGH',
              }),
            ],
          }),
        );
      }

      if (isFiscalEventStatus && invoice.cancellationEvents.length === 0) {
        findings.push(
          this.safety.buildFinding({
            accountId: invoice.accountId,
            entityType: 'INVOICE',
            entityId: invoice.blingInvoiceId ?? invoice.accessKey ?? invoice.id,
            code:
              invoice.status === 'REJECTED'
                ? 'INVOICE_REJECTED_WITHOUT_EVENT'
                : 'INVOICE_CANCELLED_WITHOUT_EVENT',
            severity: 'WARNING',
            title: 'Fiscal status has no CancellationEvent',
            message:
              'Invoice has cancelled/rejected/denied status, but no fiscal event was prepared.',
            suggestedActions: [
              this.safety.suggestedAction({
                actionType: 'NO_SAFE_AUTOMATIC_ACTION',
                label: 'Prepare fiscal event from invoice first',
                reason:
                  'No CancellationEvent exists yet, so reconciliation cannot sync a missing event.',
                riskLevel: 'MEDIUM',
              }),
            ],
          }),
        );
      }

      if (invoice.lastError) {
        findings.push(
          this.safety.buildFinding({
            accountId: invoice.accountId,
            entityType: 'INVOICE',
            entityId: invoice.blingInvoiceId ?? invoice.accessKey ?? invoice.id,
            code: 'INVOICE_SYNC_FAILED',
            severity: 'ERROR',
            title: 'Invoice sync failed',
            message: invoice.lastError,
            suggestedActions: [
              this.safety.suggestedAction({
                actionType: 'ENQUEUE_INVOICE_SYNC_TO_MAGAZORD',
                label: 'Retry invoice sync through queue',
                reason: 'Invoice sync failed and can be retried through jobs.',
                jobPayloadPreview: {
                  accountId: invoice.accountId,
                  blingInvoiceId: invoice.blingInvoiceId,
                  force: false,
                },
              }),
            ],
          }),
        );
      }
    }

    for (const job of deadJobs) {
      findings.push(
        this.safety.buildFinding({
          accountId: job.accountId ?? undefined,
          entityType: 'JOB',
          entityId: job.id,
          code: 'INVOICE_SYNC_DEAD_JOB',
          severity: 'ERROR',
          title: 'Invoice job is dead',
          message: job.lastError ?? 'Invoice job attempt reached DEAD status.',
          suggestedActions: [
            this.safety.suggestedAction({
              actionType: 'RETRY_JOB_ATTEMPT',
              label: 'Retry failed job attempt',
              reason: 'The stored job payload can be re-enqueued safely after validation.',
              jobPayloadPreview: { jobAttemptId: job.id },
            }),
          ],
          relatedEntities: job.entityId ? [{ entityType: 'INVOICE', entityId: job.entityId }] : [],
          safeMetadata: { jobName: job.jobName, queueName: job.queueName },
        }),
      );
    }

    return findings;
  }
}
