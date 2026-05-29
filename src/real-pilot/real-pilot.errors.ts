import { ApplicationError } from '../common/errors/application-error';

export class RealPilotDisabledError extends ApplicationError {
  constructor() {
    super('REAL_PILOT_DISABLED', 'Real pilot execution is disabled', 403, false);
  }
}

export class RealPilotRunNotFoundError extends ApplicationError {
  constructor() {
    super('REAL_PILOT_RUN_NOT_FOUND', 'Pilot run not found', 404, false);
  }
}

export class RealPilotStepNotFoundError extends ApplicationError {
  constructor() {
    super('REAL_PILOT_STEP_NOT_FOUND', 'Pilot run step not found', 404, false);
  }
}

export class RealPilotStepOutOfOrderError extends ApplicationError {
  constructor() {
    super('REAL_PILOT_STEP_OUT_OF_ORDER', 'Pilot step cannot be executed out of order', 409, false);
  }
}

export class RealPilotConfirmationRequiredError extends ApplicationError {
  constructor() {
    super('REAL_PILOT_CONFIRMATION_REQUIRED', 'Real pilot confirmation is required', 400, false);
  }
}

export class RealPilotGuardBlockedError extends ApplicationError {
  constructor(blockers: string[]) {
    super(
      'REAL_PILOT_GUARD_BLOCKED',
      `Real pilot guard blocked this action: ${blockers.join(', ')}`,
      403,
      false,
    );
  }
}

export class RealPilotPreflightFailedError extends ApplicationError {
  constructor(blockers: string[]) {
    super(
      'REAL_PILOT_PREFLIGHT_FAILED',
      `Real pilot preflight has blockers: ${blockers.join(', ')}`,
      400,
      false,
    );
  }
}

export class RealPilotDryRunRequiredError extends ApplicationError {
  constructor() {
    super('REAL_PILOT_DRY_RUN_REQUIRED', 'A dry-run must pass before this write step', 400, false);
  }
}

export class RealPilotAlreadyCompletedError extends ApplicationError {
  constructor() {
    super('REAL_PILOT_ALREADY_COMPLETED', 'Pilot run is already completed', 409, false);
  }
}

export class RealPilotAlreadyAbortedError extends ApplicationError {
  constructor() {
    super('REAL_PILOT_ALREADY_ABORTED', 'Pilot run is aborted', 409, false);
  }
}

export class RealPilotActionNotAllowedError extends ApplicationError {
  constructor(message = 'Pilot action is not allowed') {
    super('REAL_PILOT_ACTION_NOT_ALLOWED', message, 403, false);
  }
}

export class RealPilotUnsafePayloadError extends ApplicationError {
  constructor() {
    super('REAL_PILOT_UNSAFE_PAYLOAD', 'Pilot payload contains unsafe content', 400, false);
  }
}
