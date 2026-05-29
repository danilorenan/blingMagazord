import { ApplicationError } from '../common/errors/application-error';

export class RealPilotAssistantDisabledError extends ApplicationError {
  constructor() {
    super('REAL_PILOT_ASSISTANT_DISABLED', 'Real pilot assistant is disabled', 403);
  }
}

export class RealPilotAssistantRealExecutionBlockedError extends ApplicationError {
  constructor() {
    super(
      'REAL_PILOT_ASSISTANT_REAL_EXECUTION_BLOCKED',
      'Real execution is blocked by the assistant',
      403,
    );
  }
}

export class RealPilotAssistantInvalidModeError extends ApplicationError {
  constructor() {
    super(
      'REAL_PILOT_ASSISTANT_INVALID_MODE',
      'Only DRY_RUN_ONLY mode is allowed in the assistant',
      400,
    );
  }
}

export class RealPilotAssistantUnsafeStepError extends ApplicationError {
  constructor(stepKey?: string) {
    super(
      'REAL_PILOT_ASSISTANT_UNSAFE_STEP',
      `Step ${stepKey ?? 'unknown'} is not allowed in dry-run assistant sequence`,
      403,
    );
  }
}

export class RealPilotAssistantSetupNotReadyError extends ApplicationError {
  constructor(blockers: string[]) {
    super(
      'REAL_PILOT_ASSISTANT_SETUP_NOT_READY',
      `Pilot assistant setup is not ready: ${blockers.join(', ')}`,
      400,
    );
  }
}

export class RealPilotAssistantLimitExceededError extends ApplicationError {
  constructor() {
    super('REAL_PILOT_ASSISTANT_LIMIT_EXCEEDED', 'Pilot assistant limits were exceeded', 400);
  }
}

export class RealPilotAssistantRunNotFoundError extends ApplicationError {
  constructor() {
    super('REAL_PILOT_ASSISTANT_RUN_NOT_FOUND', 'Pilot run not found', 404);
  }
}
