import { HttpStatus } from '@nestjs/common';
import { ApplicationError } from '../../common/errors/application-error';

export class ProductVariationSkuMissingError extends ApplicationError {
  constructor() {
    super(
      'PRODUCT_VARIATION_SKU_MISSING',
      'Product variation SKU is required',
      HttpStatus.BAD_REQUEST,
    );
  }
}

export class ProductVariationDataValidationError extends ApplicationError {
  constructor(message: string) {
    super('PRODUCT_VARIATION_DATA_VALIDATION_ERROR', message, HttpStatus.BAD_REQUEST);
  }
}

export class ProductVariationParentNotFoundError extends ApplicationError {
  constructor() {
    super(
      'PRODUCT_VARIATION_PARENT_NOT_FOUND',
      'Product parent mapping not found',
      HttpStatus.NOT_FOUND,
    );
  }
}

export class ProductVariationParentNotSyncedError extends ApplicationError {
  constructor() {
    super(
      'PRODUCT_VARIATION_PARENT_NOT_SYNCED',
      'Parent product must be synced to Magazord before variation sync',
      HttpStatus.BAD_REQUEST,
    );
  }
}

export class ProductVariationMappingConflictError extends ApplicationError {
  constructor() {
    super(
      'PRODUCT_VARIATION_MAPPING_CONFLICT',
      'Variation SKU is already mapped to another Bling variation',
      HttpStatus.CONFLICT,
    );
  }
}

export class ProductVariationSyncNotReadyError extends ApplicationError {
  constructor(missingRequirements: string[]) {
    super(
      'PRODUCT_VARIATION_SYNC_NOT_READY',
      'Product variation is not ready for Magazord sync',
      HttpStatus.BAD_REQUEST,
      { missingRequirements },
    );
  }
}

export class ProductVariationExternalSyncError extends ApplicationError {
  constructor(message = 'Product variation external sync failed', retryable = true) {
    super(
      retryable ? 'PRODUCT_VARIATION_RETRYABLE_ERROR' : 'PRODUCT_VARIATION_EXTERNAL_ERROR',
      message,
      retryable ? HttpStatus.SERVICE_UNAVAILABLE : HttpStatus.BAD_GATEWAY,
      { retryable },
    );
  }
}

export class ProductManualMappingParentNotFoundError extends ApplicationError {
  constructor() {
    super(
      'PRODUCT_MANUAL_MAPPING_PARENT_NOT_FOUND',
      'Parent product mapping is required before manual variation mapping',
      HttpStatus.NOT_FOUND,
    );
  }
}
