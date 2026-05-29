import { HttpStatus } from '@nestjs/common';
import { ApplicationError } from '../common/errors/application-error';

export class ReconciliationDisabledError extends ApplicationError {
  constructor() {
    super('RECONCILIATION_DISABLED', 'Reconciliation endpoints are disabled', HttpStatus.NOT_FOUND);
  }
}

export class ReconciliationFindingNotFoundError extends ApplicationError {
  constructor() {
    super(
      'RECONCILIATION_FINDING_NOT_FOUND',
      'Reconciliation finding not found',
      HttpStatus.NOT_FOUND,
    );
  }
}

export class ReconciliationActionNotAllowedError extends ApplicationError {
  constructor(message = 'Reconciliation action is not allowed') {
    super('RECONCILIATION_ACTION_NOT_ALLOWED', message, HttpStatus.FORBIDDEN);
  }
}

export class ReconciliationConfirmationRequiredError extends ApplicationError {
  constructor() {
    super(
      'RECONCILIATION_CONFIRMATION_REQUIRED',
      'Repair action requires explicit confirmation',
      HttpStatus.BAD_REQUEST,
    );
  }
}

export class ReconciliationActionNotSupportedError extends ApplicationError {
  constructor() {
    super(
      'RECONCILIATION_ACTION_NOT_SUPPORTED',
      'Reconciliation action is not supported',
      HttpStatus.BAD_REQUEST,
    );
  }
}

export class ReconciliationStaleFindingError extends ApplicationError {
  constructor() {
    super(
      'RECONCILIATION_STALE_FINDING',
      'Finding no longer exists in the current state',
      HttpStatus.CONFLICT,
    );
  }
}

export class ReconciliationQueryError extends ApplicationError {
  constructor() {
    super(
      'RECONCILIATION_QUERY_ERROR',
      'Unable to build reconciliation report',
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
  }
}
