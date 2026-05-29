import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { maskSensitiveData } from '../../common/utils/mask-sensitive-data';
import { AppConfigService } from '../../config/app-config.service';
import { RealPilotStepKey } from '../../real-pilot/real-pilot.types';
import {
  RealControlledBulkExecutionBlockedError,
  RealControlledConfirmationRequiredError,
  RealControlledDryRunRequiredError,
  RealControlledFeatureFlagBlockedError,
  RealControlledLimitExceededError,
  RealControlledUnsafeStepError,
} from '../real-controlled.errors';
import {
  REAL_CONTROLLED_DRY_RUN_BY_REAL_STEP,
  REAL_CONTROLLED_REAL_STEPS,
  RealControlledRealStepKey,
} from '../real-controlled.types';

@Injectable()
export class RealControlledSafetyService {
  constructor(private readonly config: AppConfigService) {}

  sanitizeOutput<T>(value: T): T {
    return maskSensitiveData(value);
  }

  assertSingleEntityLimits(
    run: {
      allowedSkus: Prisma.JsonValue;
      allowedMagazordOrderIds: Prisma.JsonValue;
      allowedBlingInvoiceIds: Prisma.JsonValue;
      allowedAccessKeys: Prisma.JsonValue;
    },
    stepKey?: RealControlledRealStepKey,
  ): void {
    const skus = this.jsonArrayLength(run.allowedSkus);
    const orders = this.jsonArrayLength(run.allowedMagazordOrderIds);
    const invoices = this.jsonArrayLength(run.allowedBlingInvoiceIds);
    const fiscalEvents = this.jsonArrayLength(run.allowedAccessKeys);
    if (
      skus > this.config.realControlledMaxSkus ||
      orders > this.config.realControlledMaxOrders ||
      invoices > this.config.realControlledMaxInvoices ||
      fiscalEvents > this.config.realControlledMaxFiscalEvents
    ) {
      throw new RealControlledLimitExceededError();
    }
    const isSingleOrderExecution =
      stepKey === 'REAL_SYNC_ORDER_TO_BLING' &&
      orders === 1 &&
      invoices === 0 &&
      fiscalEvents === 0 &&
      skus <= this.config.realControlledMaxSkus;
    if (!isSingleOrderExecution && (skus > 1 || orders > 1 || invoices > 1 || fiscalEvents > 1)) {
      throw new RealControlledBulkExecutionBlockedError();
    }
  }

  maxSkus(): number {
    return this.config.realControlledMaxSkus;
  }

  maxOrders(): number {
    return this.config.realControlledMaxOrders;
  }

  maxInvoices(): number {
    return this.config.realControlledMaxInvoices;
  }

  maxFiscalEvents(): number {
    return this.config.realControlledMaxFiscalEvents;
  }

  assertConfirmation(input: { confirmationPhrase?: string }): void {
    if (
      this.config.realControlledRequireConfirmation &&
      input.confirmationPhrase !== this.config.realControlledConfirmationPhrase
    ) {
      throw new RealControlledConfirmationRequiredError();
    }
  }

  assertRealStepAllowed(stepKey: RealPilotStepKey): asserts stepKey is RealControlledRealStepKey {
    if (!REAL_CONTROLLED_REAL_STEPS.includes(stepKey as RealControlledRealStepKey)) {
      throw new RealControlledUnsafeStepError(stepKey);
    }
  }

  assertDryRunReference(
    steps: { stepKey: string; status: string }[],
    stepKey: RealControlledRealStepKey,
  ): void {
    const dryRunStep = REAL_CONTROLLED_DRY_RUN_BY_REAL_STEP[stepKey];
    const passed = steps.some((step) => step.stepKey === dryRunStep && step.status === 'PASSED');
    if (!passed) throw new RealControlledDryRunRequiredError(dryRunStep);
  }

  assertCategoryFeatureFlag(stepKey: RealControlledRealStepKey): void {
    if (
      stepKey === 'REAL_SYNC_CATALOG' &&
      this.config.realControlledBlockCatalogRealSyncByDefault
    ) {
      throw new RealControlledFeatureFlagBlockedError('REAL_CONTROLLED_CATALOG_REAL_SYNC_BLOCKED');
    }
    if (
      stepKey === 'REAL_SYNC_ORDER_TO_BLING' &&
      this.config.realControlledBlockOrderRealSyncByDefault
    ) {
      throw new RealControlledFeatureFlagBlockedError('REAL_CONTROLLED_ORDER_REAL_SYNC_BLOCKED');
    }
    if (
      stepKey === 'REAL_SYNC_INVOICE_TO_MAGAZORD' &&
      this.config.realControlledBlockInvoiceRealSyncByDefault
    ) {
      throw new RealControlledFeatureFlagBlockedError('REAL_CONTROLLED_INVOICE_REAL_SYNC_BLOCKED');
    }
    if (
      stepKey === 'OPTIONAL_FISCAL_EVENT_REAL_SYNC' &&
      this.config.realControlledBlockFiscalEventRealSyncByDefault
    ) {
      throw new RealControlledFeatureFlagBlockedError(
        'REAL_CONTROLLED_FISCAL_EVENT_REAL_SYNC_BLOCKED',
      );
    }
  }

  envPreview(): string[] {
    return [
      'REAL_CONTROLLED_ENABLEMENT_ENABLED=true',
      'REAL_PILOT_ENABLED=true',
      'REAL_PILOT_ALLOWED_ACCOUNT_SLUGS=loja-real-oauth',
      'REAL_PILOT_ALLOWED_SKUS=SKU_PILOTO',
      'REAL_PILOT_ALLOWED_MAGAZORD_ORDER_IDS=MAGAZORD_ORDER_ID_PILOTO',
      'REAL_PILOT_ALLOWED_BLING_INVOICE_IDS=BLING_INVOICE_ID_PILOTO',
      'REAL_PILOT_ALLOWED_ACCESS_KEYS=ACCESS_KEY_PILOTO',
      'BLING_REAL_SYNC_ENABLED=false',
      'MAGAZORD_REAL_SYNC_ENABLED=false',
    ];
  }

  private jsonArrayLength(value: Prisma.JsonValue): number {
    return Array.isArray(value) ? value.length : 0;
  }
}
