import { HttpStatus } from '@nestjs/common';
import { ApplicationError } from '../common/errors/application-error';

export class ObservabilityDisabledError extends ApplicationError {
  constructor() {
    super('OBSERVABILITY_DISABLED', 'Observability endpoints are disabled', HttpStatus.NOT_FOUND);
  }
}

export class ObservabilityDependencyUnavailableError extends ApplicationError {
  constructor(message = 'Observability dependency is unavailable', details?: unknown) {
    super('OBSERVABILITY_DEPENDENCY_UNAVAILABLE', message, HttpStatus.SERVICE_UNAVAILABLE, details);
  }
}

export class ObservabilityAccountNotFoundError extends ApplicationError {
  constructor(accountId: string) {
    super(
      'OBSERVABILITY_ACCOUNT_NOT_FOUND',
      'Integration account not found',
      HttpStatus.NOT_FOUND,
      {
        accountId,
      },
    );
  }
}

export class ObservabilityQueryError extends ApplicationError {
  constructor(message = 'Failed to query observability data', details?: unknown) {
    super('OBSERVABILITY_QUERY_ERROR', message, HttpStatus.INTERNAL_SERVER_ERROR, details);
  }
}

export class ObservabilityMetricsExportDisabledError extends ApplicationError {
  constructor() {
    super(
      'OBSERVABILITY_METRICS_EXPORT_DISABLED',
      'Prometheus text metrics export is disabled',
      HttpStatus.NOT_FOUND,
    );
  }
}
