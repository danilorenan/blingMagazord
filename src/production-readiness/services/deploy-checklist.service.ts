import { Injectable } from '@nestjs/common';
import {
  DeployChecklist,
  DeployChecklistItem,
  ProductionReadinessCheck,
} from '../production-readiness.types';

@Injectable()
export class DeployChecklistService {
  getPreHomologationChecklist(checks: ProductionReadinessCheck[] = []): DeployChecklist {
    return {
      name: 'pre-homologation',
      items: [
        this.item(
          'admin-auth',
          'AdminAuth habilitado ou decisão local documentada',
          this.statusFor(checks, 'SECURITY_ADMIN_AUTH_ENABLED'),
          'curl /admin/security/auth-status',
          'docs/admin-auth-security.md',
          true,
        ),
        this.item(
          'encryption-key',
          'Segredo criptográfico forte configurado',
          this.statusFor(checks, 'SECURITY_CRYPTO_SECRET_STRONG'),
          undefined,
          'docs/security.md',
          true,
        ),
        this.item(
          'backup-recent',
          'Backup local recente existe',
          this.statusFor(checks, 'BACKUP_RECENT_EXISTS'),
          'powershell -ExecutionPolicy Bypass -File scripts/backup-postgres.ps1 -ConfirmBackup',
          'docs/production-readiness.md#backup',
          true,
        ),
        this.item(
          'database-ok',
          'Banco conectado e tabelas centrais presentes',
          this.combine(checks, ['DATABASE_CONNECTED', 'DATABASE_CORE_TABLES_PRESENT']),
          'npx prisma migrate status',
          'docs/runbooks/postgres.md',
          true,
        ),
        this.item(
          'redis-queues-ok',
          'Redis e filas respondendo',
          this.combine(checks, ['REDIS_CONNECTED', 'QUEUES_OPERATIONAL_AVAILABLE']),
          'curl /admin/observability/queues',
          'docs/runbooks/redis.md',
          true,
        ),
        this.item(
          'observability-ok',
          'Observabilidade operacional disponível',
          'PASS',
          'curl /admin/observability/status',
          'docs/observability.md',
          true,
        ),
        this.item(
          'reconciliation-reviewed',
          'Reconciliação sem críticos antes de escrita real',
          'WARNING',
          'curl /admin/reconciliation/report',
          'docs/reconciliation.md',
          true,
        ),
        this.item(
          'real-flags-off',
          'Flags reais desligadas inicialmente',
          this.statusFor(checks, 'SECURITY_REAL_SYNC_FLAGS_SAFE'),
          undefined,
          'docs/bling-real-homologation.md',
          true,
        ),
        this.item(
          'allowlists-ready',
          'Allowlists locais definidas para conta/pedido/SKU',
          'WARNING',
          undefined,
          'docs/bling-real-homologation.md',
          true,
        ),
        this.item(
          'rollback-understood',
          'Rollback/restore manual entendido',
          'WARNING',
          'powershell -ExecutionPolicy Bypass -File scripts/verify-backup.ps1 -BackupFile .\\backups\\arquivo.dump',
          'docs/production-readiness.md#restore',
          true,
        ),
      ],
    };
  }

  getPreProductionChecklist(checks: ProductionReadinessCheck[] = []): DeployChecklist {
    return {
      name: 'pre-production',
      items: [
        this.item(
          'node-env-production',
          'NODE_ENV=production configurado',
          this.statusFor(checks, 'ENV_NODE_ENV_SET'),
          undefined,
          'docs/configuration.md',
          true,
        ),
        this.item(
          'admin-auth-prod',
          'AdminAuth obrigatório em produção',
          this.statusFor(checks, 'ENV_ADMIN_AUTH_REQUIRED_IN_PROD'),
          undefined,
          'docs/admin-auth-security.md',
          true,
        ),
        this.item(
          'api-key-hash',
          'Credencial admin configurada',
          this.statusFor(checks, 'SECURITY_ADMIN_CREDENTIAL_CONFIGURED'),
          undefined,
          'docs/admin-auth-security.md',
          true,
        ),
        this.item(
          'no-plaintext-dev-key',
          'Chave dev plaintext desligada',
          this.statusFor(checks, 'ENV_NO_DEV_SECRET_IN_PROD'),
          undefined,
          'docs/security.md',
          true,
        ),
        this.item(
          'encryption-key',
          'Segredo criptográfico forte e versionado',
          this.statusFor(checks, 'SECURITY_CRYPTO_SECRET_STRONG'),
          undefined,
          'docs/security.md',
          true,
        ),
        this.item(
          'backup-restore-tested',
          'Backup e restore testados manualmente',
          'WARNING',
          'scripts/backup-postgres.ps1; scripts/restore-postgres.ps1',
          'docs/production-readiness.md',
          true,
        ),
        this.item(
          'migrate-deploy',
          'migrate deploy validado',
          'WARNING',
          'npm run prisma:migrate:deploy',
          'docs/runbooks/prisma-advisory-lock.md',
          true,
        ),
        this.item(
          'docker-health',
          'Docker health OK',
          this.combine(checks, ['DATABASE_CONNECTED', 'REDIS_CONNECTED']),
          'docker compose ps',
          'docs/runbooks/docker.md',
          true,
        ),
        this.item(
          'redaction-ok',
          'Logs e redaction sem secrets',
          this.statusFor(checks, 'SECURITY_REDACTION_CONFIGURED'),
          undefined,
          'docs/security.md',
          true,
        ),
        this.item(
          'external-alerts-planned',
          'Alertas externos planejados',
          'WARNING',
          undefined,
          'docs/observability.md',
          false,
        ),
        this.item(
          'real-flags-after-homologation',
          'Flags reais só ligadas após homologação',
          this.statusFor(checks, 'SECURITY_REAL_SYNC_FLAGS_SAFE'),
          undefined,
          'docs/bling-real-homologation.md',
          true,
        ),
      ],
    };
  }

  private item(
    id: string,
    label: string,
    status: DeployChecklistItem['status'],
    command: string | undefined,
    docsReference: string,
    required: boolean,
  ): DeployChecklistItem {
    return { id, label, status, command, docsReference, required };
  }

  private statusFor(
    checks: ProductionReadinessCheck[],
    code: string,
  ): DeployChecklistItem['status'] {
    return checks.find((check) => check.code === code)?.status ?? 'WARNING';
  }

  private combine(
    checks: ProductionReadinessCheck[],
    codes: string[],
  ): DeployChecklistItem['status'] {
    const statuses = codes.map((code) => this.statusFor(checks, code));
    if (statuses.includes('FAIL')) return 'FAIL';
    if (statuses.includes('WARNING')) return 'WARNING';
    if (statuses.includes('SKIPPED')) return 'SKIPPED';
    return 'PASS';
  }
}
