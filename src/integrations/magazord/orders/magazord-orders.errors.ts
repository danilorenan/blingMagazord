import { HttpStatus } from '@nestjs/common';
import { ApplicationError } from '../../../common/errors/application-error';

export class MagazordOrderApiError extends ApplicationError {
  constructor(retryable = false) {
    super(
      'MAGAZORD_ORDER_API_ERROR',
      'Magazord order API error',
      retryable ? HttpStatus.SERVICE_UNAVAILABLE : HttpStatus.BAD_GATEWAY,
      {
        retryable,
      },
    );
  }
}

export class MagazordOrderNotFoundError extends ApplicationError {
  constructor() {
    super('MAGAZORD_ORDER_NOT_FOUND', 'Magazord order not found', HttpStatus.NOT_FOUND);
  }
}
