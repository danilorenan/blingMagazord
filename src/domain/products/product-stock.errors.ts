import { HttpStatus } from '@nestjs/common';
import { ApplicationError } from '../../common/errors/application-error';

export class ProductStockMissingError extends ApplicationError {
  constructor() {
    super('PRODUCT_STOCK_MISSING', 'Product stock is required', HttpStatus.BAD_REQUEST);
  }
}

export class ProductStockDataValidationError extends ApplicationError {
  constructor(message = 'Invalid product stock data') {
    super('PRODUCT_STOCK_DATA_VALIDATION_ERROR', message, HttpStatus.BAD_REQUEST);
  }
}

export class ProductStockMappingNotFoundError extends ApplicationError {
  constructor() {
    super(
      'PRODUCT_STOCK_MAPPING_NOT_FOUND',
      'Product stock mapping not found',
      HttpStatus.NOT_FOUND,
    );
  }
}

export class ProductStockParentNotSyncedError extends ApplicationError {
  constructor() {
    super(
      'PRODUCT_STOCK_PARENT_NOT_SYNCED',
      'Product must be synced to Magazord before stock sync',
      HttpStatus.BAD_REQUEST,
    );
  }
}

export class ProductStockVariationNotSyncedError extends ApplicationError {
  constructor() {
    super(
      'PRODUCT_STOCK_VARIATION_NOT_SYNCED',
      'Variation must be synced to Magazord before stock sync',
      HttpStatus.BAD_REQUEST,
    );
  }
}

export class ProductStockSyncNotReadyError extends ApplicationError {
  constructor(missingRequirements: string[]) {
    super(
      'PRODUCT_STOCK_SYNC_NOT_READY',
      'Product stock is not ready for Magazord sync',
      HttpStatus.BAD_REQUEST,
      { missingRequirements },
    );
  }
}

export class ProductStockExternalSyncError extends ApplicationError {
  constructor(message = 'Product stock external sync failed', retryable = true) {
    super(
      retryable ? 'PRODUCT_STOCK_RETRYABLE_ERROR' : 'PRODUCT_STOCK_EXTERNAL_ERROR',
      message,
      retryable ? HttpStatus.SERVICE_UNAVAILABLE : HttpStatus.BAD_GATEWAY,
      { retryable },
    );
  }
}
