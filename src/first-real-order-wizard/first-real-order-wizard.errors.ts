import { ApplicationError } from '../common/errors/application-error';

export class FirstRealOrderWizardDisabledError extends ApplicationError {
  constructor() {
    super('FIRST_REAL_ORDER_WIZARD_DISABLED', 'First real order wizard is disabled', 403);
  }
}

export class FirstRealOrderWizardSessionNotFoundError extends ApplicationError {
  constructor() {
    super('FIRST_REAL_ORDER_WIZARD_SESSION_NOT_FOUND', 'Wizard session not found', 404);
  }
}

export class FirstRealOrderWizardInvalidStateError extends ApplicationError {
  constructor(message = 'Wizard session state does not allow this operation') {
    super('FIRST_REAL_ORDER_WIZARD_INVALID_STATE', message, 409);
  }
}

export class FirstRealOrderWizardOrderNotAllowedError extends ApplicationError {
  constructor() {
    super('FIRST_REAL_ORDER_WIZARD_ORDER_NOT_ALLOWED', 'Magazord order is not allowlisted', 403);
  }
}

export class FirstRealOrderWizardSkuNotAllowedError extends ApplicationError {
  constructor(sku?: string) {
    super(
      'FIRST_REAL_ORDER_WIZARD_SKU_NOT_ALLOWED',
      `SKU is not allowlisted${sku ? `: ${sku}` : ''}`,
      403,
    );
  }
}

export class FirstRealOrderWizardMappingRequiredError extends ApplicationError {
  constructor() {
    super('FIRST_REAL_ORDER_WIZARD_MAPPING_REQUIRED', 'SKU mapping is required', 400);
  }
}

export class FirstRealOrderWizardDryRunRequiredError extends ApplicationError {
  constructor() {
    super('FIRST_REAL_ORDER_WIZARD_DRY_RUN_REQUIRED', 'Dry-run is required first', 400);
  }
}

export class FirstRealOrderWizardPromotionRequiredError extends ApplicationError {
  constructor() {
    super(
      'FIRST_REAL_ORDER_WIZARD_PROMOTION_REQUIRED',
      'REAL_CONTROLLED promotion is required',
      400,
    );
  }
}

export class FirstRealOrderWizardRealExecutionBlockedError extends ApplicationError {
  constructor() {
    super('FIRST_REAL_ORDER_WIZARD_REAL_EXECUTION_BLOCKED', 'Real execution is blocked', 403);
  }
}

export class FirstRealOrderWizardConfirmationRequiredError extends ApplicationError {
  constructor() {
    super('FIRST_REAL_ORDER_WIZARD_CONFIRMATION_REQUIRED', 'Confirmation is required', 400);
  }
}

export class FirstRealOrderWizardManualVerificationRequiredError extends ApplicationError {
  constructor() {
    super(
      'FIRST_REAL_ORDER_WIZARD_MANUAL_VERIFICATION_REQUIRED',
      'Manual verification is required',
      400,
    );
  }
}

export class FirstRealOrderWizardUnsafePayloadError extends ApplicationError {
  constructor() {
    super('FIRST_REAL_ORDER_WIZARD_UNSAFE_PAYLOAD', 'Wizard payload is unsafe', 400);
  }
}

export class FirstRealOrderWizardBulkBlockedError extends ApplicationError {
  constructor() {
    super('FIRST_REAL_ORDER_WIZARD_BULK_BLOCKED', 'Bulk wizard operation is blocked', 400);
  }
}
