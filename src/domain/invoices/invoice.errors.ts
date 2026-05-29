import { HttpStatus } from '@nestjs/common';
import { ApplicationError } from '../../common/errors/application-error';

export class InvoiceDataValidationError extends ApplicationError {
  constructor(message = 'Invalid invoice data', details?: unknown) {
    super('INVOICE_DATA_VALIDATION_ERROR', message, HttpStatus.BAD_REQUEST, details);
  }
}

export class InvoiceMappingConflictError extends ApplicationError {
  constructor(message = 'Invoice mapping conflict') {
    super('INVOICE_MAPPING_CONFLICT', message, HttpStatus.CONFLICT);
  }
}

export class InvoiceNotFoundError extends ApplicationError {
  constructor(message = 'Invoice not found') {
    super('INVOICE_NOT_FOUND', message, HttpStatus.NOT_FOUND);
  }
}

export class InvoiceXmlMissingError extends InvoiceDataValidationError {
  constructor() {
    super('Invoice XML is missing');
  }
}

export class InvoiceAccessKeyInvalidError extends InvoiceDataValidationError {
  constructor() {
    super('Invoice access key is invalid');
  }
}

export class InvoicePreparationError extends ApplicationError {
  constructor(message = 'Invoice preparation failed', details?: unknown) {
    super('INVOICE_PREPARATION_ERROR', message, HttpStatus.BAD_REQUEST, details);
  }
}

export class InvoiceMagazordSyncNotReadyError extends ApplicationError {
  constructor(blockers: string[]) {
    super(
      'INVOICE_MAGAZORD_SYNC_NOT_READY',
      'Invoice is not ready for Magazord sync',
      HttpStatus.BAD_REQUEST,
      {
        blockers,
      },
    );
  }
}

export class InvoiceMagazordPayloadValidationError extends ApplicationError {
  constructor(message = 'Invalid Magazord invoice payload', details?: unknown) {
    super('INVOICE_MAGAZORD_PAYLOAD_VALIDATION_ERROR', message, HttpStatus.BAD_REQUEST, details);
  }
}

export class InvoiceMagazordAlreadySyncedError extends ApplicationError {
  constructor() {
    super(
      'INVOICE_MAGAZORD_ALREADY_SYNCED',
      'Invoice already synced to Magazord',
      HttpStatus.CONFLICT,
    );
  }
}

export class InvoiceMagazordSyncConflictError extends ApplicationError {
  constructor() {
    super('INVOICE_MAGAZORD_SYNC_CONFLICT', 'Magazord invoice sync conflict', HttpStatus.CONFLICT);
  }
}

export class InvoiceMagazordExternalSyncError extends ApplicationError {
  constructor(message = 'Magazord invoice sync failed', retryable = true) {
    super(
      'INVOICE_MAGAZORD_EXTERNAL_SYNC_ERROR',
      message,
      retryable ? HttpStatus.SERVICE_UNAVAILABLE : HttpStatus.BAD_GATEWAY,
      {
        retryable,
      },
    );
  }
}

export class InvoiceMagazordUpdateNotSupportedError extends ApplicationError {
  constructor() {
    super(
      'INVOICE_UPDATE_NOT_SUPPORTED',
      'Updating an already synced invoice is not supported',
      HttpStatus.BAD_REQUEST,
    );
  }
}

export class FiscalEventDataValidationError extends ApplicationError {
  constructor(message = 'Invalid fiscal event data', details?: unknown) {
    super('FISCAL_EVENT_DATA_VALIDATION_ERROR', message, HttpStatus.BAD_REQUEST, details);
  }
}

export class FiscalEventNotFoundError extends ApplicationError {
  constructor() {
    super('FISCAL_EVENT_NOT_FOUND', 'Fiscal event not found', HttpStatus.NOT_FOUND);
  }
}

export class FiscalEventNotReadyError extends ApplicationError {
  constructor(blockers: string[]) {
    super(
      'FISCAL_EVENT_NOT_READY',
      'Fiscal event is not ready for Magazord sync',
      HttpStatus.BAD_REQUEST,
      { blockers },
    );
  }
}

export class FiscalEventAlreadySyncedError extends ApplicationError {
  constructor() {
    super('FISCAL_EVENT_ALREADY_SYNCED', 'Fiscal event already synced', HttpStatus.CONFLICT);
  }
}

export class FiscalEventMappingConflictError extends ApplicationError {
  constructor() {
    super('FISCAL_EVENT_MAPPING_CONFLICT', 'Fiscal event mapping conflict', HttpStatus.CONFLICT);
  }
}

export class FiscalEventMagazordSyncError extends ApplicationError {
  constructor(message = 'Fiscal event Magazord sync failed', retryable = true) {
    super(
      'FISCAL_EVENT_MAGAZORD_SYNC_ERROR',
      message,
      retryable ? HttpStatus.SERVICE_UNAVAILABLE : HttpStatus.BAD_GATEWAY,
      { retryable },
    );
  }
}
