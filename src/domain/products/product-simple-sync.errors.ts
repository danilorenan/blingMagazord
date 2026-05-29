import { HttpStatus } from '@nestjs/common';
import { ApplicationError } from '../../common/errors/application-error';

export class ProductSimpleSyncNotReadyError extends ApplicationError {
  constructor(missingRequirements: string[]) {
    super(
      'PRODUCT_SIMPLE_SYNC_NOT_READY',
      'Product is not ready for Magazord simple sync',
      HttpStatus.BAD_REQUEST,
      { missingRequirements },
    );
  }
}

export class ProductSimpleSyncDataError extends ApplicationError {
  constructor(message: string) {
    super('PRODUCT_SIMPLE_SYNC_DATA_ERROR', message, HttpStatus.BAD_REQUEST);
  }
}

export class ProductSimpleSyncConflictError extends ApplicationError {
  constructor(message = 'Product simple sync conflict') {
    super('PRODUCT_SIMPLE_SYNC_CONFLICT', message, HttpStatus.CONFLICT);
  }
}

export class ProductSimpleSyncExternalError extends ApplicationError {
  constructor(message = 'Product simple sync external error', retryable = true) {
    super(
      retryable ? 'PRODUCT_SIMPLE_SYNC_RETRYABLE_ERROR' : 'PRODUCT_SIMPLE_SYNC_EXTERNAL_ERROR',
      message,
      retryable ? HttpStatus.SERVICE_UNAVAILABLE : HttpStatus.BAD_GATEWAY,
      { retryable },
    );
  }
}
