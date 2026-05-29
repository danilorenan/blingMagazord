import { ApplicationError } from '../common/errors/application-error';

export class FirstRealOrderOperationDisabledError extends ApplicationError {
  constructor() {
    super('FIRST_REAL_ORDER_OPERATION_DISABLED', 'First real order operation is disabled', 403);
  }
}

export class FirstRealOrderOperationReadBlockedError extends ApplicationError {
  constructor() {
    super('FIRST_REAL_ORDER_OPERATION_READ_BLOCKED', 'Real Magazord read is blocked', 403);
  }
}

export class FirstRealOrderOperationMappingRequiredError extends ApplicationError {
  constructor() {
    super(
      'FIRST_REAL_ORDER_OPERATION_MAPPING_REQUIRED',
      'All SKUs must have ProductMapping or ProductVariationMapping before this operation',
      400,
    );
  }
}

export class FirstRealOrderOperationOrderNotAllowedError extends ApplicationError {
  constructor() {
    super('FIRST_REAL_ORDER_OPERATION_ORDER_NOT_ALLOWED', 'Magazord order is not allowlisted', 403);
  }
}

export class FirstRealOrderOperationSkuNotAllowedError extends ApplicationError {
  constructor(sku?: string) {
    super(
      'FIRST_REAL_ORDER_OPERATION_SKU_NOT_ALLOWED',
      `SKU is not allowlisted${sku ? `: ${sku}` : ''}`,
      403,
    );
  }
}

export class FirstRealOrderOperationBlingWriteBlockedError extends ApplicationError {
  constructor() {
    super('FIRST_REAL_ORDER_OPERATION_BLING_WRITE_BLOCKED', 'Bling write is blocked', 403);
  }
}

export class FirstRealOrderOperationUnsafePayloadError extends ApplicationError {
  constructor() {
    super(
      'FIRST_REAL_ORDER_OPERATION_UNSAFE_PAYLOAD',
      'First real order operation payload is unsafe',
      400,
    );
  }
}

export class FirstRealOrderOperationSessionNotFoundError extends ApplicationError {
  constructor() {
    super('FIRST_REAL_ORDER_OPERATION_SESSION_NOT_FOUND', 'Wizard session not found', 404);
  }
}

export class FirstRealOrderOperationInvalidStateError extends ApplicationError {
  constructor(message = 'First real order operation is not in the required state') {
    super('FIRST_REAL_ORDER_OPERATION_INVALID_STATE', message, 400);
  }
}

export class FirstRealOrderOperationBulkBlockedError extends ApplicationError {
  constructor() {
    super('FIRST_REAL_ORDER_OPERATION_BULK_BLOCKED', 'Bulk operation is blocked', 400);
  }
}
