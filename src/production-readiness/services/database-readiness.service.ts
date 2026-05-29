import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { ProductionReadinessCheck } from '../production-readiness.types';
import { safeErrorMessage } from './production-readiness-safety';

@Injectable()
export class DatabaseReadinessService {
  constructor(private readonly db: DatabaseService) {}

  async getChecks(): Promise<ProductionReadinessCheck[]> {
    const checks: ProductionReadinessCheck[] = [];
    try {
      await this.db.ping();
      checks.push(
        this.check(
          'DATABASE_CONNECTED',
          true,
          'Banco conectado',
          'Prisma executou query simples.',
          'Verifique Postgres e a configuração local de conexão.',
          'CRITICAL',
        ),
      );
      checks.push(
        this.check(
          'DATABASE_CAN_QUERY',
          true,
          'Banco responde queries',
          'SELECT 1 executado com sucesso.',
          'Verifique conectividade do banco.',
          'CRITICAL',
        ),
      );
    } catch (error) {
      checks.push(
        this.check(
          'DATABASE_CONNECTED',
          false,
          'Banco conectado',
          `Falha segura: ${safeErrorMessage(error)}`,
          'Verifique container Postgres e a configuração local de conexão.',
          'CRITICAL',
        ),
      );
      checks.push(
        this.check(
          'DATABASE_CAN_QUERY',
          false,
          'Banco responde queries',
          'Query simples falhou.',
          'Verifique logs do Postgres.',
          'CRITICAL',
        ),
      );
    }

    checks.push(await this.coreTablesCheck());
    checks.push(await this.migrationsTableCheck());
    return checks;
  }

  private async coreTablesCheck(): Promise<ProductionReadinessCheck> {
    try {
      const tables = await this.db.$queryRaw<{ table_name: string }[]>`
        select table_name
        from information_schema.tables
        where table_schema = 'public'
          and table_name in (
            'IntegrationAccount',
            'ProductMapping',
            'OrderMapping',
            'InvoiceMapping',
            'JobAttempt',
            'PollingCursor',
            'PollingRun'
          )
      `;
      const found = new Set(tables.map((table) => table.table_name));
      const required = [
        'IntegrationAccount',
        'ProductMapping',
        'OrderMapping',
        'InvoiceMapping',
        'JobAttempt',
        'PollingCursor',
        'PollingRun',
      ];
      const missing = required.filter((table) => !found.has(table));
      return this.check(
        'DATABASE_CORE_TABLES_PRESENT',
        missing.length === 0,
        'Tabelas centrais presentes',
        'Tabelas centrais foram verificadas sem expor connection string.',
        'Rode migrate deploy e confirme prisma migrate status.',
        'CRITICAL',
        { checked: required.length, missing },
      );
    } catch (error) {
      return this.check(
        'DATABASE_CORE_TABLES_PRESENT',
        false,
        'Tabelas centrais presentes',
        `Falha segura: ${safeErrorMessage(error)}`,
        'Verifique migrations e permissões.',
        'CRITICAL',
      );
    }
  }

  private async migrationsTableCheck(): Promise<ProductionReadinessCheck> {
    try {
      const rows = await this.db.$queryRaw<{ table_name: string }[]>`
        select table_name
        from information_schema.tables
        where table_schema = 'public' and table_name = '_prisma_migrations'
      `;
      return this.check(
        'DATABASE_MIGRATIONS_TABLE_PRESENT',
        rows.length > 0,
        'Tabela de migrations Prisma presente',
        'A tabela _prisma_migrations existe.',
        'Rode migrate deploy antes de staging/produção.',
        'ERROR',
        { present: rows.length > 0 },
      );
    } catch (error) {
      return this.check(
        'DATABASE_MIGRATIONS_TABLE_PRESENT',
        false,
        'Tabela de migrations Prisma presente',
        `Falha segura: ${safeErrorMessage(error)}`,
        'Verifique schema do banco.',
        'ERROR',
      );
    }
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
      category: 'DATABASE',
      code,
      status: pass ? 'PASS' : 'FAIL',
      severity: pass ? 'INFO' : severity,
      title,
      message,
      nextRecommendedAction: pass ? 'Nenhuma ação necessária.' : nextRecommendedAction,
      safeMetadata,
      docsReference: 'docs/production-readiness.md#banco',
    };
  }
}
