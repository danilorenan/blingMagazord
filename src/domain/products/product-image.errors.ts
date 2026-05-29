import { HttpStatus } from '@nestjs/common';
import { ApplicationError } from '../../common/errors/application-error';

export class ProductImageUrlMissingError extends ApplicationError {
  constructor() {
    super('PRODUCT_IMAGE_URL_MISSING', 'Product image URL is required', HttpStatus.BAD_REQUEST);
  }
}

export class ProductImageInvalidUrlError extends ApplicationError {
  constructor() {
    super('PRODUCT_IMAGE_INVALID_URL', 'Product image URL is invalid', HttpStatus.BAD_REQUEST);
  }
}

export class ProductImageDataValidationError extends ApplicationError {
  constructor(message: string) {
    super('PRODUCT_IMAGE_DATA_VALIDATION_ERROR', message, HttpStatus.BAD_REQUEST);
  }
}

export class ProductImageParentNotFoundError extends ApplicationError {
  constructor() {
    super(
      'PRODUCT_IMAGE_PARENT_NOT_FOUND',
      'Product parent mapping not found',
      HttpStatus.NOT_FOUND,
    );
  }
}

export class ProductImageParentNotSyncedError extends ApplicationError {
  constructor() {
    super(
      'PRODUCT_IMAGE_PARENT_NOT_SYNCED',
      'Parent product must be synced to Magazord before image sync',
      HttpStatus.BAD_REQUEST,
    );
  }
}

export class ProductImageMappingConflictError extends ApplicationError {
  constructor() {
    super(
      'PRODUCT_IMAGE_MAPPING_CONFLICT',
      'Product image URL is already mapped inconsistently',
      HttpStatus.CONFLICT,
    );
  }
}

export class ProductImageSyncNotReadyError extends ApplicationError {
  constructor(missingRequirements: string[]) {
    super(
      'PRODUCT_IMAGE_SYNC_NOT_READY',
      'Product image is not ready for Magazord sync',
      HttpStatus.BAD_REQUEST,
      { missingRequirements },
    );
  }
}

export class ProductImageExternalSyncError extends ApplicationError {
  constructor(message = 'Product image external sync failed', retryable = true) {
    super(
      retryable ? 'PRODUCT_IMAGE_RETRYABLE_ERROR' : 'PRODUCT_IMAGE_EXTERNAL_ERROR',
      message,
      retryable ? HttpStatus.SERVICE_UNAVAILABLE : HttpStatus.BAD_GATEWAY,
      { retryable },
    );
  }
}
