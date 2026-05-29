import { Injectable } from '@nestjs/common';
import { MigrationReadinessStatus, ProductionReadinessCheck } from '../production-readiness.types';

@Injectable()
export class MigrationReadinessService {
  getStatus(): MigrationReadinessStatus {
    return {
      prismaGenerateAvailable: true,
      migrationStatusKnown: false,
      pendingMigrations: 'unknown',
      databaseSchemaUpToDate: 'manual-check-required',
      advisoryLockWarning:
        'npm run prisma:migrate:dev pode travar por advisory lock/local shadow DB; use migrate deploy para staging/prod.',
      lastKnownStatus:
        'Endpoint nao executa prisma migrate dev/status. Execute npx prisma migrate status manualmente.',
      warnings: [
        'Use prisma migrate deploy em staging/producao.',
        'Nao use migrate dev em producao.',
        'Use PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK=1 apenas em fallback operacional documentado.',
      ],
      blockers: [],
    };
  }

  getChecks(): ProductionReadinessCheck[] {
    const status = this.getStatus();
    return [
      {
        id: 'migrations_prisma_generate_available',
        category: 'MIGRATIONS',
        code: 'MIGRATIONS_PRISMA_GENERATE_AVAILABLE',
        status: status.prismaGenerateAvailable ? 'PASS' : 'FAIL',
        severity: status.prismaGenerateAvailable ? 'INFO' : 'ERROR',
        title: 'Prisma generate disponível',
        message: 'Projeto possui script prisma:generate.',
        nextRecommendedAction: 'Execute npm run prisma:generate antes de build/deploy.',
        safeMetadata: { prismaGenerateAvailable: status.prismaGenerateAvailable },
        docsReference: 'docs/production-readiness.md#migrations',
      },
      {
        id: 'migrations_manual_status_required',
        category: 'MIGRATIONS',
        code: 'MIGRATIONS_MANUAL_STATUS_REQUIRED',
        status: 'WARNING',
        severity: 'WARNING',
        title: 'Status de migration exige comando manual',
        message: status.lastKnownStatus,
        nextRecommendedAction: 'Execute npx prisma migrate status e npm run prisma:migrate:deploy.',
        safeMetadata: {
          pendingMigrations: status.pendingMigrations,
          databaseSchemaUpToDate: status.databaseSchemaUpToDate,
        },
        docsReference: 'docs/runbooks/prisma-advisory-lock.md',
      },
      {
        id: 'migrations_advisory_lock_warning',
        category: 'MIGRATIONS',
        code: 'MIGRATIONS_ADVISORY_LOCK_WARNING',
        status: 'WARNING',
        severity: 'WARNING',
        title: 'Advisory lock conhecido',
        message: status.advisoryLockWarning,
        nextRecommendedAction: 'Siga o runbook prisma-advisory-lock se migrate dev travar.',
        docsReference: 'docs/runbooks/prisma-advisory-lock.md',
      },
    ];
  }
}
