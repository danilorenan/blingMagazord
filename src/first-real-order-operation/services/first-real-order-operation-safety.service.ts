import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { FirstRealOrderPrepSafetyService } from '../../first-real-order-prep/services/first-real-order-prep-safety.service';
import {
  FirstRealOrderOperationBlingWriteBlockedError,
  FirstRealOrderOperationBulkBlockedError,
} from '../first-real-order-operation.errors';

@Injectable()
export class FirstRealOrderOperationSafetyService {
  constructor(
    private readonly config: AppConfigService,
    private readonly prepSafety: FirstRealOrderPrepSafetyService,
  ) {}

  sanitizeOperationPlan<T>(value: T): T {
    return this.prepSafety.sanitizeOutput(value);
  }

  sanitizeOrderPreview<T>(value: T): T {
    return this.prepSafety.sanitizeOutput(value);
  }

  sanitizeSkuAnalysis<T>(value: T): T {
    return this.prepSafety.sanitizeOutput(value);
  }

  sanitizeMappingPreview<T>(value: T): T {
    return this.prepSafety.sanitizeOutput(value);
  }

  sanitizeOperationReport<T>(value: T): T {
    return this.prepSafety.sanitizeReport(value);
  }

  sanitizeOutput<T>(value: T): T {
    return this.prepSafety.sanitizeOutput(value);
  }

  assertNoSecrets(value: unknown): void {
    this.prepSafety.assertNoSecrets(value);
  }

  assertNoXml(value: unknown): void {
    this.prepSafety.assertNoXml(value);
  }

  assertSingleOrder(count = 1): void {
    if (count !== 1 || this.config.firstRealOrderOperationMaxOrders !== 1) {
      throw new FirstRealOrderOperationBulkBlockedError();
    }
  }

  assertMaxItems(itemCount: number): void {
    if (itemCount > this.config.firstRealOrderOperationMaxItems) {
      throw new FirstRealOrderOperationBulkBlockedError();
    }
  }

  assertAllowedAccount(accountSlug?: string | null): void {
    this.prepSafety.assertAllowedAccount(accountSlug);
  }

  assertAllowedOrder(magazordOrderId: string): void {
    this.prepSafety.assertAllowedOrder(magazordOrderId);
  }

  assertAllowedSkus(skus: string[]): void {
    this.prepSafety.assertAllowedSkus(skus);
  }

  assertNoBlingWrite(): void {
    if (!this.config.firstRealOrderOperationBlockBlingWrite) {
      throw new FirstRealOrderOperationBlingWriteBlockedError();
    }
    this.prepSafety.assertNoBlingWrite();
  }

  assertNoRealControlledPromotion(): void {
    this.prepSafety.assertNoRealControlledPromotion();
  }
}
