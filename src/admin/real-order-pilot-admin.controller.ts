import { BadRequestException, Body, Controller, Get, Param, Post } from '@nestjs/common';
import { z } from 'zod';
import { AppConfigService } from '../config/app-config.service';
import { OrderBlingSyncService } from '../domain/orders/order-bling-sync.service';
import { OrderDepositSplitService } from '../domain/orders/order-deposit-split.service';
import { RealOrderPilotDisabledError } from '../real-order-pilot/real-order-pilot.errors';
import {
  RealOrderPilotAccountParamSchema,
  RealOrderPilotContactDryRunSchema,
  RealOrderPilotContactExecuteSchema,
  RealOrderPilotDryRunSchema,
  RealOrderPilotExecuteSchema,
  RealOrderPilotExecutionPreviewSchema,
  RealOrderPilotManualVerifySchema,
  RealOrderPilotOrderParamSchema,
  RealOrderPilotPrepareLocalSchema,
  RealOrderPilotPreviewSchema,
} from '../real-order-pilot/real-order-pilot.schemas';
import { RealOrderPilotDryRunService } from '../real-order-pilot/services/real-order-pilot-dry-run.service';
import { RealOrderPilotBlingVerificationService } from '../real-order-pilot/services/real-order-pilot-bling-verification.service';
import { RealOrderPilotContactFlowService } from '../real-order-pilot/services/real-order-pilot-contact-flow.service';
import { RealOrderPilotExecutionService } from '../real-order-pilot/services/real-order-pilot-execution.service';
import { RealOrderPilotPreparationService } from '../real-order-pilot/services/real-order-pilot-preparation.service';
import { RealOrderPilotRawDataDebugService } from '../real-order-pilot/services/real-order-pilot-raw-data-debug.service';
import { RealOrderPilotReadinessService } from '../real-order-pilot/services/real-order-pilot-readiness.service';
import { RealOrderPilotReportService } from '../real-order-pilot/services/real-order-pilot-report.service';
import { RealOrderPilotRoutingDebugService } from '../real-order-pilot/services/real-order-pilot-routing-debug.service';
import { RealOrderPilotSelectionService } from '../real-order-pilot/services/real-order-pilot-selection.service';
import { RealOrderPilotStatusService } from '../real-order-pilot/services/real-order-pilot-status.service';
import { AdminScopes, AdminSensitiveOperation } from '../security/admin-auth/admin-auth.decorators';

@Controller('admin/real-order-pilot')
@AdminScopes('admin:read')
export class RealOrderPilotAdminController {
  constructor(
    private readonly config: AppConfigService,
    private readonly status: RealOrderPilotStatusService,
    private readonly selection: RealOrderPilotSelectionService,
    private readonly preparation: RealOrderPilotPreparationService,
    private readonly readiness: RealOrderPilotReadinessService,
    private readonly dryRun: RealOrderPilotDryRunService,
    private readonly execution: RealOrderPilotExecutionService,
    private readonly report: RealOrderPilotReportService,
    private readonly blingVerification: RealOrderPilotBlingVerificationService,
    private readonly orderBlingSync: OrderBlingSyncService,
    private readonly orderDepositSplit: OrderDepositSplitService,
    private readonly rawDataDebug: RealOrderPilotRawDataDebugService,
    private readonly contactFlow: RealOrderPilotContactFlowService,
    private readonly routingDebug: RealOrderPilotRoutingDebugService,
  ) {}

