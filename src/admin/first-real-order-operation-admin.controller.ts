import { BadRequestException, Body, Controller, Get, Param, Post } from '@nestjs/common';
import { z } from 'zod';
import { AppConfigService } from '../config/app-config.service';
import { FirstRealOrderOperationDisabledError } from '../first-real-order-operation/first-real-order-operation.errors';
import {
  FirstRealOrderOperationAbortSchema,
  FirstRealOrderOperationMappingPreviewSchema,
  FirstRealOrderOperationPrepareAndDryRunSchema,
  FirstRealOrderOperationReadAndAnalyzeSchema,
  FirstRealOrderOperationStartSessionSchema,
  FirstRealOrderOperationValidateMappingsSchema,
} from '../first-real-order-operation/first-real-order-operation.schemas';
import { FirstRealOrderDryRunFlowService } from '../first-real-order-operation/services/first-real-order-dry-run-flow.service';
import { FirstRealOrderMappingValidationService } from '../first-real-order-operation/services/first-real-order-mapping-validation.service';
import { FirstRealOrderOperationPlanService } from '../first-real-order-operation/services/first-real-order-operation-plan.service';
import { FirstRealOrderOperationReportService } from '../first-real-order-operation/services/first-real-order-operation-report.service';
import { FirstRealOrderOperationStatusService } from '../first-real-order-operation/services/first-real-order-operation-status.service';
import { FirstRealOrderRealReadFlowService } from '../first-real-order-operation/services/first-real-order-real-read-flow.service';
import { FirstRealOrderSessionFlowService } from '../first-real-order-operation/services/first-real-order-session-flow.service';
import { FirstRealOrderSkuResolutionFlowService } from '../first-real-order-operation/services/first-real-order-sku-resolution-flow.service';
import { AdminScopes } from '../security/admin-auth/admin-auth.decorators';

const AccountParamSchema = z.object({ accountId: z.uuid() });
const SessionParamSchema = z.object({ sessionId: z.uuid() });

@Controller('admin/first-real-order-operation')
@AdminScopes('admin:read')
export class FirstRealOrderOperationAdminController {
  constructor(
    private readonly config: AppConfigService,
    private readonly status: FirstRealOrderOperationStatusService,
    private readonly plan: FirstRealOrderOperationPlanService,
    private readonly realRead: FirstRealOrderRealReadFlowService,
    private readonly skuResolution: FirstRealOrderSkuResolutionFlowService,
    private readonly mappingValidation: FirstRealOrderMappingValidationService,
    private readonly sessionFlow: FirstRealOrderSessionFlowService,
    private readonly dryRunFlow: FirstRealOrderDryRunFlowService,
    private readonly report: FirstRealOrderOperationReportService,
  ) {}

  @Get('status')
  getStatus(): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    return this.status.getStatus();
  }

  @Get('plan/:accountId')
  getPlan(@Param() params: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { accountId } = parseInput(AccountParamSchema, params);
    return this.plan.getPlan(accountId);
  }

  @Post(':accountId/read-and-analyze')
  @AdminScopes('admin:write')
  readAndAnalyze(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { accountId } = parseInput(AccountParamSchema, params);
    return this.realRead.readAndAnalyze(
      accountId,
      parseInput(FirstRealOrderOperationReadAndAnalyzeSchema, body),
    );
  }

  @Post(':accountId/create-required-mapping-preview')
  @AdminScopes('admin:write')
  createRequiredMappingPreview(@Param() params: unknown, @Body() body: unknown): unknown {
    this.assertAdminEndpointsEnabled();
    const { accountId } = parseInput(AccountParamSchema, params);
    return this.skuResolution.createRequiredMappingPreview(
      accountId,
      parseInput(FirstRealOrderOperationMappingPreviewSchema, body),
    );
  }

  @Post(':accountId/validate-mappings')
  @AdminScopes('admin:write')
  validateMappings(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { accountId } = parseInput(AccountParamSchema, params);
    return this.mappingValidation.validateMappings(
      accountId,
      parseInput(FirstRealOrderOperationValidateMappingsSchema, body),
    );
  }

  @Post(':accountId/start-session-from-order')
  @AdminScopes('admin:write')
  startSessionFromOrder(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { accountId } = parseInput(AccountParamSchema, params);
    return this.sessionFlow.startSessionFromOrder(
      accountId,
      parseInput(FirstRealOrderOperationStartSessionSchema, body),
    );
  }

  @Post('sessions/:sessionId/prepare-and-dry-run')
  @AdminScopes('admin:write')
  prepareAndDryRun(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { sessionId } = parseInput(SessionParamSchema, params);
    return this.dryRunFlow.prepareAndDryRun(
      sessionId,
      parseInput(FirstRealOrderOperationPrepareAndDryRunSchema, body),
    );
  }

  @Get('sessions/:sessionId/operation-report')
  getOperationReport(@Param() params: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { sessionId } = parseInput(SessionParamSchema, params);
    return this.report.getOperationReport(sessionId);
  }

  @Post('sessions/:sessionId/abort')
  @AdminScopes('admin:write')
  abort(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { sessionId } = parseInput(SessionParamSchema, params);
    return this.sessionFlow.abort(sessionId, parseInput(FirstRealOrderOperationAbortSchema, body));
  }

  private assertAdminEndpointsEnabled(): void {
    if (!this.config.firstRealOrderOperationAdminEndpointsEnabled) {
      throw new FirstRealOrderOperationDisabledError();
    }
  }
}

function parseInput<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new BadRequestException({
      code: 'FIRST_REAL_ORDER_OPERATION_VALIDATION_ERROR',
      message: 'Invalid first real order operation request',
      issues: parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }
  return parsed.data;
}
