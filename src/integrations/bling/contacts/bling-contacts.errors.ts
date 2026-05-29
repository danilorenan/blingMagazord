import { HttpStatus } from '@nestjs/common';
import { ApplicationError } from '../../../common/errors/application-error';

export class BlingContactValidationError extends ApplicationError {
  constructor(message = 'Bling contact validation failed', details?: unknown) {
    super('BLING_CONTACT_PAYLOAD_VALIDATION_ERROR', message, HttpStatus.BAD_REQUEST, details);
  }
}

export class BlingContactConflictError extends ApplicationError {
  constructor() {
    super('BLING_CONTACT_CONFLICT', 'Bling contact conflict', HttpStatus.CONFLICT);
  }
}

export class BlingContactApiError extends ApplicationError {
  constructor(
    message = 'Bling contact request failed',
    public readonly retryable = true,
  ) {
    super(
      'BLING_CONTACT_API_ERROR',
      message,
      retryable ? HttpStatus.SERVICE_UNAVAILABLE : HttpStatus.BAD_GATEWAY,
    );
  }
}
