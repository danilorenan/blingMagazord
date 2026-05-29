import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { AppConfigService } from '../../config/app-config.service';
import { ReconciliationFinding } from '../reconciliation.types';
import { ReconciliationSafetyService } from './reconciliation-safety.service';

@Injectable()
export class OrderReconciliationService {
  constructor(
    private readonly db: DatabaseService,
    private readonly config: AppConfigService,
    private readonly safety: ReconciliationSafetyService,
  ) {}

  async findFindings(accountId?: string): Promise<ReconciliationFinding[]> {
    const staleBefore = new Date(Date.now() - this.config.reconciliationStaleOrderMinutes * 60_000);
    const [orders, itemsMissingMapping, deadJobs] = await Promise.all([
      this.db.orderMapping.findMany({
        where: {
          accountId,
          OR: [
            { blingOrderId: null, syncStatus: { in: ['PENDING', 'VALIDATING', 'SKIPPED'] } },
            { lastError: { not: null } },
            { syncStatus: 'ERROR' },
            {
              blingOrderId: { not: null },
              invoices: { none: {} },
              lastSyncedAt: { lt: staleBefore },
            },
          ],
        },
        include: { invoices: true },
        take: this.config.reconciliationMaxFindingsPerEntity,
      }),
      this.db.orderItemMapping.findMany({
        where: {
          accountId,
          productMappingId: null,
          variationMappingId: null,
        },
        include: { orderMapping: true },
        take: this.config.reconciliationMaxFindingsPerEntity,
      }),
      this.db.jobAttempt.findMany({
        where: { accountId, entity: 'ORDER', status: 'DEAD' },
        orderBy: { updatedAt: 'desc' },
        take: this.config.reconciliationMaxFindingsPerEntity,
      }),
    ]);

    const findings: ReconciliationFinding[] = [];

    for (const order of orders) {
      if (!order.blingOrderId && order.syncStatus !== 'ERROR') {
        findings.push(
          this.safety.buildFinding({
            accountId: order.accountId,
            entityType: 'ORDER',
            entityId: order.magazordOrderId,
            code:
              order.status === 'CANCELLED'
                ? 'ORDER_ALREADY_CANCELLED'
                : 'ORDER_READY_NOT_SYNCED_TO_BLING',
            severity: order.status === 'CANCELLED' ? 'WARNING' : 'ERROR',
            title:
              order.status === 'CANCELLED'
                ? 'Cancelled order should not sync normally'
                : 'Order is not synced to Bling',
            message:
              order.status === 'CANCELLED'
                ? 'Order is cancelled and normal sync should stay blocked.'
                : 'Order mapping exists but has no Bling order id.',
            blockers: order.status === 'CANCELLED' ? ['Order is cancelled'] : [],
            suggestedActions:
              order.status === 'CANCELLED'
                ? [
                    this.safety.suggestedAction({
                      actionType: 'NO_SAFE_AUTOMATIC_ACTION',
                      label: 'Review cancelled order manually',
                      reason: 'Cancelled orders are intentionally blocked from normal sync.',
                      riskLevel: 'MEDIUM',
                    }),
                  ]
                : [
                    this.safety.suggestedAction({
                      actionType: 'ENQUEUE_ORDER_SYNC_TO_BLING',
                      label: 'Enqueue order sync to Bling',
                      reason: 'Order can be processed by the existing operational queue.',
                      jobPayloadPreview: {
                        accountId: order.accountId,
                        magazordOrderId: order.magazordOrderId,
                        force: false,
                      },
                    }),
                  ],
            safeMetadata: { syncStatus: order.syncStatus, status: order.status },
          }),
        );
      }

      if (order.lastError || order.syncStatus === 'ERROR') {
        findings.push(
          this.safety.buildFinding({
            accountId: order.accountId,
            entityType: 'ORDER',
            entityId: order.magazordOrderId,
            code: 'ORDER_SYNC_FAILED',
            severity: 'ERROR',
            title: 'Order sync failed',
            message: order.lastError ?? 'Order mapping is in ERROR status.',
            suggestedActions: [
              this.safety.suggestedAction({
                actionType: 'ENQUEUE_ORDER_SYNC_TO_BLING',
                label: 'Retry order sync through queue',
                reason:
                  'Order failure can be retried without direct external calls from reconciliation.',
                jobPayloadPreview: {
                  accountId: order.accountId,
                  magazordOrderId: order.magazordOrderId,
                  force: false,
                },
              }),
            ],
          }),
        );
      }

      if (
        order.blingOrderId &&
        order.invoices.length === 0 &&
        order.lastSyncedAt &&
        order.lastSyncedAt < staleBefore
      ) {
        findings.push(
          this.safety.buildFinding({
            accountId: order.accountId,
            entityType: 'ORDER',
            entityId: order.magazordOrderId,
            code: 'ORDER_SYNCED_BUT_NO_INVOICE',
            severity: 'WARNING',
            title: 'Order is synced but has no invoice',
            message:
              'Bling order id is present, but no InvoiceMapping is associated after the stale threshold.',
            suggestedActions: [
              this.safety.suggestedAction({
                actionType: 'NO_SAFE_AUTOMATIC_ACTION',
                label: 'Wait for invoice polling or inspect fiscal status',
                reason: 'Creating or issuing invoices is outside reconciliation scope.',
                riskLevel: 'MEDIUM',
              }),
            ],
            safeMetadata: {
              blingOrderId: order.blingOrderId,
              lastSyncedAt: order.lastSyncedAt.toISOString(),
            },
          }),
        );
      }
    }

    for (const item of itemsMissingMapping) {
      findings.push(
        this.safety.buildFinding({
          accountId: item.accountId ?? item.orderMapping.accountId,
          entityType: 'ORDER_ITEM',
          entityId: item.id,
          code: 'ORDER_ITEM_MAPPING_MISSING',
          severity: 'ERROR',
          title: 'Order item has no product mapping',
          message: `Order item SKU ${item.sku} has no product or variation mapping.`,
          suggestedActions: [
            this.safety.suggestedAction({
              actionType: 'MANUAL_MAPPING_REQUIRED',
              label: 'Map SKU before retrying order sync',
              reason: 'SKU mapping is required before order sync can be safe.',
              riskLevel: 'MEDIUM',
            }),
          ],
          relatedEntities: [{ entityType: 'ORDER', entityId: item.orderMapping.magazordOrderId }],
          safeMetadata: { sku: item.sku },
        }),
      );
    }

    for (const job of deadJobs) {
      findings.push(
        this.safety.buildFinding({
          accountId: job.accountId ?? undefined,
          entityType: 'JOB',
          entityId: job.id,
          code: 'ORDER_SYNC_DEAD_JOB',
          severity: 'ERROR',
          title: 'Order job is dead',
          message: job.lastError ?? 'Order job attempt reached DEAD status.',
          suggestedActions: [
            this.safety.suggestedAction({
              actionType: 'RETRY_JOB_ATTEMPT',
              label: 'Retry failed job attempt',
              reason: 'The stored job payload can be re-enqueued by the retry service.',
              jobPayloadPreview: { jobAttemptId: job.id },
            }),
          ],
          relatedEntities: job.entityId ? [{ entityType: 'ORDER', entityId: job.entityId }] : [],
          safeMetadata: { jobName: job.jobName, queueName: job.queueName },
        }),
      );
    }

    return findings;
  }
}
