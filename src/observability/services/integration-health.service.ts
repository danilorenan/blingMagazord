import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { DatabaseService } from '../../database/database.service';
import { RedisHealthService } from '../../jobs/redis-health.service';
import {
  ObservabilityDependenciesStatus,
  ObservabilityDependencyStatus,
} from '../observability.types';
import { safeErrorMessage } from './observability-safety';

@Injectable()
export class IntegrationHealthService {
  constructor(
    private readonly config: AppConfigService,
    private readonly database: DatabaseService,
    private readonly redisHealth: RedisHealthService,
  ) {}

  async getSystemDependenciesStatus(): Promise<ObservabilityDependenciesStatus> {
    const checkedAt = new Date().toISOString();
    const [database, redis] = await Promise.all([
      this.checkDatabase(checkedAt),
      this.checkRedis(checkedAt),
    ]);
    const queues: ObservabilityDependencyStatus = {
      status: redis.status === 'OK' ? 'OK' : 'ERROR',
      message: redis.status === 'OK' ? 'BullMQ queues can reach Redis' : 'BullMQ depends on Redis',
      checkedAt,
    };

    const blingReady =
      this.config.blingApiBaseUrl.length > 0 && this.config.blingTokenUrl.length > 0;
    const magazordReady = this.config.magazordOrdersPath.length > 0;
    const warnings: string[] = [];
    const blockers: string[] = [];

    if (database.status !== 'OK') {
      blockers.push('DATABASE_UNAVAILABLE');
    }
    if (redis.status !== 'OK') {
      blockers.push('REDIS_UNAVAILABLE');
    }
    if (!blingReady) {
      warnings.push('BLING_LOCAL_CONFIG_INCOMPLETE');
    }
    if (!magazordReady) {
      warnings.push('MAGAZORD_LOCAL_CONFIG_INCOMPLETE');
    }

    return {
      database,
      redis,
      queues,
      bling: {
        status: blingReady ? 'OK' : 'DEGRADED',
        message: 'Local Bling configuration only; no external call performed',
        checkedAt,
      },
      magazord: {
        status: magazordReady ? 'OK' : 'DEGRADED',
        message: 'Local Magazord configuration only; no external call performed',
        checkedAt,
      },
      warnings,
      blockers,
    };
  }

  private async checkDatabase(checkedAt: string): Promise<ObservabilityDependencyStatus> {
    try {
      await this.database.ping();
      return { status: 'OK', message: 'Database ping succeeded', checkedAt };
    } catch (error) {
      return { status: 'ERROR', message: safeErrorMessage(error), checkedAt };
    }
  }

  private async checkRedis(checkedAt: string): Promise<ObservabilityDependencyStatus> {
    try {
      await this.redisHealth.ping();
      return { status: 'OK', message: 'Redis ping succeeded', checkedAt };
    } catch (error) {
      return { status: 'ERROR', message: safeErrorMessage(error), checkedAt };
    }
  }
}
