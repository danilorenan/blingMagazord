import { HttpStatus } from '@nestjs/common';
import { ApplicationError } from '../../../common/errors/application-error';

export class MagazordRealSyncDisabledError extends ApplicationError {
  constructor() {
    super(
      'MAGAZORD_REAL_SYNC_DISABLED',
      'Real Magazord sync is disabled by feature flag',
      HttpStatus.FORBIDDEN,
    );
  }
}

export class MagazordRealSyncSkuNotAllowedError extends ApplicationError {
  constructor(sku: string) {
    super(
      'MAGAZORD_REAL_SYNC_SKU_NOT_ALLOWED',
      'SKU is not allowlisted for real Magazord sync',
      HttpStatus.FORBIDDEN,
      { sku },
    );
  }
}

export class MagazordRealSyncAccountNotAllowedError extends ApplicationError {
  constructor(slug: string) {
    super(
      'MAGAZORD_REAL_SYNC_ACCOUNT_NOT_ALLOWED',
      'Integration account is not allowlisted for real Magazord sync',
      HttpStatus.FORBIDDEN,
      { slug },
    );
  }
}

export class MagazordRealWriteConfirmationRequiredError extends ApplicationError {
  constructor() {
    super(
      'MAGAZORD_REAL_WRITE_CONFIRMATION_REQUIRED',
      'Explicit confirmation is required for real Magazord writes',
      HttpStatus.BAD_REQUEST,
    );
  }
}

export class MagazordHomologationNotReadyError extends ApplicationError {
  constructor(blockers: string[]) {
    super(
      'MAGAZORD_HOMOLOGATION_NOT_READY',
      'Magazord homologation is not ready for real write',
      HttpStatus.BAD_REQUEST,
      { blockers },
    );
  }
}

export class MagazordHomologationPathValidationError extends ApplicationError {
  constructor(message = 'Magazord homologation path validation failed') {
    super('MAGAZORD_HOMOLOGATION_PATH_VALIDATION_ERROR', message, HttpStatus.BAD_REQUEST);
  }
}

export class MagazordRealSyncBlockedError extends ApplicationError {
  constructor(blockers: string[]) {
    super('MAGAZORD_REAL_SYNC_BLOCKED', 'Real Magazord sync is blocked', HttpStatus.FORBIDDEN, {
      blockers,
    });
  }
}
