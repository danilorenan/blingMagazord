import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { AppConfigService } from '../config/app-config.service';
import { AdminScopes, AdminSensitiveOperation } from '../security/admin-auth/admin-auth.decorators';
import { ReconciliationDisabledError } from '../reconciliation/reconciliation.errors';
import {
  ReconciliationConfirmationSchema,
  ReconciliationQuerySchema,
} from '../reconciliation/reconciliation.schemas';
import { ReconciliationActionType } from '../reconciliation/reconciliation.types';
import { CatalogReconciliationService } from '../reconciliation/services/catalog-reconciliation.service';
import { FiscalEventReconciliationService } from '../reconciliation/services/fiscal-event-reconciliation.service';
import { InvoiceReconciliationService } from '../reconciliation/services/invoice-reconciliation.service';
import { JobReconciliationService } from '../reconciliation/services/job-reconciliation.service';
import { OrderReconciliationService } from '../reconciliation/services/order-reconciliation.service';
import { PollingReconciliationService } from '../reconciliation/services/polling-reconciliation.service';
import { ReconciliationActionService } from '../reconciliation/services/reconciliation-action.service';
import { ReconciliationReportService } from '../reconciliation/services/reconciliation-report.service';

@Controller('admin/reconciliation')
@AdminScopes('admin:read')
export class ReconciliationAdminController {
  constructor(
    private readonly config: AppConfigService,
    private readonly reports: ReconciliationReportService,
    private readonly catalog: CatalogReconciliationService,
    private readonly orders: OrderReconciliationService,
    private readonly invoices: InvoiceReconciliationService,
    private readonly fiscalEvents: FiscalEventReconciliationService,
    private readonly jobs: JobReconciliationService,
    private readonly polling: PollingReconciliationService,
    private readonly actions: ReconciliationActionService,
  ) {}

  @Get('status')
  getStatus(): unknown {
    this.assertEnabled();
    return {
      enabled: this.config.reconciliationEnabled,
      adminEndpointsEnabled: this.config.reconciliationAdminEndpointsEnabled,
      maxFindings: this.config.reconciliationMaxFindings,
      maxFindingsPerEntity: this.config.reconciliationMaxFindingsPerEntity,
      allowRepairActions: this.config.reconciliationAllowRepairActions,
      requireConfirmationForRepair: this.config.reconciliationRequireConfirmationForRepair,
      confirmationPhraseConfigured: this.config.reconciliationRepairConfirmationPhrase.length > 0,
      staleOrderMinutes: this.config.reconciliationStaleOrderMinutes,
      staleInvoiceMinutes: this.config.reconciliationStaleInvoiceMinutes,
      staleCatalogMinutes: this.config.reconciliationStaleCatalogMinutes,
      includeLowSeverity: this.config.reconciliationIncludeLowSeverity,
      safety: {
        readOnlyByDefault: true,
        repairActionsOnlyEnqueueJobs: true,
        externalCallsFromReconciliation: false,
      },
    };
  }

  @Get('report')
  getGlobalReport(@Query() query: Record<string, unknown>): Promise<unknown> {
    this.assertEnabled();
    return this.reports.getGlobalReport(ReconciliationQuerySchema.parse(query));
  }

  @Get('accounts/:accountId/report')
  getAccountReport(
    @Param('accountId') accountId: string,
    @Query() query: Record<string, unknown>,
  ): Promise<unknown> {
    this.assertEnabled();
    return this.reports.getAccountReport(accountId, ReconciliationQuerySchema.parse(query));
  }

  @Get('findings')
  getFindings(@Query() query: Record<string, unknown>): Promise<unknown> {
    this.assertEnabled();
    return this.reports.getFindings(ReconciliationQuerySchema.parse(query));
  }

  @Get('findings/:findingId')
  getFinding(@Param('findingId') findingId: string): Promise<unknown> {
    this.assertEnabled();
    return this.reports.getFindingById(findingId);
  }

  @Post('findings/:findingId/actions/:actionType/preview')
  previewAction(
    @Param('findingId') findingId: string,
    @Param('actionType') actionType: ReconciliationActionType,
  ): Promise<unknown> {
    this.assertEnabled();
    return this.actions.previewAction(findingId, actionType);
  }

  @Post('findings/:findingId/actions/:actionType/execute')
  @AdminScopes('admin:write')
  @AdminSensitiveOperation()
  executeAction(
    @Param('findingId') findingId: string,
    @Param('actionType') actionType: ReconciliationActionType,
    @Body() body: unknown,
  ): Promise<unknown> {
    this.assertEnabled();
    return this.actions.executeAction(
      findingId,
      actionType,
      ReconciliationConfirmationSchema.parse(body),
    );
  }

  @Get('accounts/:accountId/catalog')
  getCatalog(@Param('accountId') accountId: string): Promise<unknown> {
    this.assertEnabled();
    return this.catalog.findFindings(accountId);
  }

  @Get('accounts/:accountId/orders')
  getOrders(@Param('accountId') accountId: string): Promise<unknown> {
    this.assertEnabled();
    return this.orders.findFindings(accountId);
  }

  @Get('accounts/:accountId/invoices')
  getInvoices(@Param('accountId') accountId: string): Promise<unknown> {
    this.assertEnabled();
    return this.invoices.findFindings(accountId);
  }

  @Get('accounts/:accountId/fiscal-events')
  getFiscalEvents(@Param('accountId') accountId: string): Promise<unknown> {
    this.assertEnabled();
    return this.fiscalEvents.findFindings(accountId);
  }

  @Get('accounts/:accountId/jobs')
  getJobs(@Param('accountId') accountId: string): Promise<unknown> {
    this.assertEnabled();
    return this.jobs.findFindings(accountId);
  }

  @Get('accounts/:accountId/polling')
  getPolling(@Param('accountId') accountId: string): Promise<unknown> {
    this.assertEnabled();
    return this.polling.findFindings(accountId);
  }

  private assertEnabled(): void {
    if (!this.config.reconciliationEnabled || !this.config.reconciliationAdminEndpointsEnabled) {
      throw new ReconciliationDisabledError();
    }
  }
}
