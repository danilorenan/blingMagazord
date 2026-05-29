import { HttpStatus } from '@nestjs/common';
import { ApplicationError } from '../../../common/errors/application-error';

export class MagazordImageNotFoundError extends ApplicationError {
  constructor() {
    super('MAGAZORD_IMAGE_NOT_FOUND', 'Magazord image not found', HttpStatus.NOT_FOUND);
  }
}

export class MagazordImageConflictError extends ApplicationError {
  constructor() {
    super('MAGAZORD_IMAGE_CONFLICT', 'Magazord image conflict', HttpStatus.CONFLICT);
  }
}

export class MagazordImageValidationError extends ApplicationError {
  constructor() {
    super(
      'MAGAZORD_IMAGE_VALIDATION_ERROR',
      'Magazord image payload rejected',
      HttpStatus.BAD_REQUEST,
    );
  }
}

export class MagazordImageExternalError extends ApplicationError {
  constructor(retryable = true) {
    super(
      retryable ? 'MAGAZORD_IMAGE_RETRYABLE_ERROR' : 'MAGAZORD_IMAGE_EXTERNAL_ERROR',
      'Magazord image request failed',
      retryable ? HttpStatus.SERVICE_UNAVAILABLE : HttpStatus.BAD_GATEWAY,
      { retryable },
    );
  }
}
