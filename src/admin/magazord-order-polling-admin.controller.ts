import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import {
  MagazordOrderPollingInputSchema,
  PollingCursorResetInputSchema,
} from '../domain/polling/polling.types';
import { MagazordOrderPollingGuardService } from '../domain/polling/polling-guard.service';
import { PollingCursorService } from '../domain/polling/polling-cursor.service';
import { PollingRunService } from '../domain/polling/polling-run.service';
import { MagazordOrderPollingService } from '../domain/orders/magazord-order-polling.service';
import { AppConfigService } from '../config/app-config.service';
import { SyncLogService } from '../domain/sync/sync-log.service';

@Controller('admin/polling/magazord/orders/:accountId')
export class MagazordOrderPollingAdminController {
  constructor(
    private readonly config: AppConfigService,
    private readonly guard: MagazordOrderPollingGuardService,
    private readonly cursorService: PollingCursorService,
    private readonly runService: PollingRunService,
    private readonly polling: MagazordOrderPollingService,
    private readonly syncLogs: SyncLogService,
  ) {}

  @Get('status')
  async status(@Param('accountId') accountId: string) {
    const [guardStatus, cursor, runs] = await Promise.all([
      this.guard.getPollingGuardStatus(accountId),
      this.cursorService.getCursorStatus(accountId, 'MAGAZORD', 'ORDERS'),
      this.runService.listRuns({ accountId, limit: 5 }),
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
    const input = MagazordOrderPollingInputSchema.parse({ ...this.objectBody(body), dryRun: true });
    return this.polling.dryRunPollOrders(accountId, input);
  }

  @Post('run-once')
  runOnce(@Param('accountId') accountId: string, @Body() body: unknown) {
    const input = MagazordOrderPollingInputSchema.parse({
      ...this.objectBody(body),
      mode: 'MANUAL',
      dryRun: false,
    });
    return this.polling.pollOrdersOnce(accountId, input);
  }

  @Get('runs')
  listRuns(
    @Param('accountId') accountId: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.runService.listRuns({
      accountId,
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
    const cursor = await this.cursorService.resetCursor(accountId, 'MAGAZORD', 'ORDERS', input);
    await this.syncLogs.logInfo({
      accountId,
      entity: 'POLLING_CURSOR',
      entityId: cursor.id,
      action: 'magazord_order_polling_cursor_reset',
      direction: 'INTERNAL',
      message: 'Magazord order polling cursor reset manually',
      requestPayload: { reason: input.reason },
    });
    return cursor;
  }

  private safeConfig() {
    return {
      pollingEnabled: this.config.magazordOrderPollingEnabled,
      scheduleEnabled: this.config.magazordOrderPollingScheduleEnabled,
      cron: this.config.magazordOrderPollingCron,
      lookbackMinutes: this.config.magazordOrderPollingLookbackMinutes,
      maxPages: this.config.magazordOrderPollingMaxPages,
      pageSize: this.config.magazordOrderPollingPageSize,
      maxOrdersPerRun: this.config.magazordOrderPollingMaxOrdersPerRun,
      enqueueSyncToBling: this.config.magazordOrderPollingEnqueueSyncToBling,
      requireAccountAllowlist: this.config.magazordOrderPollingRequireAccountAllowlist,
      allowedAccountSlugs: this.config.magazordOrderPollingAllowedAccountSlugs,
    };
  }

  private objectBody(body: unknown): Record<string, unknown> {
    return body && typeof body === 'object' && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {};
  }
}
