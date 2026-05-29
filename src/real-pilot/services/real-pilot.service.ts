import { Injectable } from '@nestjs/common';
import { PilotRunStatus, PilotRunStepStatus, Prisma } from '@prisma/client';
import { DatabaseService } from '../../database/database.service';
import { InvoiceMagazordSyncService } from '../../domain/invoices/invoice-magazord-sync.service';
import { SyncLogService } from '../../domain/sync/sync-log.service';
import { BlingHomologationService } from '../../integrations/bling/homologation/bling-homologation.service';
import { ReconciliationReportService } from '../../reconciliation/services/reconciliation-report.service';
import {
  RealPilotAlreadyAbortedError,
  RealPilotAlreadyCompletedError,
  RealPilotActionNotAllowedError,
  RealPilotGuardBlockedError,
  RealPilotRunNotFoundError,
  RealPilotStepNotFoundError,
  RealPilotStepOutOfOrderError,
  RealPilotUnsafePayloadError,
} from '../real-pilot.errors';
import {
  CreatePilotRunInput,
  PilotAbortInput,
  PilotManualVerifyInput,
  PilotStepConfirmationInput,
} from '../real-pilot.schemas';
import { RealPilotStepKey } from '../real-pilot.types';
import { RealPilotGuardService } from './real-pilot-guard.service';
import { RealPilotPreflightService } from './real-pilot-preflight.service';
import { RealPilotReportService } from './real-pilot-report.service';
import {
  assertSafePilotText,
  safeErrorMessage,
  sanitizePilotData,
} from './real-pilot-safety.service';
import { RealPilotStepService } from './real-pilot-step.service';

type PilotRunWithSteps = Prisma.PilotRunGetPayload<{
  include: { steps: true; account: true };
}>;

@Injectable()
export class RealPilotService {
  constructor(
    private readonly db: DatabaseService,
    private readonly steps: RealPilotStepService,
    private readonly guard: RealPilotGuardService,
    private readonly preflight: RealPilotPreflightService,
    private readonly report: RealPilotReportService,
    private readonly blingHomologation: BlingHomologationService,
    private readonly invoiceSync: InvoiceMagazordSyncService,
    private readonly reconciliation: ReconciliationReportService,
    private readonly syncLogs: SyncLogService,
  ) {}

  getStatus() {
    return this.guard.getPilotGuardStatus();
  }

  async createPilotRun(input: CreatePilotRunInput) {
    assertSafePilotText(input);
    this.validateLimits(input);
    const account = await this.db.integrationAccount.findUnique({ where: { id: input.accountId } });
    if (!account) throw new RealPilotGuardBlockedError(['ACCOUNT_NOT_FOUND']);
    const run = await this.db.pilotRun.create({
      data: {
        accountId: input.accountId,
        name: input.name,
        mode: input.mode,
        status: 'DRAFT',
        accountSlug: account.slug,
        allowedSkus: input.allowedSkus ?? [],
        allowedMagazordOrderIds: input.allowedMagazordOrderIds ?? [],
        allowedBlingInvoiceIds: input.allowedBlingInvoiceIds ?? [],
        allowedAccessKeys: input.allowedAccessKeys ?? [],
        createdBy: 'admin-api',
        steps: {
          create: this.steps.getDefinitions().map((step) => ({
            stepKey: step.stepKey,
            stepOrder: step.stepOrder,
            title: step.title,
            description: step.description,
            requiresConfirmation: step.requiresConfirmation,
            requiresManualVerification: step.requiresManualVerification,
            status: step.stepOrder === 1 ? 'READY' : 'PENDING',
          })),
        },
      },
      include: { steps: { orderBy: { stepOrder: 'asc' } }, account: true },
    });
    await this.log(run.accountId, run.id, 'real_pilot_created', 'Pilot run created');
    return this.toSafeRun(run);
  }

  async listPilotRuns(filters: {
    accountId?: string;
    status?: string;
    limit: number;
    offset: number;
  }) {
    const runs = await this.db.pilotRun.findMany({
      where: {
        accountId: filters.accountId,
        status: filters.status as PilotRunStatus | undefined,
      },
      orderBy: { createdAt: 'desc' },
      take: filters.limit,
      skip: filters.offset,
      include: { steps: { orderBy: { stepOrder: 'asc' } }, account: true },
    });
    return runs.map((run) => this.toSafeRun(run));
  }

