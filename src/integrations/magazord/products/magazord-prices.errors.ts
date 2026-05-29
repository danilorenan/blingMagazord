import { HttpStatus } from '@nestjs/common';
import { ApplicationError } from '../../../common/errors/application-error';

export class MagazordPriceValidationError extends ApplicationError {
  constructor() {
    super(
      'MAGAZORD_PRICE_VALIDATION_ERROR',
      'Magazord price payload rejected',
      HttpStatus.BAD_REQUEST,
    );
  }
}

export class MagazordPriceNotFoundError extends ApplicationError {
  constructor() {
    super('MAGAZORD_PRICE_NOT_FOUND', 'Magazord price resource not found', HttpStatus.NOT_FOUND);
  }
}

export class MagazordPriceApiError extends ApplicationError {
  constructor(retryable = true) {
    super(
      retryable ? 'MAGAZORD_PRICE_RETRYABLE_ERROR' : 'MAGAZORD_PRICE_API_ERROR',
      'Magazord price request failed',
      retryable ? HttpStatus.SERVICE_UNAVAILABLE : HttpStatus.BAD_GATEWAY,
      { retryable },
    );
  }
}
