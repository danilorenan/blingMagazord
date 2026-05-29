import { HttpStatus } from '@nestjs/common';
import { ApplicationError } from '../../../common/errors/application-error';

export class MagazordStockValidationError extends ApplicationError {
  constructor(message = 'Magazord stock payload was rejected') {
    super('MAGAZORD_STOCK_MOVEMENT_PROVIDER_VALIDATION_ERROR', message, HttpStatus.BAD_GATEWAY);
  }
}

export class MagazordStockAuthOrPermissionError extends ApplicationError {
  constructor(message = 'Magazord stock operation is not authorized') {
    super('MAGAZORD_STOCK_MOVEMENT_AUTH_OR_PERMISSION_ERROR', message, HttpStatus.BAD_GATEWAY);
  }
}

export class MagazordStockNotFoundError extends ApplicationError {
  constructor(message = 'Magazord stock was not found') {
    super('MAGAZORD_STOCK_NOT_FOUND', message, HttpStatus.NOT_FOUND);
  }
}

export class MagazordStockApiError extends ApplicationError {
  constructor(retryable = true, message = 'Magazord stock API error') {
    super(
      retryable ? 'MAGAZORD_STOCK_RETRYABLE_ERROR' : 'MAGAZORD_STOCK_API_ERROR',
      message,
      retryable ? HttpStatus.SERVICE_UNAVAILABLE : HttpStatus.BAD_GATEWAY,
      { retryable },
    );
  }
}