  async getPilotRun(pilotRunId: string) {
    return this.toSafeRun(await this.getRun(pilotRunId));
  }

  async getPilotRunStatus(pilotRunId: string) {
    const run = await this.getRun(pilotRunId);
    return this.toSafeRun(run);
  }

  async runPreflight(pilotRunId: string) {
    const run = this.ensureMutable(await this.getRun(pilotRunId));
    const result = await this.preflight.run(run.accountId);
    await this.db.pilotRun.update({
      where: { id: run.id },
      data: {
        status: 'READY',
        preflightSnapshot: result as Prisma.InputJsonValue,
        startedAt: run.startedAt ?? new Date(),
      },
    });
    await this.markStep(run.id, 'PRECHECK_PRODUCTION_READINESS', 'PASSED', { result });
    await this.log(
      run.accountId,
      run.id,
      'real_pilot_preflight_succeeded',
      'Pilot preflight completed',
    );
    return result;
  }

  async dryRunStep(
    pilotRunId: string,
    stepKey: RealPilotStepKey,
    input: PilotStepConfirmationInput,
  ) {
    assertSafePilotText(input);
    const run = this.ensureMutable(await this.getRun(pilotRunId));
    const step = this.findStep(run, stepKey);
    this.assertStepOrder(run, stepKey, step.stepOrder);
    const result = await this.executeStepLogic(run, stepKey, input, true);
    await this.markStep(run.id, stepKey, 'PASSED', { dryRunResult: result });
    return { stepKey, writesPerformed: false, dryRunResult: result };
  }

  async executeStep(
    pilotRunId: string,
    stepKey: RealPilotStepKey,
    input: PilotStepConfirmationInput,
  ) {
    assertSafePilotText(input);
    const run = this.ensureMutable(await this.getRun(pilotRunId));
    const step = this.findStep(run, stepKey);
    const definition = this.steps.getDefinition(stepKey);
    if (!definition) throw new RealPilotStepNotFoundError();
    this.assertStepOrder(run, stepKey, step.stepOrder);
    if (definition.realWrite) {
      this.guard.assertPilotEnabled();
      this.guard.assertConfirmation(input);
      if (definition.dryRunStepKey) {
        const dryRun = this.findStep(run, definition.dryRunStepKey);
        this.guard.assertDryRunCompleted(dryRun.status === 'PASSED');
      }
    }
    const result = await this.executeStepLogic(run, stepKey, input, false);
    await this.markStep(run.id, stepKey, 'PASSED', { result });
    return { stepKey, status: 'PASSED', result };
  }

  async markStepManuallyVerified(
    pilotRunId: string,
    stepKey: RealPilotStepKey,
    input: PilotManualVerifyInput,
  ) {
    assertSafePilotText(input);
    const run = this.ensureMutable(await this.getRun(pilotRunId));
    const step = this.findStep(run, stepKey);
    if (!step.requiresManualVerification) {
      throw new RealPilotActionNotAllowedError('Step does not accept manual verification');
    }
    const status: PilotRunStepStatus = input.verified ? 'PASSED' : 'MANUAL_VERIFICATION_REQUIRED';
    await this.markStep(run.id, stepKey, status, {
      result: sanitizePilotData({ verified: input.verified, note: input.note }),
    });
    return this.getPilotRunStatus(run.id);
  }

  async abortPilotRun(pilotRunId: string, input: PilotAbortInput) {
    assertSafePilotText(input);
    const run = this.ensureMutable(await this.getRun(pilotRunId));
    await this.db.pilotRun.update({
      where: { id: run.id },
      data: { status: 'ABORTED', abortedAt: new Date(), abortReason: input.reason },
    });
    await this.log(run.accountId, run.id, 'real_pilot_aborted', 'Pilot run aborted');
    return this.getPilotRunStatus(run.id);
  }

