import { HttpStatus } from '@nestjs/common';
import { ApplicationError } from '../../common/errors/application-error';

export class AdminAuthRequiredError extends ApplicationError {
  constructor() {
    super('ADMIN_AUTH_REQUIRED', 'Admin authentication is required', HttpStatus.UNAUTHORIZED);
  }
}

export class AdminAuthInvalidApiKeyError extends ApplicationError {
  constructor() {
    super('ADMIN_AUTH_INVALID_API_KEY', 'Invalid admin API key', HttpStatus.UNAUTHORIZED);
  }
}

export class AdminAuthNotConfiguredError extends ApplicationError {
  constructor(message = 'Admin authentication is not configured securely') {
    super('ADMIN_AUTH_NOT_CONFIGURED', message, HttpStatus.SERVICE_UNAVAILABLE);
  }
}

export class AdminScopeDeniedError extends ApplicationError {
  constructor(requiredScopes: string[]) {
    super('ADMIN_SCOPE_DENIED', 'Admin scope denied', HttpStatus.FORBIDDEN, {
      requiredScopes,
    });
  }
}

export class AdminIpNotAllowedError extends ApplicationError {
  constructor() {
    super('ADMIN_IP_NOT_ALLOWED', 'Admin IP is not allowed', HttpStatus.FORBIDDEN);
  }
}

export class AdminRateLimitExceededError extends ApplicationError {
  constructor(retryAfterSeconds: number) {
    super('ADMIN_RATE_LIMIT_EXCEEDED', 'Admin rate limit exceeded', HttpStatus.TOO_MANY_REQUESTS, {
      retryAfterSeconds,
    });
  }
}

export class AdminHttpsRequiredError extends ApplicationError {
  constructor() {
    super('ADMIN_HTTPS_REQUIRED', 'HTTPS is required for admin access', HttpStatus.FORBIDDEN);
  }
}
