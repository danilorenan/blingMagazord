import { HttpStatus } from '@nestjs/common';
import { ApplicationError } from '../../../common/errors/application-error';

export class BlingOrderValidationError extends ApplicationError {
  constructor(message = 'Bling order validation failed', details?: unknown) {
    super('BLING_ORDER_VALIDATION_ERROR', message, HttpStatus.BAD_REQUEST, details);
  }
}

export class BlingOrderNotFoundError extends ApplicationError {
  constructor() {
    super('BLING_ORDER_NOT_FOUND', 'Bling order not found', HttpStatus.NOT_FOUND);
  }
}

export class BlingOrderConflictError extends ApplicationError {
  constructor() {
    super('BLING_ORDER_CONFLICT', 'Bling order conflict', HttpStatus.CONFLICT);
  }
}

export class BlingOrderApiError extends ApplicationError {
  constructor(
    message = 'Bling order request failed',
    public readonly retryable = true,
  ) {
    super(
      'BLING_ORDER_API_ERROR',
      message,
      retryable ? HttpStatus.SERVICE_UNAVAILABLE : HttpStatus.BAD_GATEWAY,
    );
  }
}

export class BlingOrderProviderSuccessIdMissingError extends ApplicationError {
  constructor(details?: unknown) {
    super(
      'BLING_ORDER_PROVIDER_SUCCESS_ID_MISSING',
      'Bling order provider success response did not include an order id',
      HttpStatus.BAD_GATEWAY,
      details,
    );
  }
}
