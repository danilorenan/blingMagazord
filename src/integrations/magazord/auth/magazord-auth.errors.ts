import { HttpStatus } from '@nestjs/common';
import { DomainError } from '../../../common/errors/domain-errors';

export class MagazordAuthNotConfiguredError extends DomainError {
  constructor(message = 'Magazord API credentials are not configured') {
    super('MAGAZORD_AUTH_NOT_CONFIGURED', message, HttpStatus.BAD_REQUEST);
  }
}

export class MagazordInvalidBaseUrlError extends DomainError {
  constructor(message = 'Magazord base URL is invalid') {
    super('MAGAZORD_INVALID_BASE_URL', message, HttpStatus.BAD_REQUEST);
  }
}

export class MagazordConnectionTestError extends DomainError {
  constructor(
    message = 'Magazord connection test failed',
    status = HttpStatus.SERVICE_UNAVAILABLE,
  ) {
    super('MAGAZORD_CONNECTION_TEST_FAILED', message, status);
  }
}

export class MagazordUnauthorizedError extends DomainError {
  constructor() {
    super('MAGAZORD_UNAUTHORIZED', 'Magazord credentials were rejected', HttpStatus.UNAUTHORIZED);
  }
}

export class MagazordForbiddenError extends DomainError {
  constructor() {
    super('MAGAZORD_FORBIDDEN', 'Magazord access is forbidden', HttpStatus.FORBIDDEN);
  }
}

export class MagazordEndpointNotFoundError extends DomainError {
  constructor() {
    super(
      'MAGAZORD_ENDPOINT_NOT_FOUND',
      'Magazord test endpoint was not found; adjust MAGAZORD_TEST_CONNECTION_PATH',
      HttpStatus.NOT_FOUND,
    );
  }
}

export class MagazordApiError extends DomainError {
  constructor(message = 'Magazord API returned an error') {
    super('MAGAZORD_API_ERROR', message, HttpStatus.BAD_GATEWAY);
  }
}

export class MagazordUnsupportedAuthStrategyError extends DomainError {
  constructor() {
    super(
      'MAGAZORD_UNSUPPORTED_AUTH_STRATEGY',
      'Magazord auth strategy is not supported yet',
      HttpStatus.BAD_REQUEST,
    );
  }
}

export class MagazordMissingSecretError extends DomainError {
  constructor() {
    super(
      'MAGAZORD_SECRET_MISSING',
      'Magazord API secret is required for this auth strategy',
      HttpStatus.BAD_REQUEST,
    );
  }
}
