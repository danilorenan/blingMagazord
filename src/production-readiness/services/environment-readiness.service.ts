import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { ProductionReadinessCheck } from '../production-readiness.types';

@Injectable()
export class EnvironmentReadinessService {
  constructor(private readonly config: AppConfigService) {}

  getChecks(): ProductionReadinessCheck[] {
    const isProd = this.config.environment === 'production';
    return [
      this.check(
        'ENV_NODE_ENV_SET',
        !!this.config.environment,
        'NODE_ENV configurado',
        `Ambiente atual: ${this.config.environment}.`,
        'Defina NODE_ENV explicitamente em staging/production.',
        'INFO',
        { environment: this.config.environment },
      ),
      this.check(
        'ENV_DATABASE_CONNECTION_CONFIGURED',
        this.config.databaseUrl.length > 0,
        'Conexão do banco configurada',
        'A conexão do banco está configurada sem expor o valor.',
        'Configure a conexão do banco no ambiente.',
        'CRITICAL',
        { configured: this.config.databaseUrl.length > 0 },
      ),
      this.check(
        'ENV_REDIS_CONFIGURED',
        this.config.redisHost.length > 0 && this.config.redisPort > 0,
        'Redis configurado',
        'Host e porta do Redis estão configurados sem expor senha/URL.',
        'Configure REDIS_HOST e REDIS_PORT.',
        'ERROR',
        { configured: this.config.redisHost.length > 0, portConfigured: this.config.redisPort > 0 },
      ),
      this.check(
        'ENV_ADMIN_AUTH_REQUIRED_IN_PROD',
        !isProd ||
          !this.config.productionReadinessRequireAdminAuthInProd ||
          this.config.adminAuthEnabled,
        'AdminAuth obrigatório em produção',
        isProd
          ? 'Produção exige AdminAuth habilitado.'
          : 'Fora de produção, AdminAuth pode ser flexibilizado para teste controlado.',
        'Habilite ADMIN_AUTH_ENABLED=true antes de produção.',
        isProd ? 'CRITICAL' : 'WARNING',
        { production: isProd, adminAuthEnabled: this.config.adminAuthEnabled },
      ),
      this.check(
        'ENV_NO_DEV_SECRET_IN_PROD',
        !isProd || !this.config.adminAuthAllowPlaintextDevKey,
        'Chave dev plaintext bloqueada em produção',
        'A configuração não expõe chave administrativa plaintext em produção.',
        'Desative ADMIN_AUTH_ALLOW_PLAINTEXT_DEV_KEY em produção.',
        'CRITICAL',
        { production: isProd, plaintextDevKeyAllowed: this.config.adminAuthAllowPlaintextDevKey },
      ),
      this.check(
        'ENV_BASE_URL_CONFIGURED',
        this.config.corsOrigin.length > 0,
        'Base/origin configurada',
        'CORS_ORIGIN está configurado para operação local segura.',
        'Configure CORS_ORIGIN/APP_BASE_URL conforme o ambiente.',
        'WARNING',
        { configured: this.config.corsOrigin.length > 0 },
      ),
    ];
  }

  private check(
    code: string,
    pass: boolean,
    title: string,
    message: string,
    nextRecommendedAction: string,
    severity: ProductionReadinessCheck['severity'],
    safeMetadata?: Record<string, unknown>,
  ): ProductionReadinessCheck {
    return {
      id: code.toLowerCase(),
      category: 'ENVIRONMENT',
      code,
      status: pass ? 'PASS' : severity === 'WARNING' ? 'WARNING' : 'FAIL',
      severity: pass ? 'INFO' : severity,
      title,
      message,
      nextRecommendedAction: pass ? 'Nenhuma ação necessária.' : nextRecommendedAction,
      safeMetadata,
      docsReference: 'docs/production-readiness.md',
    };
  }
}
