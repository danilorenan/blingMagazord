import { ApplicationError } from '../common/errors/application-error';

export class FirstRealOrderPrepDisabledError extends ApplicationError {
  constructor() {
    super('FIRST_REAL_ORDER_PREP_DISABLED', 'First real order preparation is disabled', 403);
  }
}

export class FirstRealOrderPrepReadBlockedError extends ApplicationError {
  constructor() {
    super('FIRST_REAL_ORDER_PREP_READ_BLOCKED', 'Real Magazord order read is blocked', 403);
  }
}

export class FirstRealOrderPrepAccountNotAllowedError extends ApplicationError {
  constructor() {
    super('FIRST_REAL_ORDER_PREP_ACCOUNT_NOT_ALLOWED', 'Account is not allowlisted', 403);
  }
}

export class FirstRealOrderPrepOrderNotAllowedError extends ApplicationError {
  constructor() {
    super('FIRST_REAL_ORDER_PREP_ORDER_NOT_ALLOWED', 'Magazord order is not allowlisted', 403);
  }
}

export class FirstRealOrderPrepSkuNotAllowedError extends ApplicationError {
  constructor(sku?: string) {
    super(
      'FIRST_REAL_ORDER_PREP_SKU_NOT_ALLOWED',
      `SKU is not allowlisted${sku ? `: ${sku}` : ''}`,
      403,
    );
  }
}

export class FirstRealOrderPrepMappingRequiredError extends ApplicationError {
  constructor() {
    super(
      'FIRST_REAL_ORDER_PREP_MAPPING_REQUIRED',
      'ProductMapping or ProductVariationMapping is required before preparation',
      400,
    );
  }
}

export class FirstRealOrderPrepUnsafePayloadError extends ApplicationError {
  constructor() {
    super('FIRST_REAL_ORDER_PREP_UNSAFE_PAYLOAD', 'First real order prep payload is unsafe', 400);
  }
}

export class FirstRealOrderPrepBlingWriteBlockedError extends ApplicationError {
  constructor() {
    super('FIRST_REAL_ORDER_PREP_BLING_WRITE_BLOCKED', 'Bling write is blocked in prep', 403);
  }
}

export class FirstRealOrderPrepBulkBlockedError extends ApplicationError {
  constructor() {
    super('FIRST_REAL_ORDER_PREP_BULK_BLOCKED', 'Bulk first order preparation is blocked', 400);
  }
}

export class FirstRealOrderPrepSessionNotFoundError extends ApplicationError {
  constructor() {
    super('FIRST_REAL_ORDER_PREP_SESSION_NOT_FOUND', 'Wizard session not found', 404);
  }
}

export class FirstRealOrderPrepInvalidStateError extends ApplicationError {
  constructor(message = 'First real order prep session is not in the required state') {
    super('FIRST_REAL_ORDER_PREP_INVALID_STATE', message, 400);
  }
}