  async completePilotRun(pilotRunId: string) {
    const run = this.ensureMutable(await this.getRun(pilotRunId));
    const requiredIncomplete = run.steps.filter(
      (step) =>
        !this.steps.getDefinition(step.stepKey)?.optional &&
        step.status !== 'PASSED' &&
        step.status !== 'SKIPPED',
    );
    if (requiredIncomplete.length > 0) {
      throw new RealPilotGuardBlockedError(['REQUIRED_STEPS_INCOMPLETE']);
    }
    const finalReport = await this.report.generate(run.id);
    await this.db.pilotRun.update({
      where: { id: run.id },
      data: {
        status: 'COMPLETED',
        finishedAt: new Date(),
        finalReport: finalReport as Prisma.InputJsonValue,
      },
    });
    return finalReport;
  }

  async generateFinalReport(pilotRunId: string) {
    const report = await this.report.generate(pilotRunId);
    if (!report) throw new RealPilotRunNotFoundError();
    return report;
  }

  private async executeStepLogic(
    run: PilotRunWithSteps,
    stepKey: RealPilotStepKey,
    input: PilotStepConfirmationInput,
    dryRun: boolean,
  ): Promise<unknown> {
    try {
      if (stepKey === 'DRY_RUN_ORDER_TO_BLING') {
        const orderId = this.firstJsonString(
          run.allowedMagazordOrderIds,
          'MAGAZORD_ORDER_REQUIRED',
        );
        return sanitizePilotData(
          await this.blingHomologation.dryRunOrderToBling(run.accountId, orderId),
        );
      }
      if (stepKey === 'REAL_SYNC_ORDER_TO_BLING') {
        if (dryRun) return await this.executeStepLogic(run, 'DRY_RUN_ORDER_TO_BLING', input, true);
        if (!input.force && run.mode === 'DRY_RUN_ONLY')
          throw new RealPilotGuardBlockedError(['DRY_RUN_ONLY_MODE']);
        const orderId = this.firstJsonString(
          run.allowedMagazordOrderIds,
          'MAGAZORD_ORDER_REQUIRED',
        );
        return sanitizePilotData(
          await this.blingHomologation.runRealOrderSync(run.accountId, orderId, {
            confirmRealBlingWrite: true,
            confirmationPhrase: 'I_UNDERSTAND_THIS_WRITES_TO_BLING',
            force: input.force,
          }),
        );
      }
      if (stepKey === 'DRY_RUN_INVOICE_TO_MAGAZORD') {
        const invoiceId = this.firstJsonString(
          run.allowedBlingInvoiceIds,
          'BLING_INVOICE_REQUIRED',
        );
        return sanitizePilotData(
          await this.invoiceSync.dryRunSyncInvoiceToMagazord(run.accountId, invoiceId, {
            force: input.force,
          }),
        );
      }
      if (stepKey === 'REAL_SYNC_INVOICE_TO_MAGAZORD') {
        if (dryRun)
          return await this.executeStepLogic(run, 'DRY_RUN_INVOICE_TO_MAGAZORD', input, true);
        throw new RealPilotGuardBlockedError(['REAL_MAGAZORD_INVOICE_WRITE_BLOCKED_BY_DEFAULT']);
      }
      if (stepKey === 'FINAL_RECONCILIATION') {
        return sanitizePilotData(await this.reconciliation.getAccountReport(run.accountId));
      }
      if (stepKey === 'FINAL_REPORT') {
        return sanitizePilotData(await this.report.generate(run.id));
      }
      return sanitizePilotData({
        stepKey,
        dryRun,
        writesPerformed: false,
        message: 'Step validated as controlled/no-op in this stage.',
      });
    } catch (error) {
      const message = safeErrorMessage(error);
      await this.markStep(run.id, stepKey, 'FAILED', { lastError: message });
      throw error;
    }
  }

  private validateLimits(input: CreatePilotRunInput): void {
    if ((input.allowedSkus ?? []).length > 3 || (input.allowedMagazordOrderIds ?? []).length > 1) {
      throw new RealPilotGuardBlockedError(['REAL_PILOT_LIMIT_EXCEEDED']);
    }
  }

