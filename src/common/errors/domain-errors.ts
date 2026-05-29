import { HttpStatus } from '@nestjs/common';
import { ApplicationError } from './application-error';

export class DomainError extends ApplicationError {}

export class ValidationDomainError extends DomainError {
  constructor(message: string, details?: unknown) {
    super('VALIDATION_ERROR', message, HttpStatus.BAD_REQUEST, details);
  }
}

export class NotFoundDomainError extends DomainError {
  constructor(message = 'Resource not found') {
    super('NOT_FOUND', message, HttpStatus.NOT_FOUND);
  }
}

export class ConflictDomainError extends DomainError {
  constructor(message: string) {
    super('CONFLICT', message, HttpStatus.CONFLICT);
  }
}

export class SecretDecryptionError extends DomainError {
  constructor() {
    super('SECRET_DECRYPTION_ERROR', 'Unable to decrypt secret', HttpStatus.INTERNAL_SERVER_ERROR);
  }
}
