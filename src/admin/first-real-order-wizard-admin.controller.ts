import { BadRequestException, Body, Controller, Get, Param, Post } from '@nestjs/common';
import { z } from 'zod';
import { AppConfigService } from '../config/app-config.service';
import { FirstRealOrderWizardDisabledError } from '../first-real-order-wizard/first-real-order-wizard.errors';
import {
  CreateFirstRealOrderWizardSessionSchema,
  WizardCreateDryRunPilotSchema,
  WizardExecuteOneRealOrderSchema,
  WizardManualVerifySchema,
  WizardPrepareLocalSchema,
  WizardPreviewOrderSchema,
  WizardPromoteSchema,
  WizardReasonSchema,
  WizardRunDryRunSchema,
} from '../first-real-order-wizard/first-real-order-wizard.schemas';
import { FirstRealOrderChecklistService } from '../first-real-order-wizard/services/first-real-order-checklist.service';
import { FirstRealOrderDryRunFlowService } from '../first-real-order-wizard/services/first-real-order-dry-run-flow.service';
import { FirstRealOrderExecutionFlowService } from '../first-real-order-wizard/services/first-real-order-execution-flow.service';
import { FirstRealOrderPromotionFlowService } from '../first-real-order-wizard/services/first-real-order-promotion-flow.service';
import { FirstRealOrderReportService } from '../first-real-order-wizard/services/first-real-order-report.service';
import { FirstRealOrderSessionService } from '../first-real-order-wizard/services/first-real-order-session.service';
import { FirstRealOrderSkuMappingService } from '../first-real-order-wizard/services/first-real-order-sku-mapping.service';
import { FirstRealOrderWizardStatusService } from '../first-real-order-wizard/services/first-real-order-wizard-status.service';
import { AdminScopes, AdminSensitiveOperation } from '../security/admin-auth/admin-auth.decorators';

const SessionParamSchema = z.object({ sessionId: z.uuid() });

@Controller('admin/first-real-order-wizard')
@AdminScopes('admin:read')
export class FirstRealOrderWizardAdminController {
  constructor(
    private readonly config: AppConfigService,
    private readonly status: FirstRealOrderWizardStatusService,
    private readonly sessions: FirstRealOrderSessionService,
    private readonly checklist: FirstRealOrderChecklistService,
    private readonly skuMappings: FirstRealOrderSkuMappingService,
    private readonly dryRunFlow: FirstRealOrderDryRunFlowService,
    private readonly promotionFlow: FirstRealOrderPromotionFlowService,
    private readonly executionFlow: FirstRealOrderExecutionFlowService,
    private readonly report: FirstRealOrderReportService,
  ) {}

