import { Injectable } from '@nestjs/common';
import { FirstRealOrderPrepReadBlockedError } from '../../first-real-order-prep/first-real-order-prep.errors';
import { FirstRealOrderMagazordReadService } from '../../first-real-order-prep/services/first-real-order-magazord-read.service';
import { FirstRealOrderSkuAnalysisService } from '../../first-real-order-prep/services/first-real-order-sku-analysis.service';
import { FirstRealOrderOperationReadAndAnalyzeInput } from '../first-real-order-operation.schemas';
import {
  FIRST_REAL_ORDER_OPERATION_REQUIRED_ENVS,
  FIRST_REAL_ORDER_OPERATION_SAFE_OFF_ENVS,
} from '../first-real-order-operation.types';
import { FirstRealOrderMappingValidationService } from './first-real-order-mapping-validation.service';
import { FirstRealOrderOperationSafetyService } from './first-real-order-operation-safety.service';

@Injectable()
export class FirstRealOrderRealReadFlowService {
  constructor(
    private readonly magazordRead: FirstRealOrderMagazordReadService,
    private readonly skuAnalysis: FirstRealOrderSkuAnalysisService,
    private readonly mappingValidation: FirstRealOrderMappingValidationService,
    private readonly safety: FirstRealOrderOperationSafetyService,
  ) {}

  async readAndAnalyze(accountId: string, input: FirstRealOrderOperationReadAndAnalyzeInput) {
    this.safety.assertNoBlingWrite();
    try {
      const preview = await this.magazordRead.readOnePreview(accountId, input);
      const orderPreview = getOrderPreview(preview);
      const analysis = await this.skuAnalysis.analyze(accountId, {
        magazordOrderId: input.magazordOrderId,
        orderPreview,
      });
      const detectedSkus = getSkus(analysis);
      const mappingStatus =
        detectedSkus.length > 0
          ? await this.mappingValidation.validateMappings(accountId, {
              magazordOrderId: input.magazordOrderId,
              skus: detectedSkus,
            })
          : { allMapped: false, missingSkus: [], blockers: ['NO_SKUS_DETECTED'] };

      return this.safety.sanitizeOutput({
        accountId,
        magazordOrderId: input.magazordOrderId,
        orderPreview,
        skuAnalysis: analysis,
        mappingStatus,
        readyForWizardSession: (mappingStatus as { allMapped?: boolean }).allMapped === true,
        readyForPrepareLocal: (mappingStatus as { allMapped?: boolean }).allMapped === true,
        writesPerformed: false,
        nextRecommendedAction:
          (mappingStatus as { allMapped?: boolean }).allMapped === true
            ? 'Start a wizard session from this order.'
            : 'Create or fix missing mappings, then validate mappings again.',
      });
    } catch (error) {
      if (error instanceof FirstRealOrderPrepReadBlockedError) {
        return this.safety.sanitizeOutput({
          accountId,
          magazordOrderId: input.magazordOrderId,
          readBlocked: true,
          blockers: ['MAGAZORD_READ_BLOCKED'],
          requiredEnv: FIRST_REAL_ORDER_OPERATION_REQUIRED_ENVS,
          envThatMustRemainOff: FIRST_REAL_ORDER_OPERATION_SAFE_OFF_ENVS,
          writesPerformed: false,
          nextRecommendedAction:
            'Enable only the read-only Magazord prep flags locally and retry read-and-analyze.',
        });
      }
      throw error;
    }
  }
}

function getOrderPreview(value: unknown): unknown {
  const record = toRecord(value);
  return record.preview ?? record.orderPreview ?? value;
}

function getSkus(value: unknown): string[] {
  const record = toRecord(value);
  return Array.isArray(record.detectedSkus) ? record.detectedSkus.filter(isString) : [];
}

function toRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function isString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}
