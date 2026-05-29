import { BadRequestException, Body, Controller, Get, Param, Post } from '@nestjs/common';
import { z } from 'zod';
import { AppConfigService } from '../config/app-config.service';
import { FirstRealOrderPrepDisabledError } from '../first-real-order-prep/first-real-order-prep.errors';
import {
  FirstRealOrderPrepAnalyzeSkusSchema,
  FirstRealOrderPrepCreateDryRunAndRunSchema,
  FirstRealOrderPrepCreateWizardSessionSchema,
  FirstRealOrderPrepReadOnePreviewSchema,
  FirstRealOrderPrepSessionOrderSchema,
} from '../first-real-order-prep/first-real-order-prep.schemas';
import { FirstRealOrderDryRunPrepService } from '../first-real-order-prep/services/first-real-order-dry-run-prep.service';
import { FirstRealOrderEnvGuideService } from '../first-real-order-prep/services/first-real-order-env-guide.service';
import { FirstRealOrderMagazordReadService } from '../first-real-order-prep/services/first-real-order-magazord-read.service';
import { FirstRealOrderPrepReportService } from '../first-real-order-prep/services/first-real-order-prep-report.service';
import { FirstRealOrderPrepStatusService } from '../first-real-order-prep/services/first-real-order-prep-status.service';
import { FirstRealOrderSkuAnalysisService } from '../first-real-order-prep/services/first-real-order-sku-analysis.service';
import { AdminScopes } from '../security/admin-auth/admin-auth.decorators';

const AccountParamSchema = z.object({ accountId: z.uuid() });
const SessionParamSchema = z.object({ sessionId: z.uuid() });

@Controller('admin/first-real-order-prep')
@AdminScopes('admin:read')
export class FirstRealOrderPrepAdminController {
  constructor(
    private readonly config: AppConfigService,
    private readonly status: FirstRealOrderPrepStatusService,
    private readonly envGuide: FirstRealOrderEnvGuideService,
    private readonly magazordRead: FirstRealOrderMagazordReadService,
    private readonly skuAnalysis: FirstRealOrderSkuAnalysisService,
    private readonly dryRunPrep: FirstRealOrderDryRunPrepService,
    private readonly report: FirstRealOrderPrepReportService,
  ) {}

  @Get('status')
  getStatus(): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    return this.status.getStatus();
  }

  @Get('env-guide/:accountId')
  getEnvGuide(@Param() params: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { accountId } = parseInput(AccountParamSchema, params);
    return this.envGuide.getEnvGuide(accountId);
  }

  @Post(':accountId/magazord-orders/read-one-preview')
  @AdminScopes('admin:write')
  readOnePreview(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { accountId } = parseInput(AccountParamSchema, params);
    return this.magazordRead.readOnePreview(
      accountId,
      parseInput(FirstRealOrderPrepReadOnePreviewSchema, body),
    );
  }

  @Post(':accountId/magazord-orders/analyze-skus')
  @AdminScopes('admin:write')
  analyzeSkus(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { accountId } = parseInput(AccountParamSchema, params);
    return this.skuAnalysis.analyze(
      accountId,
      parseInput(FirstRealOrderPrepAnalyzeSkusSchema, body),
    );
  }

  @Post(':accountId/magazord-orders/create-wizard-session')
  @AdminScopes('admin:write')
  createWizardSession(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { accountId } = parseInput(AccountParamSchema, params);
    return this.dryRunPrep.createWizardSession(
      accountId,
      parseInput(FirstRealOrderPrepCreateWizardSessionSchema, body),
    );
  }

  @Post('sessions/:sessionId/preview-from-real-read')
  @AdminScopes('admin:write')
  previewFromRealRead(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { sessionId } = parseInput(SessionParamSchema, params);
    return this.dryRunPrep.previewFromRealRead(
      sessionId,
      parseInput(FirstRealOrderPrepSessionOrderSchema, body),
    );
  }

  @Post('sessions/:sessionId/prepare-from-real-read')
  @AdminScopes('admin:write')
  prepareFromRealRead(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { sessionId } = parseInput(SessionParamSchema, params);
    return this.dryRunPrep.prepareFromRealRead(
      sessionId,
      parseInput(FirstRealOrderPrepSessionOrderSchema, body),
    );
  }

  @Post('sessions/:sessionId/create-dry-run-and-run')
  @AdminScopes('admin:write')
  createDryRunAndRun(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { sessionId } = parseInput(SessionParamSchema, params);
    return this.dryRunPrep.createDryRunAndRun(
      sessionId,
      parseInput(FirstRealOrderPrepCreateDryRunAndRunSchema, body),
    );
  }

  @Get('sessions/:sessionId/pre-real-execution-report')
  getPreRealExecutionReport(@Param() params: unknown): Promise<unknown> {
    this.assertAdminEndpointsEnabled();
    const { sessionId } = parseInput(SessionParamSchema, params);
    return this.report.getPreRealExecutionReport(sessionId);
  }

  private assertAdminEndpointsEnabled(): void {
    if (!this.config.firstRealOrderPrepAdminEndpointsEnabled) {
      throw new FirstRealOrderPrepDisabledError();
    }
  }
}

function parseInput<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new BadRequestException({
      code: 'FIRST_REAL_ORDER_PREP_VALIDATION_ERROR',
      message: 'Invalid first real order prep request',
      issues: parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }
  return parsed.data;
}
