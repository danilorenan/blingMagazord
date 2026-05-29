import IORedis, { RedisOptions } from 'ioredis';
import { AppConfigService } from '../config/app-config.service';

export function createRedisOptions(config: AppConfigService): RedisOptions {
  return {
    host: config.redisHost,
    port: config.redisPort,
    password: config.redisPassword,
    db: config.redisDb,
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    lazyConnect: true,
  };
}

export function createRedisConnection(config: AppConfigService): IORedis {
  return new IORedis(createRedisOptions(config));
}
