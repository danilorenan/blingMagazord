import { BadRequestException, Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { AppConfigService } from '../config/app-config.service';
import { RealPilotDisabledError } from '../real-pilot/real-pilot.errors';
import {
  CreatePilotRunSchema,
  PilotAbortSchema,
  PilotListQuerySchema,
  PilotManualVerifySchema,
  PilotRunIdParamSchema,
  PilotStepConfirmationSchema,
  PilotStepKeyParamSchema,
} from '../real-pilot/real-pilot.schemas';
import { RealPilotService } from '../real-pilot/services/real-pilot.service';
import { AdminScopes, AdminSensitiveOperation } from '../security/admin-auth/admin-auth.decorators';

@Controller('admin/real-pilot')
@AdminScopes('admin:read')
export class RealPilotAdminController {
  constructor(
    private readonly config: AppConfigService,
    private readonly pilot: RealPilotService,
  ) {}

  @Get('status')
  getStatus(): Promise<unknown> {
    this.assertEndpointsEnabled();
    return this.pilot.getStatus();
  }

  @Post('runs')
  @AdminScopes('admin:write')
  createRun(@Body() body: unknown): Promise<unknown> {
    this.assertEndpointsEnabled();
    return this.pilot.createPilotRun(parseInput(CreatePilotRunSchema, body));
  }

  @Get('runs')
  listRuns(@Query() query: unknown): Promise<unknown> {
    this.assertEndpointsEnabled();
    return this.pilot.listPilotRuns(parseInput(PilotListQuerySchema, query));
  }

  @Get('runs/:pilotRunId')
  getRun(@Param() params: unknown): Promise<unknown> {
    this.assertEndpointsEnabled();
    const { pilotRunId } = parseInput(PilotRunIdParamSchema, params);
    return this.pilot.getPilotRun(pilotRunId);
  }

  @Get('runs/:pilotRunId/status')
  getRunStatus(@Param() params: unknown): Promise<unknown> {
    this.assertEndpointsEnabled();
    const { pilotRunId } = parseInput(PilotRunIdParamSchema, params);
    return this.pilot.getPilotRunStatus(pilotRunId);
  }

  @Post('runs/:pilotRunId/preflight')
  @AdminScopes('admin:write')
  runPreflight(@Param() params: unknown): Promise<unknown> {
    this.assertEndpointsEnabled();
    const { pilotRunId } = parseInput(PilotRunIdParamSchema, params);
    return this.pilot.runPreflight(pilotRunId);
  }

  @Post('runs/:pilotRunId/steps/:stepKey/dry-run')
  @AdminScopes('admin:write')
  dryRunStep(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertEndpointsEnabled();
    const { pilotRunId } = parseInput(PilotRunIdParamSchema, params);
    const { stepKey } = parseInput(PilotStepKeyParamSchema, params);
    return this.pilot.dryRunStep(
      pilotRunId,
      stepKey,
      parseInput(PilotStepConfirmationSchema, body ?? {}),
    );
  }

  @Post('runs/:pilotRunId/steps/:stepKey/execute')
  @AdminScopes('admin:write')
  @AdminSensitiveOperation()
  executeStep(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertEndpointsEnabled();
    const { pilotRunId } = parseInput(PilotRunIdParamSchema, params);
    const { stepKey } = parseInput(PilotStepKeyParamSchema, params);
    return this.pilot.executeStep(
      pilotRunId,
      stepKey,
      parseInput(PilotStepConfirmationSchema, body ?? {}),
    );
  }

  @Post('runs/:pilotRunId/steps/:stepKey/manual-verify')
  @AdminScopes('admin:write')
  manualVerify(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertEndpointsEnabled();
    const { pilotRunId } = parseInput(PilotRunIdParamSchema, params);
    const { stepKey } = parseInput(PilotStepKeyParamSchema, params);
    return this.pilot.markStepManuallyVerified(
      pilotRunId,
      stepKey,
      parseInput(PilotManualVerifySchema, body),
    );
  }

  @Post('runs/:pilotRunId/abort')
  @AdminScopes('admin:write')
  abort(@Param() params: unknown, @Body() body: unknown): Promise<unknown> {
    this.assertEndpointsEnabled();
    const { pilotRunId } = parseInput(PilotRunIdParamSchema, params);
    return this.pilot.abortPilotRun(pilotRunId, parseInput(PilotAbortSchema, body));
  }

  @Post('runs/:pilotRunId/complete')
  @AdminScopes('admin:write')
  complete(@Param() params: unknown): Promise<unknown> {
    this.assertEndpointsEnabled();
    const { pilotRunId } = parseInput(PilotRunIdParamSchema, params);
    return this.pilot.completePilotRun(pilotRunId);
  }

  @Get('runs/:pilotRunId/report')
  report(@Param() params: unknown): Promise<unknown> {
    this.assertEndpointsEnabled();
    const { pilotRunId } = parseInput(PilotRunIdParamSchema, params);
    return this.pilot.generateFinalReport(pilotRunId);
  }

  private assertEndpointsEnabled(): void {
    if (!this.config.realPilotAdminEndpointsEnabled) {
      throw new RealPilotDisabledError();
    }
  }
}

function parseInput<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new BadRequestException({
      code: 'VALIDATION_ERROR',
      message: 'Invalid request payload',
      issues: parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }
  return parsed.data;
}