  @Get('status')
  getStatus(): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    return this.status.getStatus();
  }

  @Post(':accountId/magazord-orders/preview')
  @AdminScopes('admin:write')
  preview(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { accountId } = parseInput(RealOrderPilotAccountParamSchema, params);
    const { magazordOrderId } = parseInput(RealOrderPilotPreviewSchema, body);
    return this.selection.previewOrder(accountId, magazordOrderId);
  }

  @Post(':accountId/magazord-orders/prepare-local')
  @AdminScopes('admin:write')
  prepareLocal(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { accountId } = parseInput(RealOrderPilotAccountParamSchema, params);
    return this.preparation.prepareLocal(
      accountId,
      parseInput(RealOrderPilotPrepareLocalSchema, body),
    );
  }

  @Get(':accountId/magazord-orders/:magazordOrderId/readiness')
  getReadiness(@Param() params: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { accountId, magazordOrderId } = parseInput(RealOrderPilotOrderParamSchema, params);
    return this.readiness.getReadiness(accountId, magazordOrderId);
  }

  @Post(':accountId/magazord-orders/:magazordOrderId/dry-run-bling')
  @AdminScopes('admin:write')
  dryRunBling(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { accountId, magazordOrderId } = parseInput(RealOrderPilotOrderParamSchema, params);
    return this.dryRun.dryRunBling(
      accountId,
      magazordOrderId,
      parseInput(RealOrderPilotDryRunSchema, body),
    );
  }

  @Post(':accountId/magazord-orders/:magazordOrderId/real-execution-preview')
  @AdminScopes('admin:write')
  executionPreview(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { accountId, magazordOrderId } = parseInput(RealOrderPilotOrderParamSchema, params);
    return this.execution.preview(
      accountId,
      magazordOrderId,
      parseInput(RealOrderPilotExecutionPreviewSchema, body),
    );
  }

  @Post(':accountId/magazord-orders/:magazordOrderId/execute-real-bling')
  @AdminScopes('admin:write')
  @AdminSensitiveOperation()
  executeReal(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { accountId, magazordOrderId } = parseInput(RealOrderPilotOrderParamSchema, params);
    return this.execution.execute(
      accountId,
      magazordOrderId,
      parseInput(RealOrderPilotExecuteSchema, body),
    );
  }

  @Get(':accountId/magazord-orders/:magazordOrderId/post-execution-report')
  postExecutionReport(@Param() params: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { accountId, magazordOrderId } = parseInput(RealOrderPilotOrderParamSchema, params);
    return this.report.getPostExecutionReport(accountId, magazordOrderId);
  }

  @Get(':accountId/magazord-orders/:magazordOrderId/final-report')
  finalReport(@Param() params: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { accountId, magazordOrderId } = parseInput(RealOrderPilotOrderParamSchema, params);
    return this.report.getFinalReport(accountId, magazordOrderId);
  }

  @Get(':accountId/magazord-orders/:magazordOrderId/bling-verification')
  blingVerificationReport(@Param() params: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { accountId, magazordOrderId } = parseInput(RealOrderPilotOrderParamSchema, params);
    return this.blingVerification.verify(accountId, magazordOrderId);
  }

  @Get(':accountId/magazord-orders/:magazordOrderId/bling-payload-debug')
  blingPayloadDebug(@Param() params: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { accountId, magazordOrderId } = parseInput(RealOrderPilotOrderParamSchema, params);
    return this.orderBlingSync.debugBlingPayloadForRealExecution(accountId, magazordOrderId);
  }

  @Get(':accountId/magazord-orders/:magazordOrderId/bling-contact-preview')
  blingContactPreview(@Param() params: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { accountId, magazordOrderId } = parseInput(RealOrderPilotOrderParamSchema, params);
    return this.contactFlow.preview(accountId, magazordOrderId);
  }

  @Post(':accountId/magazord-orders/:magazordOrderId/dry-run-bling-contact')
  @AdminScopes('admin:write')
  dryRunBlingContact(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { accountId, magazordOrderId } = parseInput(RealOrderPilotOrderParamSchema, params);
    parseInput(RealOrderPilotContactDryRunSchema, body);
    return this.contactFlow.dryRun(accountId, magazordOrderId);
  }

  @Post(':accountId/magazord-orders/:magazordOrderId/upsert-one-real-contact')
  @AdminScopes('admin:write')
  @AdminSensitiveOperation()
  upsertOneRealContact(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { accountId, magazordOrderId } = parseInput(RealOrderPilotOrderParamSchema, params);
    return this.contactFlow.execute(
      accountId,
      magazordOrderId,
      parseInput(RealOrderPilotContactExecuteSchema, body),
    );
  }

  @Get(':accountId/magazord-orders/:magazordOrderId/bling-contact-verification')
  blingContactVerification(@Param() params: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { accountId, magazordOrderId } = parseInput(RealOrderPilotOrderParamSchema, params);
    return this.contactFlow.verifyByDocument(accountId, magazordOrderId);
  }

  @Get(':accountId/magazord-orders/:magazordOrderId/raw-data-debug')
  rawDataDebugReport(@Param() params: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { accountId, magazordOrderId } = parseInput(RealOrderPilotOrderParamSchema, params);
    return this.rawDataDebug.debug(accountId, magazordOrderId);
  }

  @Get(':accountId/magazord-orders/:magazordOrderId/routing-debug')
  routingDebugReport(@Param() params: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { accountId, magazordOrderId } = parseInput(RealOrderPilotOrderParamSchema, params);
    return this.routingDebug.debug(accountId, magazordOrderId);
  }

  @Get(':accountId/magazord-orders/:magazordOrderId/split-preview')
  splitPreview(@Param() params: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { accountId, magazordOrderId } = parseInput(RealOrderPilotOrderParamSchema, params);
    return this.orderDepositSplit.preview(accountId, magazordOrderId);
  }

  @Post(':accountId/magazord-orders/:magazordOrderId/manual-verify-bling')
  @AdminScopes('admin:write')
  @AdminSensitiveOperation()
  manualVerify(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { accountId, magazordOrderId } = parseInput(RealOrderPilotOrderParamSchema, params);
    return this.execution.manualVerify(
      accountId,
      magazordOrderId,
      parseInput(RealOrderPilotManualVerifySchema, body),
    );
  }

  private assertAdminEndpointsEnabled(): void {
    if (!this.config.realOrderPilotAdminEndpointsEnabled) throw new RealOrderPilotDisabledError();
  }
}

function parseInput<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new BadRequestException({
      code: 'REAL_ORDER_PILOT_VALIDATION_ERROR',
      message: 'Invalid real order pilot request',
      issues: parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }
  return parsed.data;
}
