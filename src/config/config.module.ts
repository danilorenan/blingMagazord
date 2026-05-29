import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import { randomUUID } from 'node:crypto';
import { configuration } from './configuration';
import { validateEnv } from './env.schema';
import { AppConfigService } from './app-config.service';
import { SENSITIVE_FIELD_PATHS } from '../common/constants/sensitive-fields';

@Global()
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env'],
      load: [configuration],
      validate: validateEnv,
    }),
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env.LOG_LEVEL ?? 'info',
        genReqId: (request) => {
          const header = request.headers['x-request-id'];
          return Array.isArray(header) ? (header[0] ?? randomUUID()) : (header ?? randomUUID());
        },
        redact: {
          paths: SENSITIVE_FIELD_PATHS,
          censor: '[REDACTED]',
        },
      },
    }),
  ],
  providers: [AppConfigService],
  exports: [AppConfigService],
})
export class BmConfigModule {}
