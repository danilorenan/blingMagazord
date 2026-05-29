export class BlingInvoicePollingError extends Error {
  constructor(message = 'Bling invoice polling failed') {
    super(message);
    this.name = 'BlingInvoicePollingError';
  }
}
