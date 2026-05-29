import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { DatabaseService } from '../../database/database.service';
import { OrderItemMappingService } from '../../domain/orders/order-item-mapping.service';
import { OrderMappingService } from '../../domain/orders/order-mapping.service';
import { SyncLogService } from '../../domain/sync/sync-log.service';
import { RealControlledExecutionService } from '../../real-controlled-enablement/services/real-controlled-execution.service';
import {
  RealOrderPilotDisabledError,
  RealOrderPilotDryRunRequiredError,
  RealOrderPilotOrderNotReadyError,
  RealOrderPilotRunNotFoundError,
  RealOrderPilotWriteBlockedError,
} from '../real-order-pilot.errors';
import { REAL_ORDER_PILOT_WARNINGS_REQUIRING_ACCEPTANCE } from '../real-order-pilot.types';
import {
  RealOrderPilotExecuteInput,
  RealOrderPilotExecutionPreviewInput,
} from '../real-order-pilot.schemas';
import { RealOrderPilotReadinessService } from './real-order-pilot-readiness.service';
import { RealOrderPilotSafetyService } from './real-order-pilot-safety.service';

@Injectable()
export class RealOrderPilotExecutionService {
  constructor(
    private readonly config: AppConfigService,
    private readonly db: DatabaseService,
    private readonly orders: OrderMappingService,
    private readonly items: OrderItemMappingService,
    private readonly readiness: RealOrderPilotReadinessService,
    private readonly realControlled: RealControlledExecutionService,
    private readonly syncLogs: SyncLogService,
    private readonly safety: RealOrderPilotSafetyService,
  ) {}

  async preview(
    accountId: string,
    magazordOrderId: string,
    input: RealOrderPilotExecutionPreviewInput,
  ) {
    const blockers: string[] = [];
    const warnings: string[] = [];
    const order = await this.orders.findByMagazordOrderId(accountId, magazordOrderId);
    const run = await this.getPilotRunOptional(input.pilotRunId);
    const readiness = await this.readiness.getReadiness(accountId, magazordOrderId);
    if (!order) blockers.push('ORDER_NOT_PREPARED_LOCALLY');
    if (!run) blockers.push('PILOT_RUN_NOT_FOUND');
    if (run && run.mode !== 'REAL_CONTROLLED') blockers.push('PILOT_RUN_NOT_REAL_CONTROLLED');
    if (!this.config.realOrderPilotEnabled) blockers.push('REAL_ORDER_PILOT_DISABLED');
    if (!this.config.realOrderPilotAllowBlingWrite)
      blockers.push('REAL_ORDER_PILOT_BLING_WRITE_DISABLED');
    if (!this.config.blingRealSyncEnabled) blockers.push('BLING_REAL_SYNC_DISABLED');
    if (!this.config.realControlledEnabled) blockers.push('REAL_CONTROLLED_ENABLEMENT_DISABLED');
    if (this.config.realOrderPilotBlockExecutionByDefault) {
      blockers.push('REAL_ORDER_PILOT_BLOCK_EXECUTION_BY_DEFAULT');
    }
    if (run && !this.hasDryRun(run)) blockers.push('DRY_RUN_ORDER_TO_BLING_NOT_REGISTERED');
    const itemCount = order ? (await this.items.listByOrder(order.id)).length : 0;
    if (itemCount > this.config.realOrderPilotMaxItems) blockers.push('ORDER_ITEM_LIMIT_EXCEEDED');
    const readinessBlockers = (readiness as { blockers?: string[] }).blockers ?? [];
    const readinessWarnings = (readiness as { warnings?: string[] }).warnings ?? [];
    const warningsRequiringAcceptance = getWarningsRequiringAcceptance(readinessWarnings);
    blockers.push(...readinessBlockers);
    warnings.push(...readinessWarnings);
    return this.safety.sanitizeOutput({
      canExecuteReal: blockers.length === 0,
      blockers: Array.from(new Set(blockers)),
      warnings: Array.from(new Set(warnings)),
      readiness,
      warningsRequiringAcceptance,
      exactRequiredEnv: [
        'REAL_ORDER_PILOT_ENABLED=true',
        'REAL_ORDER_PILOT_ALLOW_BLING_WRITE=true',
        'REAL_CONTROLLED_ENABLEMENT_ENABLED=true',
        'REAL_CONTROLLED_BLOCK_ORDER_REAL_SYNC_BY_DEFAULT=false',
        'BLING_REAL_SYNC_ENABLED=true',
      ],
      exactRequiredAllowlists: {
        REAL_ORDER_PILOT_ALLOWED_ACCOUNT_SLUGS: 'loja-real-oauth',
        REAL_ORDER_PILOT_ALLOWED_MAGAZORD_ORDER_IDS: 'MAGAZORD_ORDER_ID_PILOTO',
        REAL_ORDER_PILOT_ALLOWED_SKUS: 'SKU_PILOTO',
      },
      exactRequiredConfirmations: [
        'I_UNDERSTAND_THIS_CREATES_ONE_REAL_BLING_ORDER',
        ...(warningsRequiringAcceptance.length > 0
          ? ['I_ACCEPT_CUSTOMER_PAYMENT_WARNINGS_FOR_ONE_ORDER']
          : []),
      ],
      nextRecommendedAction:
        blockers.length === 0
          ? 'Execute the real step once, then manually verify it in Bling.'
          : 'Resolve blockers without enabling broad sync.',
    });
  }

