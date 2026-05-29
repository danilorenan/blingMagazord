import { HttpStatus } from '@nestjs/common';
import { ApplicationError } from '../../../common/errors/application-error';

export class MagazordProductNotFoundError extends ApplicationError {
  constructor(details?: unknown) {
    super(
      'MAGAZORD_PRODUCT_NOT_FOUND',
      'Magazord product not found',
      HttpStatus.NOT_FOUND,
      details,
    );
  }
}

export class MagazordProductConflictError extends ApplicationError {
  constructor(details?: unknown) {
    super('MAGAZORD_PRODUCT_CONFLICT', 'Magazord product conflict', HttpStatus.CONFLICT, details);
  }
}

export class MagazordProductValidationError extends ApplicationError {
  constructor(message = 'Magazord product payload rejected', details?: unknown) {
    super('MAGAZORD_PRODUCT_VALIDATION_ERROR', message, HttpStatus.BAD_REQUEST, details);
  }
}

export class MagazordProductAuthOrPermissionError extends ApplicationError {
  constructor(details?: unknown) {
    super(
      'MAGAZORD_PRODUCT_AUTH_OR_PERMISSION_ERROR',
      'Magazord product request denied by auth or permission',
      HttpStatus.FORBIDDEN,
      { retryable: false, ...(isRecord(details) ? details : { providerDetails: details }) },
    );
  }
}

export class MagazordProductExternalError extends ApplicationError {
  constructor(message = 'Magazord product request failed', retryable = true, details?: unknown) {
    super(
      retryable ? 'MAGAZORD_PRODUCT_RETRYABLE_ERROR' : 'MAGAZORD_PRODUCT_EXTERNAL_ERROR',
      message,
      retryable ? HttpStatus.SERVICE_UNAVAILABLE : HttpStatus.BAD_GATEWAY,
      { retryable, ...(isRecord(details) ? details : { providerDetails: details }) },
    );
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
