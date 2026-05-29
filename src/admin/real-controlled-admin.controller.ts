import { BadRequestException, Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { AppConfigService } from '../config/app-config.service';
import { RealControlledDisabledError } from '../real-controlled-enablement/real-controlled.errors';
import {
  RealControlledAbortSchema,
  RealControlledExecutionGuardDebugQuerySchema,
  RealControlledExecutionSchema,
  RealControlledFreezeSchema,
  RealControlledPromotionSchema,
  RealControlledRunParamSchema,
  RealControlledStepParamSchema,
} from '../real-controlled-enablement/real-controlled.schemas';
import { RealControlledChecklistService } from '../real-controlled-enablement/services/real-controlled-checklist.service';
import { RealControlledExecutionGuardDebugService } from '../real-controlled-enablement/services/real-controlled-execution-guard-debug.service';
import { RealControlledExecutionService } from '../real-controlled-enablement/services/real-controlled-execution.service';
import { RealControlledPromotionService } from '../real-controlled-enablement/services/real-controlled-promotion.service';
import { RealControlledReportService } from '../real-controlled-enablement/services/real-controlled-report.service';
import { RealControlledStatusService } from '../real-controlled-enablement/services/real-controlled-status.service';
import { AdminScopes, AdminSensitiveOperation } from '../security/admin-auth/admin-auth.decorators';

@Controller('admin/real-controlled')
@AdminScopes('admin:read')
export class RealControlledAdminController {
  constructor(
    private readonly config: AppConfigService,
    private readonly status: RealControlledStatusService,
    private readonly promotion: RealControlledPromotionService,
    private readonly checklist: RealControlledChecklistService,
    private readonly executionGuardDebug: RealControlledExecutionGuardDebugService,
    private readonly execution: RealControlledExecutionService,
    private readonly report: RealControlledReportService,
  ) {}

  @Get('status')
  getStatus(): unknown {
    this.assertAdminEndpointsEnabled();
    return this.status.getStatus();
  }

  @Post('runs/:pilotRunId/promotion-preview')
  @AdminScopes('admin:write')
  promotionPreview(@Param() params: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { pilotRunId } = parseInput(RealControlledRunParamSchema, params);
    return this.promotion.preview(pilotRunId);
  }

  @Get('runs/:pilotRunId/promotion-checklist')
  promotionChecklist(@Param() params: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { pilotRunId } = parseInput(RealControlledRunParamSchema, params);
    return this.checklist.getChecklist(pilotRunId);
  }

  @Get('runs/:pilotRunId/execution-guard-debug')
  executionGuardDebugReport(@Param() params: unknown, @Query() query: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { pilotRunId } = parseInput(RealControlledRunParamSchema, params);
    const { stepKey } = parseInput(RealControlledExecutionGuardDebugQuerySchema, query);
    return this.executionGuardDebug.getExecutionGuardDebug(pilotRunId, stepKey);
  }

  @Post('runs/:pilotRunId/promote')
  @AdminScopes('admin:write')
  @AdminSensitiveOperation()
  promote(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { pilotRunId } = parseInput(RealControlledRunParamSchema, params);
    return this.promotion.promote(pilotRunId, parseInput(RealControlledPromotionSchema, body));
  }

  @Post('runs/:pilotRunId/steps/:stepKey/execute-real')
  @AdminScopes('admin:write')
  @AdminSensitiveOperation()
  executeReal(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { pilotRunId, stepKey } = parseInput(RealControlledStepParamSchema, params);
    return this.execution.executeRealStep(
      pilotRunId,
      stepKey,
      parseInput(RealControlledExecutionSchema, body),
    );
  }

  @Get('runs/:pilotRunId/post-execution-report')
  postExecutionReport(@Param() params: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { pilotRunId } = parseInput(RealControlledRunParamSchema, params);
    return this.report.getPostExecutionReport(pilotRunId);
  }

  @Post('runs/:pilotRunId/freeze')
  @AdminScopes('admin:write')
  @AdminSensitiveOperation()
  freeze(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { pilotRunId } = parseInput(RealControlledRunParamSchema, params);
    return this.execution.freeze(pilotRunId, parseInput(RealControlledFreezeSchema, body));
  }

  @Post('runs/:pilotRunId/abort-real-controlled')
  @AdminScopes('admin:write')
  @AdminSensitiveOperation()
  abort(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { pilotRunId } = parseInput(RealControlledRunParamSchema, params);
    return this.execution.abort(pilotRunId, parseInput(RealControlledAbortSchema, body));
  }

  private assertAdminEndpointsEnabled(): void {
    if (!this.config.realControlledAdminEndpointsEnabled) throw new RealControlledDisabledError();
  }
}

function parseInput<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new BadRequestException({
      code: 'REAL_CONTROLLED_VALIDATION_ERROR',
      message: 'Invalid real controlled request',
      issues: parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }
  return parsed.data;
}
