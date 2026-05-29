import { HttpStatus } from '@nestjs/common';
import { ApplicationError } from '../../../common/errors/application-error';

export class BlingInvoiceApiError extends ApplicationError {
  constructor(message = 'Bling invoice request failed', retryable = true) {
    super(
      'BLING_INVOICE_API_ERROR',
      message,
      retryable ? HttpStatus.SERVICE_UNAVAILABLE : HttpStatus.BAD_GATEWAY,
      {
        retryable,
      },
    );
  }
}

export class BlingInvoiceNotFoundError extends ApplicationError {
  constructor() {
    super('BLING_INVOICE_NOT_FOUND', 'Bling invoice not found', HttpStatus.NOT_FOUND);
  }
}

export class BlingInvoiceXmlError extends ApplicationError {
  constructor(message = 'Bling invoice XML request failed', retryable = true) {
    super(
      'BLING_INVOICE_XML_ERROR',
      message,
      retryable ? HttpStatus.SERVICE_UNAVAILABLE : HttpStatus.BAD_GATEWAY,
      {
        retryable,
      },
    );
  }
}
