import { HttpStatus } from '@nestjs/common';
import { ApplicationError } from '../../../common/errors/application-error';

export class MagazordFiscalEventValidationError extends ApplicationError {
  constructor(message = 'Invalid Magazord fiscal event payload') {
    super('MAGAZORD_FISCAL_EVENT_VALIDATION_ERROR', message, HttpStatus.BAD_REQUEST);
  }
}

export class MagazordFiscalEventConflictError extends ApplicationError {
  constructor() {
    super('MAGAZORD_FISCAL_EVENT_CONFLICT', 'Magazord fiscal event conflict', HttpStatus.CONFLICT);
  }
}

export class MagazordFiscalEventApiError extends ApplicationError {
  constructor(message = 'Magazord fiscal event request failed', retryable = true) {
    super(
      'MAGAZORD_FISCAL_EVENT_API_ERROR',
      message,
      retryable ? HttpStatus.SERVICE_UNAVAILABLE : HttpStatus.BAD_GATEWAY,
      { retryable },
    );
  }
}
