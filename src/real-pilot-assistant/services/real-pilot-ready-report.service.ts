import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { IntegrationAccountService } from '../../domain/accounts/integration-account.service';
import { BlingAuthService } from '../../integrations/bling/auth/bling-auth.service';
import { MagazordAuthService } from '../../integrations/magazord/auth/magazord-auth.service';
import { BackupReadinessService } from '../../production-readiness/services/backup-readiness.service';
import { ProductionReadinessReportService } from '../../production-readiness/services/production-readiness-report.service';
import { ReconciliationReportService } from '../../reconciliation/services/reconciliation-report.service';
import { RealPilotAssistantRunNotFoundError } from '../real-pilot-assistant.errors';
import { placeholderEnv, sanitizeAssistantData } from './real-pilot-assistant-safety.service';

@Injectable()
export class RealPilotReadyReportService {
  constructor(
    private readonly db: DatabaseService,
    private readonly accounts: IntegrationAccountService,
    private readonly blingAuth: BlingAuthService,
    private readonly magazordAuth: MagazordAuthService,
    private readonly backups: BackupReadinessService,
    private readonly production: ProductionReadinessReportService,
    private readonly reconciliation: ReconciliationReportService,
  ) {}

  async getReport(pilotRunId: string) {
    const run = await this.db.pilotRun.findUnique({
      where: { id: pilotRunId },
      include: { steps: true },
    });
    if (!run) throw new RealPilotAssistantRunNotFoundError();
    const account = await this.accounts.getAccountById(run.accountId);
    const [bling, magazord, backup, production, reconciliation] = await Promise.all([
      this.safe(() => this.blingAuth.getAuthStatus(run.accountId)),
      this.safe(() => this.magazordAuth.validateMagazordReadiness(run.accountId)),
      this.safe(() => this.backups.getStatus()),
      this.safe(() => this.production.getReport()),
      this.safe(() => this.reconciliation.getAccountReport(run.accountId)),
    ]);
    const requiredDryRuns = ['DRY_RUN_ORDER_TO_BLING', 'DRY_RUN_INVOICE_TO_MAGAZORD'];
    const missingDryRuns = requiredDryRuns.filter(
      (step) => !run.steps.some((item) => item.stepKey === step && item.status === 'PASSED'),
    );
    const blockers = [
      ...(run.mode !== 'DRY_RUN_ONLY' ? ['RUN_NOT_DRY_RUN_ONLY'] : []),
      ...missingDryRuns.map((step) => `${step}_NOT_PASSED`),
      ...(!this.isBlingReady(bling) ? ['BLING_OAUTH_NOT_READY'] : []),
      ...(!this.isMagazordReady(magazord) ? ['MAGAZORD_NOT_READY'] : []),
      ...(!this.isBackupRecent(backup) ? ['BACKUP_NOT_RECENT'] : []),
      ...(!this.isProductionAcceptable(production) ? ['PRODUCTION_READINESS_HAS_CRITICALS'] : []),
      ...(!this.isReconciliationAcceptable(reconciliation) ? ['RECONCILIATION_HAS_CRITICALS'] : []),
    ];
    return sanitizeAssistantData({
      pilotRunId,
      readyForRealControlled: blockers.length === 0,
      blockers,
      warnings: ['REAL FLAGS MUST STILL BE ENABLED MANUALLY IN A LATER STAGE'],
      requiredManualChanges: ['Review .env locally; do not paste secrets into chat.'],
      suggestedEnv: placeholderEnv(account.slug),
      suggestedAllowlists: {
        accountSlug: account.slug,
        skus: run.allowedSkus,
        magazordOrderIds: run.allowedMagazordOrderIds,
        blingInvoiceIds: run.allowedBlingInvoiceIds,
        accessKeys: run.allowedAccessKeys,
      },
      nextRecommendedAction:
        blockers.length === 0
          ? 'Prepare a separate REAL_CONTROLLED change with explicit review.'
          : 'Resolve blockers and rerun the dry sequence.',
    });
  }

  private isBlingReady(result: unknown): boolean {
    if (!this.isObject(result)) return false;
    return result.authorized === true;
  }

  private isMagazordReady(result: unknown): boolean {
    const typed = result as { ready?: boolean; missing?: string[] };
    return typed.ready === true || (Array.isArray(typed.missing) && typed.missing.length === 0);
  }

  private isBackupRecent(result: unknown): boolean {
    return typeof (result as { lastBackupAgeHours?: number }).lastBackupAgeHours === 'number';
  }

  private isProductionAcceptable(result: unknown): boolean {
    const typed = result as { summary?: { critical?: number } };
    if (!typed.summary) return false;
    return (typed.summary.critical ?? 0) === 0;
  }

  private isReconciliationAcceptable(result: unknown): boolean {
    const typed = result as { summary?: { critical?: number } };
    if (!typed.summary) return false;
    return (typed.summary.critical ?? 0) === 0;
  }

  private isObject(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
  }

  private async safe<T>(fn: () => Promise<T>): Promise<T | { error: string }> {
    try {
      return await fn();
    } catch (error) {
      return { error: error instanceof Error ? error.message : 'unknown error' };
    }
  }
}
