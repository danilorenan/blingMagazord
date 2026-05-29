import { HttpStatus } from '@nestjs/common';
import { DomainError } from '../../../common/errors/domain-errors';

export class BlingAuthNotConfiguredError extends DomainError {
  constructor() {
    super(
      'BLING_AUTH_NOT_CONFIGURED',
      'Bling OAuth credentials are not configured',
      HttpStatus.BAD_REQUEST,
    );
  }
}

export class BlingOAuthStateInvalidError extends DomainError {
  constructor() {
    super('BLING_OAUTH_STATE_INVALID', 'Bling OAuth state is invalid', HttpStatus.BAD_REQUEST);
  }
}

export class BlingOAuthStateExpiredError extends DomainError {
  constructor() {
    super('BLING_OAUTH_STATE_EXPIRED', 'Bling OAuth state is expired', HttpStatus.BAD_REQUEST);
  }
}

export class BlingOAuthTokenExchangeError extends DomainError {
  constructor() {
    super(
      'BLING_OAUTH_TOKEN_EXCHANGE_FAILED',
      'Bling OAuth token exchange failed',
      HttpStatus.BAD_GATEWAY,
    );
  }
}

export class BlingOAuthRefreshError extends DomainError {
  constructor() {
    super('BLING_OAUTH_REFRESH_FAILED', 'Bling OAuth token refresh failed', HttpStatus.BAD_GATEWAY);
  }
}

export class BlingTokenMissingError extends DomainError {
  constructor() {
    super('BLING_TOKEN_MISSING', 'Bling token is missing', HttpStatus.BAD_REQUEST);
  }
}