  async execute(accountId: string, magazordOrderId: string, input: RealOrderPilotExecuteInput) {
    if (!this.config.realOrderPilotEnabled) throw new RealOrderPilotDisabledError();
    if (!this.config.realOrderPilotAllowBlingWrite || !this.config.blingRealSyncEnabled) {
      throw new RealOrderPilotWriteBlockedError();
    }
    this.safety.assertConfirmation(input);
    const order = await this.orders.getByMagazordOrderId(accountId, magazordOrderId);
    if (order.blingOrderId && !input.force) {
      return this.safety.sanitizeOutput({
        action: 'SKIPPED',
        status: 'SKIPPED',
        reason: 'ORDER_ALREADY_SYNCED_TO_BLING',
        blingOrderIdPresent: true,
      });
    }
    const run = await this.getPilotRun(input.pilotRunId);
    this.safety.assertPilotRunRealControlled(run);
    if (!this.hasDryRun(run)) throw new RealOrderPilotDryRunRequiredError();
    const readiness = await this.readiness.getReadiness(accountId, magazordOrderId);
    const blockers = (readiness as { blockers?: string[] }).blockers ?? [];
    if (blockers.length > 0) throw new RealOrderPilotOrderNotReadyError(blockers);
    const warnings = (readiness as { warnings?: string[] }).warnings ?? [];
    const warningsRequiringAcceptance = getWarningsRequiringAcceptance(warnings);
    this.safety.assertWarningAcceptance(warningsRequiringAcceptance, input);
    const itemCount = (await this.items.listByOrder(order.id)).length;
    this.safety.assertSingleOrder(1);
    this.safety.assertItemLimit(itemCount);
    const result = await this.realControlled.executeRealStep(
      input.pilotRunId,
      'REAL_SYNC_ORDER_TO_BLING',
      {
        confirmRealExecution: true,
        confirmationPhrase: this.config.realControlledConfirmationPhrase,
        force: input.force ?? false,
      },
    );
    await this.syncLogs.logInfo({
      accountId,
      entity: 'RealOrderPilot',
      entityId: magazordOrderId,
      action: 'real_order_pilot_execute_real_bling',
      direction: 'MAGAZORD_TO_BLING',
      message: 'Real order pilot delegated one order real execution.',
    });
    return this.safety.sanitizeOutput(result);
  }

  async manualVerify(
    accountId: string,
    magazordOrderId: string,
    input: { pilotRunId: string; verified: boolean; note?: string },
  ) {
    const run = await this.getPilotRun(input.pilotRunId);
    await this.db.pilotRunStep.updateMany({
      where: { pilotRunId: run.id, stepKey: 'MANUAL_VERIFY_ORDER_IN_BLING' },
      data: {
        status: input.verified ? 'PASSED' : 'MANUAL_VERIFICATION_REQUIRED',
        result: this.safety.sanitizeOutput({ verified: input.verified, note: input.note }),
        finishedAt: input.verified ? new Date() : undefined,
      },
    });
    await this.syncLogs.logInfo({
      accountId,
      entity: 'RealOrderPilot',
      entityId: magazordOrderId,
      action: 'real_order_pilot_manual_verify_bling',
      direction: 'INTERNAL',
      message: 'Real order pilot manual verification updated.',
    });
    return this.safety.sanitizeOutput({
      pilotRunId: input.pilotRunId,
      magazordOrderId,
      verified: input.verified,
      nextRecommendedAction: input.verified
        ? 'Generate post-execution report and freeze or complete the pilot.'
        : 'Keep the run paused until manual verification is complete.',
    });
  }

  private async getPilotRun(pilotRunId: string) {
    const run = await this.db.pilotRun.findUnique({
      where: { id: pilotRunId },
      include: { steps: true },
    });
    if (!run) throw new RealOrderPilotRunNotFoundError();
    return run;
  }

  private getPilotRunOptional(pilotRunId: string) {
    return this.db.pilotRun.findUnique({ where: { id: pilotRunId }, include: { steps: true } });
  }

  private hasDryRun(run: { steps: { stepKey: string; status: string; dryRunResult: unknown }[] }) {
    return run.steps.some(
      (step) =>
        step.stepKey === 'DRY_RUN_ORDER_TO_BLING' &&
        step.status === 'PASSED' &&
        step.dryRunResult !== null,
    );
  }
}

function getWarningsRequiringAcceptance(warnings: string[]): string[] {
  const required = new Set<string>(REAL_ORDER_PILOT_WARNINGS_REQUIRING_ACCEPTANCE);
  return Array.from(new Set(warnings.filter((warning) => required.has(warning))));
}
