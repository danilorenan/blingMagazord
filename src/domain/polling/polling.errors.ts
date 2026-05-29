import { HttpStatus } from '@nestjs/common';
import { ApplicationError } from '../../common/errors/application-error';

export class PollingDisabledError extends ApplicationError {
  constructor(
    message = 'Magazord order polling is disabled',
    code = 'MAGAZORD_ORDER_POLLING_DISABLED',
  ) {
    super(code, message, HttpStatus.FORBIDDEN);
  }
}

export class PollingAccountNotAllowedError extends ApplicationError {
  constructor(
    message = 'Integration account is not allowed for Magazord order polling',
    code = 'MAGAZORD_ORDER_POLLING_ACCOUNT_NOT_ALLOWED',
  ) {
    super(code, message, HttpStatus.FORBIDDEN);
  }
}

export class PollingScheduleDisabledError extends ApplicationError {
  constructor(
    message = 'Magazord order polling schedule is disabled',
    code = 'MAGAZORD_ORDER_POLLING_SCHEDULE_DISABLED',
  ) {
    super(code, message, HttpStatus.FORBIDDEN);
  }
}

export class PollingRunNotFoundError extends ApplicationError {
  constructor() {
    super('POLLING_RUN_NOT_FOUND', 'Polling run not found', HttpStatus.NOT_FOUND);
  }
}

export class PollingInputValidationError extends ApplicationError {
  constructor(message = 'Invalid polling input') {
    super('POLLING_INPUT_VALIDATION_ERROR', message, HttpStatus.BAD_REQUEST);
  }
}
