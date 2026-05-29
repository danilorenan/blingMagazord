import { HttpStatus } from '@nestjs/common';
import { ApplicationError } from '../../../common/errors/application-error';

export class BlingRealReadDisabledError extends ApplicationError {
  constructor() {
    super('BLING_REAL_READ_DISABLED', 'Real Bling read is disabled', HttpStatus.FORBIDDEN);
  }
}

export class BlingRealSyncDisabledError extends ApplicationError {
  constructor() {
    super('BLING_REAL_SYNC_DISABLED', 'Real Bling sync is disabled', HttpStatus.FORBIDDEN);
  }
}

export class BlingRealSyncOrderNotAllowedError extends ApplicationError {
  constructor(orderId?: string) {
    super(
      'BLING_REAL_SYNC_ORDER_NOT_ALLOWED',
      'Order is not allowlisted for real Bling sync',
      HttpStatus.FORBIDDEN,
      { orderId },
    );
  }
}

export class BlingRealSyncSkuNotAllowedError extends ApplicationError {
  constructor(sku?: string) {
    super(
      'BLING_REAL_SYNC_SKU_NOT_ALLOWED',
      'SKU is not allowlisted for real Bling sync',
      HttpStatus.FORBIDDEN,
      { sku },
    );
  }
}

export class BlingRealOperationAccountNotAllowedError extends ApplicationError {
  constructor(slug?: string) {
    super(
      'BLING_REAL_OPERATION_ACCOUNT_NOT_ALLOWED',
      'Integration account is not allowlisted for real Bling operation',
      HttpStatus.FORBIDDEN,
      { slug },
    );
  }
}

export class BlingRealWriteConfirmationRequiredError extends ApplicationError {
  constructor() {
    super(
      'BLING_REAL_WRITE_CONFIRMATION_REQUIRED',
      'Explicit confirmation is required for real Bling writes',
      HttpStatus.BAD_REQUEST,
    );
  }
}

export class BlingOAuthNotReadyError extends ApplicationError {
  constructor(blockers: string[] = ['BLING_OAUTH_NOT_READY']) {
    super('BLING_OAUTH_NOT_READY', 'Bling OAuth is not ready', HttpStatus.BAD_REQUEST, {
      blockers,
    });
  }
}

export class BlingHomologationNotReadyError extends ApplicationError {
  constructor(blockers: string[]) {
    super(
      'BLING_HOMOLOGATION_NOT_READY',
      'Bling homologation preflight is not ready',
      HttpStatus.BAD_REQUEST,
      { blockers },
    );
  }
}

export class BlingRealOperationBlockedError extends ApplicationError {
  constructor(blockers: string[]) {
    super(
      'BLING_REAL_OPERATION_BLOCKED',
      'Real Bling operation blocked by guard',
      HttpStatus.FORBIDDEN,
      { blockers },
    );
  }
}
