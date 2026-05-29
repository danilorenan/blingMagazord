import { Injectable } from '@nestjs/common';
import { RedisHealthService } from '../../jobs/redis-health.service';
import { ProductionReadinessCheck } from '../production-readiness.types';
import { safeErrorMessage } from './production-readiness-safety';

@Injectable()
export class RedisReadinessService {
  constructor(private readonly redis: RedisHealthService) {}

  async getChecks(): Promise<ProductionReadinessCheck[]> {
    try {
      await this.redis.ping();
      return [
        this.check(
          'REDIS_CONNECTED',
          true,
          'Redis conectado',
          'Redis respondeu PING sem expor URL/senha.',
          'Verifique container Redis e configuração local.',
          'CRITICAL',
        ),
      ];
    } catch (error) {
      return [
        this.check(
          'REDIS_CONNECTED',
          false,
          'Redis conectado',
          `Falha segura: ${safeErrorMessage(error)}`,
          'Verifique container Redis, rede Docker e variáveis REDIS_*.',
          'CRITICAL',
        ),
      ];
    }
  }

  private check(
    code: string,
    pass: boolean,
    title: string,
    message: string,
    nextRecommendedAction: string,
    severity: ProductionReadinessCheck['severity'],
  ): ProductionReadinessCheck {
    return {
      id: code.toLowerCase(),
      category: 'REDIS',
      code,
      status: pass ? 'PASS' : 'FAIL',
      severity: pass ? 'INFO' : severity,
      title,
      message,
      nextRecommendedAction: pass ? 'Nenhuma ação necessária.' : nextRecommendedAction,
      docsReference: 'docs/runbooks/redis.md',
    };
  }
}