  private async getRun(pilotRunId: string): Promise<PilotRunWithSteps> {
    const run = await this.db.pilotRun.findUnique({
      where: { id: pilotRunId },
      include: { steps: { orderBy: { stepOrder: 'asc' } }, account: true },
    });
    if (!run) throw new RealPilotRunNotFoundError();
    return run;
  }

  private ensureMutable(run: PilotRunWithSteps): PilotRunWithSteps {
    if (run.status === 'ABORTED') throw new RealPilotAlreadyAbortedError();
    if (run.status === 'COMPLETED') throw new RealPilotAlreadyCompletedError();
    return run;
  }

  private findStep(run: PilotRunWithSteps, stepKey: string) {
    const step = run.steps.find((item) => item.stepKey === stepKey);
    if (!step) throw new RealPilotStepNotFoundError();
    return step;
  }

  private assertStepOrder(run: PilotRunWithSteps, stepKey: RealPilotStepKey, order: number): void {
    if (this.hasScopedOrderDependencySatisfied(run, stepKey)) return;
    const previousBlocking = run.steps.find(
      (step) =>
        step.stepOrder < order &&
        !this.steps.getDefinition(step.stepKey)?.optional &&
        step.status !== 'PASSED' &&
        step.status !== 'SKIPPED',
    );
    if (previousBlocking) throw new RealPilotStepOutOfOrderError();
  }

  private hasScopedOrderDependencySatisfied(run: PilotRunWithSteps, stepKey: RealPilotStepKey) {
    if (run.mode !== 'REAL_CONTROLLED' || stepKey !== 'REAL_SYNC_ORDER_TO_BLING') return false;
    return run.steps.some(
      (step) => step.stepKey === 'DRY_RUN_ORDER_TO_BLING' && step.status === 'PASSED',
    );
  }

  private async markStep(
    pilotRunId: string,
    stepKey: string,
    status: PilotRunStepStatus,
    data: { result?: unknown; dryRunResult?: unknown; lastError?: string },
  ): Promise<void> {
    const safeData = sanitizePilotData(data);
    try {
      assertSafePilotText(safeData);
    } catch {
      throw new RealPilotUnsafePayloadError();
    }
    await this.db.pilotRunStep.update({
      where: { pilotRunId_stepKey: { pilotRunId, stepKey } },
      data: {
        status,
        startedAt: new Date(),
        finishedAt: new Date(),
        result: safeData.result as Prisma.InputJsonValue | undefined,
        dryRunResult: safeData.dryRunResult as Prisma.InputJsonValue | undefined,
        lastError: safeData.lastError,
      },
    });
  }

  private firstJsonString(value: Prisma.JsonValue, blocker: string): string {
    if (Array.isArray(value) && typeof value[0] === 'string') return value[0];
    throw new RealPilotGuardBlockedError([blocker]);
  }

  private toSafeRun(run: PilotRunWithSteps) {
    return sanitizePilotData({
      id: run.id,
      accountId: run.accountId,
      accountSlug: run.accountSlug ?? run.account.slug,
      name: run.name,
      status: run.status,
      mode: run.mode,
      startedAt: run.startedAt,
      finishedAt: run.finishedAt,
      abortedAt: run.abortedAt,
      abortReason: run.abortReason,
      allowedSkus: run.allowedSkus,
      allowedMagazordOrderIds: run.allowedMagazordOrderIds,
      allowedBlingInvoiceIds: run.allowedBlingInvoiceIds,
      allowedAccessKeys: run.allowedAccessKeys,
      steps: run.steps.map((step) => ({
        id: step.id,
        stepKey: step.stepKey,
        status: step.status,
        stepOrder: step.stepOrder,
        title: step.title,
        description: step.description,
        requiresConfirmation: step.requiresConfirmation,
        requiresManualVerification: step.requiresManualVerification,
        lastError: step.lastError,
        hasResult: step.result != null,
        hasDryRunResult: step.dryRunResult != null,
      })),
      createdAt: run.createdAt,
      updatedAt: run.updatedAt,
    });
  }

  private async log(
    accountId: string,
    entityId: string,
    action: string,
    message: string,
  ): Promise<void> {
    await this.syncLogs.logInfo({
      accountId,
      entity: 'RealPilot',
      entityId,
      action,
      direction: 'INTERNAL',
      message,
    });
  }
}
