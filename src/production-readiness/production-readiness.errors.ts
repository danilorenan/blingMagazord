import { ApplicationError } from '../common/errors/application-error';

export class ProductionReadinessDisabledError extends ApplicationError {
  constructor() {
    super('PRODUCTION_READINESS_DISABLED', 'Production readiness endpoints are disabled.', 404);
  }
}

export class ProductionReadinessCheckError extends ApplicationError {
  constructor(message = 'Production readiness check failed.') {
    super('PRODUCTION_READINESS_CHECK_ERROR', message, 500);
  }
}

export class BackupDirectoryUnavailableError extends ApplicationError {
  constructor(message = 'Backup directory is unavailable.') {
    super('BACKUP_DIRECTORY_UNAVAILABLE', message, 503);
  }
}

export class BackupStatusUnavailableError extends ApplicationError {
  constructor(message = 'Backup status is unavailable.') {
    super('BACKUP_STATUS_UNAVAILABLE', message, 503);
  }
}

export class RunbookTopicNotFoundError extends ApplicationError {
  constructor(topic: string) {
    super('RUNBOOK_TOPIC_NOT_FOUND', `Runbook topic '${topic}' was not found.`, 404);
  }
}

export class ReadinessConfigurationError extends ApplicationError {
  constructor(message = 'Production readiness configuration is invalid.') {
    super('PRODUCTION_READINESS_CONFIGURATION_ERROR', message, 400);
  }
}
