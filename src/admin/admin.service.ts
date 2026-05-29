import { HttpStatus, Injectable } from '@nestjs/common';
import { ApplicationError } from '../common/errors/application-error';
import { AppConfigService } from '../config/app-config.service';
import { DatabaseService } from '../database/database.service';

export interface SystemInfoResponse {
  appName: string;
  version: string;
  environment: string;
  nodeVersion: string;
  uptime: number;
}

export interface DatabaseInfoResponse {
  provider: 'postgresql';
  prismaAvailable: boolean;
  systemEventCount: number;
}

export interface HttpClientInfoResponse {
  providersConfigurable: false;
  defaultTimeoutMs: number;
  rateLimitSupport: true;
  retrySupport: true;
  metricsSupport: true;
}

@Injectable()
export class AdminService {
  constructor(
    private readonly config: AppConfigService,
    private readonly database: DatabaseService,
  ) {}

  getSystemInfo(): SystemInfoResponse {
    return {
      appName: this.config.name,
      version: this.config.version,
      environment: this.config.environment,
      nodeVersion: process.version,
      uptime: Math.floor(process.uptime()),
    };
  }

  async getDatabaseInfo(): Promise<DatabaseInfoResponse> {
    try {
      const systemEventCount = await this.database.systemEvent.count();

      return {
        provider: 'postgresql',
        prismaAvailable: true,
        systemEventCount,
      };
    } catch {
      throw new ApplicationError(
        'DATABASE_UNAVAILABLE',
        'Database is not available',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
  }

  getHttpClientInfo(): HttpClientInfoResponse {
    return {
      providersConfigurable: false,
      defaultTimeoutMs: 30_000,
      rateLimitSupport: true,
      retrySupport: true,
      metricsSupport: true,
    };
  }
}
