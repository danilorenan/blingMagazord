import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import {
  BlingInvoicePollingInputSchema,
  PollingCursorResetInputSchema,
} from '../domain/polling/polling.types';
import { BlingInvoicePollingGuardService } from '../domain/polling/bling-invoice-polling-guard.service';
import { PollingCursorService } from '../domain/polling/polling-cursor.service';
import { PollingRunService } from '../domain/polling/polling-run.service';
import { BlingInvoicePollingService } from '../domain/invoices/bling-invoice-polling.service';
import { AppConfigService } from '../config/app-config.service';
import { SyncLogService } from '../domain/sync/sync-log.service';

@Controller('admin/polling/bling/invoices/:accountId')
export class BlingInvoicePollingAdminController {
  constructor(
    private readonly config: AppConfigService,
    private readonly guard: BlingInvoicePollingGuardService,
    private readonly cursorService: PollingCursorService,
    private readonly runService: PollingRunService,
    private readonly polling: BlingInvoicePollingService,
    private readonly syncLogs: SyncLogService,
  ) {}

  @Get('status')
  async status(@Param('accountId') accountId: string) {
    const [guardStatus, cursor, runs] = await Promise.all([
      this.guard.getPollingGuardStatus(accountId),
      this.cursorService.getCursorStatus(accountId, 'BLING', 'INVOICES'),
      this.runService.listRuns({ accountId, source: 'BLING', resource: 'INVOICES', limit: 5 }),
    ]);
    return {
      guard: guardStatus,
      cursor,
      recentRuns: runs,
      config: this.safeConfig(),
    };
  }

  @Post('dry-run')
  dryRun(@Param('accountId') accountId: string, @Body() body: unknown) {
    const input = BlingInvoicePollingInputSchema.parse({ ...this.objectBody(body), dryRun: true });
    return this.polling.dryRunPollInvoices(accountId, input);
  }

  @Post('run-once')
  runOnce(@Param('accountId') accountId: string, @Body() body: unknown) {
    const input = BlingInvoicePollingInputSchema.parse({
      ...this.objectBody(body),
      mode: 'MANUAL',
      dryRun: false,
    });
    return this.polling.pollInvoicesOnce(accountId, input);
  }

  @Get('runs')
  listRuns(
    @Param('accountId') accountId: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.runService.listRuns({
      accountId,
      source: 'BLING',
      resource: 'INVOICES',
      limit: limit ? Number(limit) : undefined,
      offset: offset ? Number(offset) : undefined,
    });
  }

  @Get('runs/:runId')
  getRun(@Param('accountId') accountId: string, @Param('runId') runId: string) {
    return this.runService.getRun(accountId, runId);
  }

  @Post('cursor/reset')
  async resetCursor(@Param('accountId') accountId: string, @Body() body: unknown) {
    const input = PollingCursorResetInputSchema.parse(body);
    const cursor = await this.cursorService.resetCursor(accountId, 'BLING', 'INVOICES', input);
    await this.syncLogs.logInfo({
      accountId,
      entity: 'POLLING_CURSOR',
      entityId: cursor.id,
      action: 'bling_invoice_polling_cursor_reset',
      direction: 'INTERNAL',
      message: 'Bling invoice polling cursor reset manually',
      requestPayload: { reason: input.reason },
    });
    return cursor;
  }

  private safeConfig() {
    return {
      pollingEnabled: this.config.blingInvoicePollingEnabled,
      scheduleEnabled: this.config.blingInvoicePollingScheduleEnabled,
      cron: this.config.blingInvoicePollingCron,
      lookbackMinutes: this.config.blingInvoicePollingLookbackMinutes,
      maxPages: this.config.blingInvoicePollingMaxPages,
      pageSize: this.config.blingInvoicePollingPageSize,
      maxInvoicesPerRun: this.config.blingInvoicePollingMaxInvoicesPerRun,
      enqueueSyncToMagazord: this.config.blingInvoicePollingEnqueueSyncToMagazord,
      enqueueFiscalEvents: this.config.blingInvoicePollingEnqueueFiscalEvents,
      requireAccountAllowlist: this.config.blingInvoicePollingRequireAccountAllowlist,
      allowedAccountSlugs: this.config.blingInvoicePollingAllowedAccountSlugs,
      rejectLargeXml: this.config.blingInvoicePollingRejectLargeXml,
      maxXmlBytes: this.config.blingInvoicePollingMaxXmlBytes,
    };
  }

  private objectBody(body: unknown): Record<string, unknown> {
    return body && typeof body === 'object' && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {};
  }
}
