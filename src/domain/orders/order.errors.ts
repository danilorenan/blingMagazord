import { HttpStatus } from '@nestjs/common';
import { ApplicationError } from '../../common/errors/application-error';

export class OrderDataValidationError extends ApplicationError {
  constructor(message = 'Order data is invalid') {
    super('ORDER_DATA_VALIDATION_ERROR', message, HttpStatus.BAD_REQUEST);
  }
}

export class OrderMappingConflictError extends ApplicationError {
  constructor() {
    super('ORDER_MAPPING_CONFLICT', 'Order mapping conflict', HttpStatus.CONFLICT);
  }
}

export class OrderNotFoundError extends ApplicationError {
  constructor() {
    super('ORDER_NOT_FOUND', 'Order mapping not found', HttpStatus.NOT_FOUND);
  }
}

export class OrderItemSkuMissingError extends ApplicationError {
  constructor() {
    super('ORDER_ITEM_SKU_MISSING', 'Order item SKU is required', HttpStatus.BAD_REQUEST);
  }
}

export class OrderItemProductMappingMissingError extends ApplicationError {
  constructor(sku: string) {
    super(
      'ORDER_ITEM_PRODUCT_MAPPING_MISSING',
      'Order item product mapping is missing',
      HttpStatus.BAD_REQUEST,
      { sku },
    );
  }
}

export class OrderPreparationError extends ApplicationError {
  constructor(message = 'Order preparation failed') {
    super('ORDER_PREPARATION_ERROR', message, HttpStatus.BAD_REQUEST);
  }
}

export class OrderBlingSyncNotReadyError extends ApplicationError {
  constructor(blockers: string[]) {
    super(
      'ORDER_BLING_SYNC_NOT_READY',
      'Order is not ready for Bling sync',
      HttpStatus.BAD_REQUEST,
      {
        blockers,
      },
    );
  }
}

export class OrderBlingPayloadValidationError extends ApplicationError {
  constructor(message = 'Order Bling payload validation failed', details?: unknown) {
    super('ORDER_BLING_PAYLOAD_VALIDATION_ERROR', message, HttpStatus.BAD_REQUEST, details);
  }
}

export class OrderBlingAlreadySyncedError extends ApplicationError {
  constructor() {
    super('ORDER_BLING_ALREADY_SYNCED', 'Order already synced to Bling', HttpStatus.CONFLICT);
  }
}

export class OrderBlingSyncConflictError extends ApplicationError {
  constructor() {
    super('ORDER_BLING_SYNC_CONFLICT', 'Order Bling sync conflict', HttpStatus.CONFLICT);
  }
}

export class OrderBlingExternalSyncError extends ApplicationError {
  constructor(
    message = 'Order Bling external sync failed',
    public readonly retryable = true,
  ) {
    super(
      'ORDER_BLING_EXTERNAL_SYNC_ERROR',
      message,
      retryable ? HttpStatus.SERVICE_UNAVAILABLE : HttpStatus.BAD_GATEWAY,
    );
  }
}

export class BlingOrderUpdateNotSupportedError extends ApplicationError {
  constructor() {
    super(
      'BLING_ORDER_UPDATE_NOT_SUPPORTED',
      'Updating an existing Bling order is not supported in this stage',
      HttpStatus.BAD_REQUEST,
    );
  }
}
