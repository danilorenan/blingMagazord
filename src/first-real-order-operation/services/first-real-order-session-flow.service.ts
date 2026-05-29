import { Injectable } from '@nestjs/common';
import { FirstRealOrderDryRunPrepService } from '../../first-real-order-prep/services/first-real-order-dry-run-prep.service';
import { FirstRealOrderExecutionFlowService } from '../../first-real-order-wizard/services/first-real-order-execution-flow.service';
import {
  FirstRealOrderOperationAbortInput,
  FirstRealOrderOperationStartSessionInput,
} from '../first-real-order-operation.schemas';
import { FirstRealOrderOperationMappingRequiredError } from '../first-real-order-operation.errors';
import { FirstRealOrderMappingValidationService } from './first-real-order-mapping-validation.service';
import { FirstRealOrderOperationSafetyService } from './first-real-order-operation-safety.service';

@Injectable()
export class FirstRealOrderSessionFlowService {
  constructor(
    private readonly dryRunPrep: FirstRealOrderDryRunPrepService,
    private readonly mappingValidation: FirstRealOrderMappingValidationService,
    private readonly wizardExecution: FirstRealOrderExecutionFlowService,
    private readonly safety: FirstRealOrderOperationSafetyService,
  ) {}

  async startSessionFromOrder(accountId: string, input: FirstRealOrderOperationStartSessionInput) {
    this.safety.assertNoBlingWrite();
    const mappingStatus = await this.mappingValidation.validateMappings(accountId, {
      magazordOrderId: input.magazordOrderId,
      skus: input.allowedSkus,
    });
    if (!(mappingStatus as { allMapped?: boolean }).allMapped) {
      return this.safety.sanitizeOutput({
        accountId,
        magazordOrderId: input.magazordOrderId,
        mappingStatus,
        sessionCreated: false,
        blockers: ['SKU_MAPPING_REQUIRED'],
        writesPerformed: false,
        nextRecommendedAction: 'Create missing mappings and retry start-session-from-order.',
      });
    }
    const created = await this.dryRunPrep.createWizardSession(accountId, {
      magazordOrderId: input.magazordOrderId,
      allowedSkus: input.allowedSkus,
      notes: input.notes,
    });
    return this.safety.sanitizeOutput({
      ...toRecord(created),
      mappingStatus,
      sessionCreated: true,
      writesPerformed: false,
      nextRecommendedAction: 'Run prepare-and-dry-run for the created session.',
    });
  }

  async assertMappingsReadyOrThrow(
    accountId: string,
    input: FirstRealOrderOperationStartSessionInput,
  ) {
    const mappingStatus = await this.mappingValidation.validateMappings(accountId, {
      magazordOrderId: input.magazordOrderId,
      skus: input.allowedSkus,
    });
    if (!(mappingStatus as { allMapped?: boolean }).allMapped) {
      throw new FirstRealOrderOperationMappingRequiredError();
    }
    return mappingStatus;
  }

  async abort(sessionId: string, input: FirstRealOrderOperationAbortInput) {
    const result = await this.wizardExecution.abort(sessionId, { reason: input.reason });
    return this.safety.sanitizeOutput({
      sessionId,
      result,
      writesPerformed: false,
      nextRecommendedAction: 'Operation aborted. Review the operation report before restarting.',
    });
  }
}

function toRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
