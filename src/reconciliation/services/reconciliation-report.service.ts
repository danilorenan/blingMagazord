import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import {
  ReconciliationFilters,
  ReconciliationFinding,
  ReconciliationReport,
  ReconciliationSummary,
} from '../reconciliation.types';
import { CatalogReconciliationService } from './catalog-reconciliation.service';
import { FiscalEventReconciliationService } from './fiscal-event-reconciliation.service';
import { InvoiceReconciliationService } from './invoice-reconciliation.service';
import { JobReconciliationService } from './job-reconciliation.service';
import { OrderReconciliationService } from './order-reconciliation.service';
import { PollingReconciliationService } from './polling-reconciliation.service';

@Injectable()
export class ReconciliationReportService {
  constructor(
    private readonly config: AppConfigService,
    private readonly catalog: CatalogReconciliationService,
    private readonly orders: OrderReconciliationService,
    private readonly invoices: InvoiceReconciliationService,
    private readonly fiscalEvents: FiscalEventReconciliationService,
    private readonly jobs: JobReconciliationService,
    private readonly polling: PollingReconciliationService,
  ) {}

  async getGlobalReport(input: ReconciliationFilters = {}): Promise<ReconciliationReport> {
    const findings = await this.getFindings(input);
    return this.buildReport('GLOBAL', findings, input);
  }

  async getAccountReport(
    accountId: string,
    input: ReconciliationFilters = {},
  ): Promise<ReconciliationReport> {
    const findings = await this.getFindings({ ...input, accountId });
    return this.buildReport('ACCOUNT', findings, { ...input, accountId });
  }

  async getFindings(filters: ReconciliationFilters = {}): Promise<ReconciliationFinding[]> {
    const all = (
      await Promise.all([
        this.catalog.findFindings(filters.accountId),
        this.orders.findFindings(filters.accountId),
        this.invoices.findFindings(filters.accountId),
        this.fiscalEvents.findFindings(filters.accountId),
        this.jobs.findFindings(filters.accountId),
        this.polling.findFindings(filters.accountId),
      ])
    ).flat();

    return this.applyFilters(all, filters);
  }

  async getFindingById(findingId: string): Promise<ReconciliationFinding | null> {
    const findings = await this.getFindings({ limit: this.config.reconciliationMaxFindings });
    return findings.find((finding) => finding.id === findingId) ?? null;
  }

  summarizeFindings(findings: ReconciliationFinding[]): ReconciliationSummary {
    return {
      totalFindings: findings.length,
      critical: findings.filter((finding) => finding.severity === 'CRITICAL').length,
      errors: findings.filter((finding) => finding.severity === 'ERROR').length,
      warnings: findings.filter((finding) => finding.severity === 'WARNING').length,
      info: findings.filter((finding) => finding.severity === 'INFO').length,
      repairable: findings.filter((finding) =>
        finding.suggestedActions.some((action) => this.isRepairAction(action.actionType)),
      ).length,
      manualOnly: findings.filter((finding) =>
        finding.suggestedActions.every((action) => !this.isRepairAction(action.actionType)),
      ).length,
    };
  }

  private buildReport(
    scope: 'GLOBAL' | 'ACCOUNT',
    findings: ReconciliationFinding[],
    filters: ReconciliationFilters,
  ): ReconciliationReport {
    return {
      generatedAt: new Date().toISOString(),
      scope,
      accountId: filters.accountId,
      summary: this.summarizeFindings(findings),
      findings,
      nextRecommendedActions: this.buildNextRecommendedActions(findings),
      safetyWarnings: [
        'Reconciliation is read-only unless an execute action is explicitly confirmed.',
        'Repair actions enqueue existing jobs and never call external APIs directly.',
      ],
    };
  }

  private applyFilters(
    findings: ReconciliationFinding[],
    filters: ReconciliationFilters,
  ): ReconciliationFinding[] {
    const includeLowSeverity =
      filters.includeLowSeverity ?? this.config.reconciliationIncludeLowSeverity;
    const offset = filters.offset ?? 0;
    const limit = Math.min(
      filters.limit ?? this.config.reconciliationMaxFindings,
      this.config.reconciliationMaxFindings,
    );

    return findings
      .filter((finding) => !filters.accountId || finding.accountId === filters.accountId)
      .filter((finding) => !filters.entityType || finding.entityType === filters.entityType)
      .filter((finding) => !filters.severity || finding.severity === filters.severity)
      .filter((finding) => !filters.code || finding.code === filters.code)
      .filter((finding) => includeLowSeverity || finding.severity !== 'INFO')
      .filter(
        (finding) =>
          !filters.repairableOnly ||
          finding.suggestedActions.some((action) => this.isRepairAction(action.actionType)),
      )
      .slice(offset, offset + limit);
  }

  private buildNextRecommendedActions(findings: ReconciliationFinding[]): string[] {
    return [...new Set(findings.map((finding) => finding.nextRecommendedAction))].slice(0, 10);
  }

  private isRepairAction(actionType: string): boolean {
    return actionType.startsWith('ENQUEUE_') || actionType === 'RETRY_JOB_ATTEMPT';
  }
}
