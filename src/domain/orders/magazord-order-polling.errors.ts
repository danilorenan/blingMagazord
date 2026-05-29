export class MagazordOrderPollingError extends Error {
  constructor(message = 'Magazord order polling failed') {
    super(message);
    this.name = 'MagazordOrderPollingError';
  }
}
