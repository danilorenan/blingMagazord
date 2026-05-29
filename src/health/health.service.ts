import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { AppConfigService } from '../config/app-config.service';
import { DatabaseService } from '../database/database.service';
import { RedisHealthService } from '../jobs/redis-health.service';

export interface HealthStatusResponse {
  status: 'ok' | 'degraded';
  app: {
    name: string;
    version: string;
    environment: string;
    uptime: number;
  };
  dependencies: {
    database: 'ok' | 'error';
    redis: 'ok' | 'error';
  };
}

@Injectable()
export class HealthService {
  constructor(
    private readonly config: AppConfigService,
    private readonly database: DatabaseService,
    private readonly redisHealth: RedisHealthService,
  ) {}

  async getHealth(): Promise<HealthStatusResponse> {
    const [database, redis] = await Promise.all([this.checkDatabase(), this.checkRedis()]);
    const status = database === 'ok' && redis === 'ok' ? 'ok' : 'degraded';

    const response: HealthStatusResponse = {
      status,
      app: {
        name: this.config.name,
        version: this.config.version,
        environment: this.config.environment,
        uptime: Math.floor(process.uptime()),
      },
      dependencies: {
        database,
        redis,
      },
    };

    if (status !== 'ok') {
      throw new ServiceUnavailableException(response);
    }

    return response;
  }

  private async checkDatabase(): Promise<'ok' | 'error'> {
    try {
      return await this.database.ping();
    } catch {
      return 'error';
    }
  }

  private async checkRedis(): Promise<'ok' | 'error'> {
    try {
      return await this.redisHealth.ping();
    } catch {
      return 'error';
    }
  }
}
