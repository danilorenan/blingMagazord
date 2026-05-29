import { Injectable, OnModuleDestroy } from '@nestjs/common';
import IORedis from 'ioredis';
import { AppConfigService } from '../config/app-config.service';
import { createRedisConnection } from './redis-connection.factory';

@Injectable()
export class RedisHealthService implements OnModuleDestroy {
  private readonly client: IORedis;

  constructor(config: AppConfigService) {
    this.client = createRedisConnection(config);
  }

  async ping(): Promise<'ok'> {
    if (this.client.status === 'wait') {
      await this.client.connect();
    }

    await this.client.ping();
    return 'ok';
  }

  onModuleDestroy(): void {
    this.client.disconnect();
  }
}
