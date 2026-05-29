import { ApplicationError } from '../common/errors/application-error';

export class RealOrderPilotDisabledError extends ApplicationError {
  constructor() {
    super('REAL_ORDER_PILOT_DISABLED', 'Real order pilot is disabled', 403);
  }
}

export class RealOrderPilotReadBlockedError extends ApplicationError {
  constructor() {
    super('REAL_ORDER_PILOT_READ_BLOCKED', 'Real Magazord order read is blocked', 403);
  }
}

export class RealOrderPilotWriteBlockedError extends ApplicationError {
  constructor() {
    super('REAL_ORDER_PILOT_WRITE_BLOCKED', 'Real Bling order write is blocked', 403);
  }
}

export class RealOrderPilotOrderNotAllowedError extends ApplicationError {
  constructor() {
    super('REAL_ORDER_PILOT_ORDER_NOT_ALLOWED', 'Magazord order is not allowlisted', 403);
  }
}

export class RealOrderPilotSkuNotAllowedError extends ApplicationError {
  constructor(sku?: string) {
    super(
      'REAL_ORDER_PILOT_SKU_NOT_ALLOWED',
      `SKU is not allowlisted${sku ? `: ${sku}` : ''}`,
      403,
    );
  }
}

export class RealOrderPilotOrderNotReadyError extends ApplicationError {
  constructor(blockers: string[] = []) {
    super(
      'REAL_ORDER_PILOT_ORDER_NOT_READY',
      `Order is not ready for the real order pilot${blockers.length ? `: ${blockers.join(', ')}` : ''}`,
      400,
    );
  }
}

export class RealOrderPilotDryRunRequiredError extends ApplicationError {
  constructor() {
    super('REAL_ORDER_PILOT_DRY_RUN_REQUIRED', 'A Bling dry-run must be registered first', 400);
  }
}

export class RealOrderPilotConfirmationRequiredError extends ApplicationError {
  constructor() {
    super(
      'REAL_ORDER_PILOT_CONFIRMATION_REQUIRED',
      'Real order pilot confirmation phrase is required',
      400,
    );
  }
}

export class RealOrderPilotWarningAcceptanceRequiredError extends ApplicationError {
  constructor(warnings: string[] = []) {
    super(
      'REAL_ORDER_PILOT_WARNING_ACCEPTANCE_REQUIRED',
      `Explicit warning acceptance is required before real order execution${
        warnings.length ? `: ${warnings.join(', ')}` : ''
      }`,
      400,
    );
  }
}

export class RealOrderPilotBulkBlockedError extends ApplicationError {
  constructor() {
    super('REAL_ORDER_PILOT_BULK_BLOCKED', 'Bulk order pilot execution is blocked', 400);
  }
}

export class RealOrderPilotMappingRequiredError extends ApplicationError {
  constructor() {
    super('REAL_ORDER_PILOT_MAPPING_REQUIRED', 'Product or variation mapping is required', 400);
  }
}

export class RealOrderPilotAlreadySyncedError extends ApplicationError {
  constructor() {
    super('REAL_ORDER_PILOT_ALREADY_SYNCED', 'Order already has a Bling order id', 409);
  }
}

export class RealOrderPilotRunNotFoundError extends ApplicationError {
  constructor() {
    super('REAL_ORDER_PILOT_RUN_NOT_FOUND', 'Pilot run not found', 404);
  }
}

export class RealOrderPilotUnsafePayloadError extends ApplicationError {
  constructor() {
    super('REAL_ORDER_PILOT_UNSAFE_PAYLOAD', 'Real order pilot payload is unsafe', 400);
  }
}

export class RealOrderPilotContactConfirmationRequiredError extends ApplicationError {
  constructor() {
    super(
      'REAL_ORDER_PILOT_CONTACT_CONFIRMATION_REQUIRED',
      'Real Bling contact confirmation phrase is required',
      400,
    );
  }
}

export class RealOrderPilotContactDocumentNotAllowedError extends ApplicationError {
  constructor() {
    super(
      'REAL_ORDER_PILOT_CONTACT_DOCUMENT_NOT_ALLOWED',
      'Customer document is not allowlisted for the real contact pilot',
      403,
    );
  }
}

export class RealOrderPilotContactNotReadyError extends ApplicationError {
  constructor(blockers: string[] = []) {
    super(
      'REAL_ORDER_PILOT_CONTACT_NOT_READY',
      `Bling contact is not ready for controlled creation${
        blockers.length ? `: ${blockers.join(', ')}` : ''
      }`,
      400,
    );
  }
}
