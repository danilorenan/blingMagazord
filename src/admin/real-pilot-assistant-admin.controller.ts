import { BadRequestException, Body, Controller, Get, Param, Post } from '@nestjs/common';
import { z } from 'zod';
import { AppConfigService } from '../config/app-config.service';
import { RealPilotAssistantDisabledError } from '../real-pilot-assistant/real-pilot-assistant.errors';
import {
  PilotAssistantAccountParamSchema,
  PilotAssistantCreateDryRunSchema,
  PilotAssistantRunDrySequenceSchema,
  PilotAssistantRunParamSchema,
  PilotAssistantSetupPreviewSchema,
} from '../real-pilot-assistant/real-pilot-assistant.schemas';
import { RealPilotAssistantCreateService } from '../real-pilot-assistant/services/real-pilot-assistant-create.service';
import { RealPilotAssistantStatusService } from '../real-pilot-assistant/services/real-pilot-assistant-status.service';
import { RealPilotDryRunOrchestratorService } from '../real-pilot-assistant/services/real-pilot-dry-run-orchestrator.service';
import { RealPilotEnvAdvisorService } from '../real-pilot-assistant/services/real-pilot-env-advisor.service';
import { RealPilotOperatorGuideService } from '../real-pilot-assistant/services/real-pilot-operator-guide.service';
import { RealPilotReadyReportService } from '../real-pilot-assistant/services/real-pilot-ready-report.service';
import { RealPilotSetupPreviewService } from '../real-pilot-assistant/services/real-pilot-setup-preview.service';
import { AdminScopes, AdminSensitiveOperation } from '../security/admin-auth/admin-auth.decorators';

@Controller('admin/real-pilot-assistant')
@AdminScopes('admin:read')
export class RealPilotAssistantAdminController {
  constructor(
    private readonly config: AppConfigService,
    private readonly status: RealPilotAssistantStatusService,
    private readonly setup: RealPilotSetupPreviewService,
    private readonly envAdvisor: RealPilotEnvAdvisorService,
    private readonly create: RealPilotAssistantCreateService,
    private readonly orchestrator: RealPilotDryRunOrchestratorService,
    private readonly ready: RealPilotReadyReportService,
    private readonly guide: RealPilotOperatorGuideService,
  ) {}

  @Get('status')
  getStatus(): Promise<unknown> {
    this.assertEnabled();
    return this.status.getStatus();
  }

  @Post('setup-preview')
  @AdminScopes('admin:write')
  setupPreview(@Body() body: unknown): Promise<unknown> {
    this.assertEnabled();
    return this.setup.preview(parseInput(PilotAssistantSetupPreviewSchema, body));
  }

  @Get('env-advice/:accountId')
  envAdvice(@Param() params: unknown): Promise<unknown> {
    this.assertEnabled();
    const { accountId } = parseInput(PilotAssistantAccountParamSchema, params);
    return this.envAdvisor.getAdvice(accountId);
  }

  @Post('create-dry-run')
  @AdminScopes('admin:write')
  @AdminSensitiveOperation()
  createDryRun(@Body() body: unknown): Promise<unknown> {
    this.assertEnabled();
    return this.create.createDryRun(parseInput(PilotAssistantCreateDryRunSchema, body));
  }

  @Post('runs/:pilotRunId/run-dry-sequence')
  @AdminScopes('admin:write')
  @AdminSensitiveOperation()
  runDrySequence(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertEnabled();
    const { pilotRunId } = parseInput(PilotAssistantRunParamSchema, params);
    return this.orchestrator.runDrySequence(
      pilotRunId,
      parseInput(PilotAssistantRunDrySequenceSchema, body ?? {}),
    );
  }

  @Get('runs/:pilotRunId/ready-for-real-controlled')
  readyForRealControlled(@Param() params: unknown): Promise<unknown> {
    this.assertEnabled();
    const { pilotRunId } = parseInput(PilotAssistantRunParamSchema, params);
    return this.ready.getReport(pilotRunId);
  }

  @Get('operator-guide/:accountId')
  operatorGuide(@Param() params: unknown): Promise<unknown> {
    this.assertEnabled();
    const { accountId } = parseInput(PilotAssistantAccountParamSchema, params);
    return this.guide.getGuide(accountId);
  }

  private assertEnabled(): void {
    if (
      !this.config.realPilotAssistantEnabled ||
      !this.config.realPilotAssistantAdminEndpointsEnabled
    ) {
      throw new RealPilotAssistantDisabledError();
    }
  }
}

function parseInput<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new BadRequestException({
      code: 'REAL_PILOT_ASSISTANT_VALIDATION_ERROR',
      message: 'Invalid real pilot assistant request',
      issues: parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }
  return parsed.data;
}
