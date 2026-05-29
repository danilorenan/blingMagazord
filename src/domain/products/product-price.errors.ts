import { HttpStatus } from '@nestjs/common';
import { ApplicationError } from '../../common/errors/application-error';

export class ProductPriceMissingError extends ApplicationError {
  constructor() {
    super('PRODUCT_PRICE_MISSING', 'Product price is required', HttpStatus.BAD_REQUEST);
  }
}

export class ProductPriceDataValidationError extends ApplicationError {
  constructor(message: string) {
    super('PRODUCT_PRICE_DATA_VALIDATION_ERROR', message, HttpStatus.BAD_REQUEST);
  }
}

export class ProductPriceMappingNotFoundError extends ApplicationError {
  constructor() {
    super(
      'PRODUCT_PRICE_MAPPING_NOT_FOUND',
      'Product price mapping not found',
      HttpStatus.NOT_FOUND,
    );
  }
}

export class ProductPriceParentNotSyncedError extends ApplicationError {
  constructor() {
    super(
      'PRODUCT_PRICE_PARENT_NOT_SYNCED',
      'Product must be synced to Magazord before price sync',
      HttpStatus.BAD_REQUEST,
    );
  }
}

export class ProductPriceVariationNotSyncedError extends ApplicationError {
  constructor() {
    super(
      'PRODUCT_PRICE_VARIATION_NOT_SYNCED',
      'Variation must be synced to Magazord before price sync',
      HttpStatus.BAD_REQUEST,
    );
  }
}

export class ProductPriceSyncNotReadyError extends ApplicationError {
  constructor(missingRequirements: string[]) {
    super(
      'PRODUCT_PRICE_SYNC_NOT_READY',
      'Product price is not ready for Magazord sync',
      HttpStatus.BAD_REQUEST,
      { missingRequirements },
    );
  }
}

export class ProductPriceExternalSyncError extends ApplicationError {
  constructor(message = 'Product price external sync failed', retryable = true) {
    super(
      retryable ? 'PRODUCT_PRICE_RETRYABLE_ERROR' : 'PRODUCT_PRICE_EXTERNAL_ERROR',
      message,
      retryable ? HttpStatus.SERVICE_UNAVAILABLE : HttpStatus.BAD_GATEWAY,
      { retryable },
    );
  }
}
