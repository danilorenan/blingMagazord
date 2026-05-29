import { HttpStatus } from '@nestjs/common';
import { ApplicationError } from '../../../common/errors/application-error';

export class MagazordVariationNotFoundError extends ApplicationError {
  constructor() {
    super('MAGAZORD_VARIATION_NOT_FOUND', 'Magazord variation not found', HttpStatus.NOT_FOUND);
  }
}

export class MagazordVariationConflictError extends ApplicationError {
  constructor() {
    super('MAGAZORD_VARIATION_CONFLICT', 'Magazord variation conflict', HttpStatus.CONFLICT);
  }
}

export class MagazordVariationValidationError extends ApplicationError {
  constructor() {
    super(
      'MAGAZORD_VARIATION_VALIDATION_ERROR',
      'Magazord variation payload rejected',
      HttpStatus.BAD_REQUEST,
    );
  }
}

export class MagazordVariationExternalError extends ApplicationError {
  constructor(retryable = true) {
    super(
      retryable ? 'MAGAZORD_VARIATION_RETRYABLE_ERROR' : 'MAGAZORD_VARIATION_EXTERNAL_ERROR',
      'Magazord variation request failed',
      retryable ? HttpStatus.SERVICE_UNAVAILABLE : HttpStatus.BAD_GATEWAY,
      { retryable },
    );
  }
}
