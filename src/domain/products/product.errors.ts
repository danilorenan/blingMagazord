import { HttpStatus } from '@nestjs/common';
import { ApplicationError } from '../../common/errors/application-error';

export class BlingProductDataValidationError extends ApplicationError {
  constructor(message: string, details?: unknown) {
    super('BLING_PRODUCT_DATA_VALIDATION_ERROR', message, HttpStatus.BAD_REQUEST, details);
  }
}

export class BlingProductSkuMissingError extends BlingProductDataValidationError {
  constructor() {
    super('Product SKU is required');
  }
}

export class BlingProductNameMissingError extends BlingProductDataValidationError {
  constructor() {
    super('Product name is required');
  }
}

export class BlingProductMappingConflictError extends ApplicationError {
  constructor() {
    super(
      'BLING_PRODUCT_MAPPING_CONFLICT',
      'Product SKU is already linked to a different Bling product',
      HttpStatus.CONFLICT,
    );
  }
}

export class BlingProductNotFoundError extends ApplicationError {
  constructor() {
    super('BLING_PRODUCT_NOT_FOUND', 'Bling product not found', HttpStatus.NOT_FOUND);
  }
}

export class BlingProductApiError extends ApplicationError {
  constructor(message = 'Bling product API request failed') {
    super('BLING_PRODUCT_API_ERROR', message, HttpStatus.BAD_GATEWAY);
  }
}

export class BlingProductPreparationError extends ApplicationError {
  constructor(message = 'Unable to prepare Bling product') {
    super('BLING_PRODUCT_PREPARATION_ERROR', message, HttpStatus.BAD_REQUEST);
  }
}

export class ProductManualMappingInvalidPayloadError extends ApplicationError {
  constructor(message = 'Manual product mapping payload is invalid') {
    super('PRODUCT_MANUAL_MAPPING_INVALID_PAYLOAD', message, HttpStatus.BAD_REQUEST);
  }
}

export class ProductManualMappingUnsafePayloadError extends ApplicationError {
  constructor() {
    super(
      'PRODUCT_MANUAL_MAPPING_UNSAFE_PAYLOAD',
      'Manual product mapping payload contains unsafe content',
      HttpStatus.BAD_REQUEST,
    );
  }
}
