import { HttpStatus } from '@nestjs/common';
import { ApplicationError } from '../../../common/errors/application-error';

export class MagazordInvoiceValidationError extends ApplicationError {
  constructor(message = 'Invalid Magazord invoice payload') {
    super('MAGAZORD_INVOICE_VALIDATION_ERROR', message, HttpStatus.BAD_REQUEST);
  }
}

export class MagazordInvoiceNotFoundError extends ApplicationError {
  constructor() {
    super('MAGAZORD_INVOICE_NOT_FOUND', 'Magazord invoice not found', HttpStatus.NOT_FOUND);
  }
}

export class MagazordInvoiceConflictError extends ApplicationError {
  constructor() {
    super('MAGAZORD_INVOICE_CONFLICT', 'Magazord invoice conflict', HttpStatus.CONFLICT);
  }
}

export class MagazordInvoiceApiError extends ApplicationError {
  constructor(message = 'Magazord invoice request failed', retryable = true) {
    super(
      'MAGAZORD_INVOICE_API_ERROR',
      message,
      retryable ? HttpStatus.SERVICE_UNAVAILABLE : HttpStatus.BAD_GATEWAY,
      { retryable },
    );
  }
}
