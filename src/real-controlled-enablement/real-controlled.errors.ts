import { ApplicationError } from '../common/errors/application-error';

export class RealControlledDisabledError extends ApplicationError {
  constructor() {
    super('REAL_CONTROLLED_DISABLED', 'Real controlled enablement is disabled', 403);
  }
}

export class RealControlledPromotionNotAllowedError extends ApplicationError {
  constructor(blockers: string[] = []) {
    super(
      'REAL_CONTROLLED_PROMOTION_NOT_ALLOWED',
      `Real controlled promotion is not allowed${blockers.length > 0 ? `: ${blockers.join(', ')}` : ''}`,
      403,
    );
  }
}

export class RealControlledConfirmationRequiredError extends ApplicationError {
  constructor() {
    super(
      'REAL_CONTROLLED_CONFIRMATION_REQUIRED',
      'Real controlled confirmation phrase is required',
      400,
    );
  }
}

export class RealControlledDryRunRequiredError extends ApplicationError {
  constructor(stepKey?: string) {
    super(
      'REAL_CONTROLLED_DRY_RUN_REQUIRED',
      `Dry-run is required before real controlled execution${stepKey ? ` for ${stepKey}` : ''}`,
      400,
    );
  }
}

export class RealControlledLimitExceededError extends ApplicationError {
  constructor() {
    super('REAL_CONTROLLED_LIMIT_EXCEEDED', 'Real controlled single-entity limit exceeded', 400);
  }
}

export class RealControlledUnsafeStepError extends ApplicationError {
  constructor(stepKey?: string) {
    super(
      'REAL_CONTROLLED_UNSAFE_STEP',
      `Step ${stepKey ?? 'unknown'} is not allowed for real controlled execution`,
      403,
    );
  }
}

export class RealControlledFeatureFlagBlockedError extends ApplicationError {
  constructor(blocker: string) {
    super('REAL_CONTROLLED_FEATURE_FLAG_BLOCKED', blocker, 403);
  }
}

export class RealControlledGuardBlockedError extends ApplicationError {
  constructor(blockers: string[] = []) {
    super(
      'REAL_CONTROLLED_GUARD_BLOCKED',
      `Real controlled guard blocked the operation${blockers.length > 0 ? `: ${blockers.join(', ')}` : ''}`,
      403,
    );
  }
}

export class RealControlledRunNotFoundError extends ApplicationError {
  constructor() {
    super('REAL_CONTROLLED_RUN_NOT_FOUND', 'Pilot run not found', 404);
  }
}

export class RealControlledAlreadyExecutedError extends ApplicationError {
  constructor(stepKey?: string) {
    super(
      'REAL_CONTROLLED_ALREADY_EXECUTED',
      `Real controlled step already executed${stepKey ? `: ${stepKey}` : ''}`,
      409,
    );
  }
}

export class RealControlledBulkExecutionBlockedError extends ApplicationError {
  constructor() {
    super('REAL_CONTROLLED_BULK_EXECUTION_BLOCKED', 'Bulk real execution is blocked', 400);
  }
}
