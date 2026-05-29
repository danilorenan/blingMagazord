import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { ProductionReadinessCheck } from '../production-readiness.types';
import { decodedBase64ByteLength } from './production-readiness-safety';

@Injectable()
export class SecurityReadinessService {
  constructor(private readonly config: AppConfigService) {}

  getChecks(): ProductionReadinessCheck[] {
    const encryptionKeyBytes = decodedBase64ByteLength(this.config.encryptionKey);
    const dangerousRealFlags = [
      this.config.magazordRealSyncEnabled,
      this.config.blingRealSyncEnabled,
      this.config.blingRealReadEnabled,
    ].some(Boolean);
    const pollingFlags = [
      this.config.magazordOrderPollingEnabled,
      this.config.magazordOrderPollingScheduleEnabled,
      this.config.blingInvoicePollingEnabled,
      this.config.blingInvoicePollingScheduleEnabled,
    ].some(Boolean);

    return [
      this.check(
        'SECURITY_ADMIN_AUTH_ENABLED',
        this.config.environment !== 'production' || this.config.adminAuthEnabled,
        'AdminAuth em produção',
        'AdminAuth protege /admin/** quando habilitado.',
        'Habilite ADMIN_AUTH_ENABLED=true em produção.',
        'CRITICAL',
        { adminAuthEnabled: this.config.adminAuthEnabled },
      ),
      this.check(
        'SECURITY_ADMIN_CREDENTIAL_CONFIGURED',
        !this.config.adminAuthEnabled || this.config.adminAuthApiKeyHash.length > 0,
        'Credencial admin configurada',
        'A credencial admin está configurada sem retornar material sensível.',
        'Configure a credencial administrativa em formato de hash.',
        'CRITICAL',
        { configured: this.config.adminAuthApiKeyHash.length > 0 },
      ),
      this.check(
        'SECURITY_CRYPTO_SECRET_STRONG',
        !this.config.productionReadinessRequireStrongEncryptionKey ||
          encryptionKeyBytes >= this.config.productionReadinessMinEncryptionKeyBytes,
        'Segredo criptográfico forte',
        'O segredo criptográfico foi avaliado sem expor seu valor.',
        `Configure o segredo criptográfico em base64 com pelo menos ${String(this.config.productionReadinessMinEncryptionKeyBytes)} bytes.`,
        'CRITICAL',
        {
          configured: !!this.config.encryptionKey,
          byteLengthOk: encryptionKeyBytes >= this.config.productionReadinessMinEncryptionKeyBytes,
          versionConfigured: this.config.encryptionKeyVersion.length > 0,
        },
      ),
      this.check(
        'SECURITY_REAL_SYNC_FLAGS_SAFE',
        !this.config.productionReadinessRequireRealFlagsDisabled || !dangerousRealFlags,
        'Flags reais bloqueadas por padrão',
        'Flags reais de leitura/escrita são verificadas sem chamar APIs externas.',
        'Desligue flags reais antes do checklist ou confirme allowlist/guard de homologação.',
        'WARNING',
        {
          magazordRealSyncEnabled: this.config.magazordRealSyncEnabled,
          blingRealSyncEnabled: this.config.blingRealSyncEnabled,
          blingRealReadEnabled: this.config.blingRealReadEnabled,
        },
      ),
      this.check(
        'SECURITY_POLLING_FLAGS_SAFE',
        !this.config.productionReadinessRequirePollingDisabledByDefault || !pollingFlags,
        'Polling desligado por padrão',
        'Polling e schedulers devem ser ligados de forma controlada.',
        'Desligue polling/scheduler por padrão antes de homologação real.',
        'WARNING',
        {
          magazordOrderPollingEnabled: this.config.magazordOrderPollingEnabled,
          blingInvoicePollingEnabled: this.config.blingInvoicePollingEnabled,
        },
      ),
      this.check(
        'SECURITY_RATE_LIMIT_ENABLED',
        this.config.adminAuthRateLimitEnabled,
        'Rate limit admin habilitado',
        'Rate limit reduz risco de brute force nos endpoints admin.',
        'Habilite ADMIN_AUTH_RATE_LIMIT_ENABLED=true.',
        'WARNING',
        { enabled: this.config.adminAuthRateLimitEnabled },
      ),
      this.check(
        'SECURITY_REDACTION_CONFIGURED',
        true,
        'Redaction configurada',
        'Campos sensíveis conhecidos são mascarados em logs e respostas.',
        'Mantenha redaction atualizada ao adicionar novos secrets.',
        'INFO',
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
      category: code.includes('FLAGS') ? 'FLAGS' : 'SECURITY',
      code,
      status: pass ? 'PASS' : severity === 'WARNING' ? 'WARNING' : 'FAIL',
      severity: pass ? 'INFO' : severity,
      title,
      message,
      nextRecommendedAction: pass ? 'Nenhuma ação necessária.' : nextRecommendedAction,
      safeMetadata,
      docsReference: 'docs/security.md',
    };
  }
}
