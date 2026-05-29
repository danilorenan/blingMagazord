import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { toOptionalPrismaJson } from '../../database/prisma-json';
import { OrderBlingSyncService } from '../../domain/orders/order-bling-sync.service';
import { OrderMappingService } from '../../domain/orders/order-mapping.service';
import { RealOrderPilotRunNotFoundError } from '../real-order-pilot.errors';
import { RealOrderPilotDryRunInput } from '../real-order-pilot.schemas';
import { RealOrderPilotReadinessService } from './real-order-pilot-readiness.service';
import { RealOrderPilotSafetyService } from './real-order-pilot-safety.service';

@Injectable()
export class RealOrderPilotDryRunService {
  constructor(
    private readonly db: DatabaseService,
    private readonly orders: OrderMappingService,
    private readonly readiness: RealOrderPilotReadinessService,
    private readonly orderBlingSync: OrderBlingSyncService,
    private readonly safety: RealOrderPilotSafetyService,
  ) {}

  async dryRunBling(accountId: string, magazordOrderId: string, input: RealOrderPilotDryRunInput) {
    const run = await this.db.pilotRun.findUnique({
      where: { id: input.pilotRunId },
      include: { steps: true },
    });
    if (!run) throw new RealOrderPilotRunNotFoundError();
    if (!['DRY_RUN_ONLY', 'REAL_CONTROLLED'].includes(run.mode)) {
      throw new RealOrderPilotRunNotFoundError();
    }
    await this.orders.getByMagazordOrderId(accountId, magazordOrderId);
    const readiness = await this.readiness.getReadiness(accountId, magazordOrderId);
    const readyRecord = readiness as { blockers?: string[] };
    if ((readyRecord.blockers ?? []).length > 0) {
      return this.safety.sanitizeOutput({
        action: 'DRY_RUN',
        status: 'BLOCKED',
        readiness,
        blockers: readyRecord.blockers,
      });
    }
    const result = await this.orderBlingSync.dryRunSyncOrderToBling(accountId, magazordOrderId, {
      force: input.force,
    });
    await this.db.pilotRunStep.updateMany({
      where: { pilotRunId: input.pilotRunId, stepKey: 'DRY_RUN_ORDER_TO_BLING' },
      data: {
        status: 'PASSED',
        dryRunResult: toOptionalPrismaJson(
          this.safety.sanitizeOutput({
            ...result,
            registeredBy: 'REAL_ORDER_PILOT',
          }),
        ),
        finishedAt: new Date(),
        lastError: null,
      },
    });
    return this.safety.sanitizeOutput({
      ...result,
      pilotRunId: input.pilotRunId,
      dryRunRegistered: true,
    });
  }
}