  @Get('status')
  getStatus(): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    return this.status.getStatus();
  }

  @Post('sessions')
  @AdminScopes('admin:write')
  createSession(@Body() body: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    return this.sessions.createSession(parseInput(CreateFirstRealOrderWizardSessionSchema, body));
  }

  @Get('sessions/:sessionId')
  getSession(@Param() params: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { sessionId } = parseInput(SessionParamSchema, params);
    return this.sessions.getSession(sessionId);
  }

  @Get('sessions/:sessionId/checklist')
  getChecklist(@Param() params: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { sessionId } = parseInput(SessionParamSchema, params);
    return this.checklist.getChecklist(sessionId);
  }

  @Post('sessions/:sessionId/preview-order')
  @AdminScopes('admin:write')
  previewOrder(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { sessionId } = parseInput(SessionParamSchema, params);
    return this.sessions.previewOrder(sessionId, parseInput(WizardPreviewOrderSchema, body));
  }

  @Get('sessions/:sessionId/sku-mapping-checklist')
  getSkuMappingChecklist(@Param() params: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { sessionId } = parseInput(SessionParamSchema, params);
    return this.skuMappings.getChecklist(sessionId);
  }

  @Post('sessions/:sessionId/prepare-local')
  @AdminScopes('admin:write')
  prepareLocal(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { sessionId } = parseInput(SessionParamSchema, params);
    return this.dryRunFlow.prepareLocal(sessionId, parseInput(WizardPrepareLocalSchema, body));
  }

  @Post('sessions/:sessionId/create-dry-run-pilot')
  @AdminScopes('admin:write')
  createDryRunPilot(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { sessionId } = parseInput(SessionParamSchema, params);
    return this.dryRunFlow.createDryRunPilot(
      sessionId,
      parseInput(WizardCreateDryRunPilotSchema, body),
    );
  }

  @Post('sessions/:sessionId/run-dry-run')
  @AdminScopes('admin:write')
  runDryRun(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { sessionId } = parseInput(SessionParamSchema, params);
    return this.dryRunFlow.runDryRun(sessionId, parseInput(WizardRunDryRunSchema, body));
  }

  @Get('sessions/:sessionId/ready-for-real')
  readyForReal(@Param() params: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { sessionId } = parseInput(SessionParamSchema, params);
    return this.promotionFlow.readyForReal(sessionId);
  }

  @Post('sessions/:sessionId/promotion-preview')
  @AdminScopes('admin:write')
  promotionPreview(@Param() params: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { sessionId } = parseInput(SessionParamSchema, params);
    return this.promotionFlow.promotionPreview(sessionId);
  }

  @Get('sessions/:sessionId/promotion-checklist')
  promotionChecklist(@Param() params: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { sessionId } = parseInput(SessionParamSchema, params);
    return this.promotionFlow.promotionChecklist(sessionId);
  }

  @Post('sessions/:sessionId/promote-real-controlled')
  @AdminScopes('admin:write')
  @AdminSensitiveOperation()
  promote(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { sessionId } = parseInput(SessionParamSchema, params);
    return this.promotionFlow.promote(sessionId, parseInput(WizardPromoteSchema, body));
  }

  @Post('sessions/:sessionId/execution-preview')
  @AdminScopes('admin:write')
  executionPreview(@Param() params: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { sessionId } = parseInput(SessionParamSchema, params);
    return this.executionFlow.executionPreview(sessionId);
  }

  @Post('sessions/:sessionId/execute-one-real-order')
  @AdminScopes('admin:write')
  @AdminSensitiveOperation()
  executeOneRealOrder(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { sessionId } = parseInput(SessionParamSchema, params);
    return this.executionFlow.executeOneRealOrder(
      sessionId,
      parseInput(WizardExecuteOneRealOrderSchema, body),
    );
  }

  @Post('sessions/:sessionId/manual-verify')
  @AdminScopes('admin:write')
  @AdminSensitiveOperation()
  manualVerify(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { sessionId } = parseInput(SessionParamSchema, params);
    return this.executionFlow.manualVerify(sessionId, parseInput(WizardManualVerifySchema, body));
  }

  @Post('sessions/:sessionId/freeze')
  @AdminScopes('admin:write')
  @AdminSensitiveOperation()
  freeze(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { sessionId } = parseInput(SessionParamSchema, params);
    return this.executionFlow.freeze(sessionId, parseInput(WizardReasonSchema, body));
  }

  @Post('sessions/:sessionId/abort')
  @AdminScopes('admin:write')
  @AdminSensitiveOperation()
  abort(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { sessionId } = parseInput(SessionParamSchema, params);
    return this.executionFlow.abort(sessionId, parseInput(WizardReasonSchema, body));
  }

  @Get('sessions/:sessionId/final-report')
  finalReport(@Param() params: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { sessionId } = parseInput(SessionParamSchema, params);
    return this.report.getFinalReport(sessionId);
  }

  private assertAdminEndpointsEnabled(): void {
    if (!this.config.firstRealOrderWizardAdminEndpointsEnabled) {
      throw new FirstRealOrderWizardDisabledError();
    }
  }
}

function parseInput<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new BadRequestException({
      code: 'FIRST_REAL_ORDER_WIZARD_VALIDATION_ERROR',
      message: 'Invalid first real order wizard request',
      issues: parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }
  return parsed.data;
}
