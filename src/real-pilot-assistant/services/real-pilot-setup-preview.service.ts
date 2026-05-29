import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { IntegrationAccountService } from '../../domain/accounts/integration-account.service';
import { BlingAuthService } from '../../integrations/bling/auth/bling-auth.service';
import { MagazordAuthService } from '../../integrations/magazord/auth/magazord-auth.service';
import { BackupReadinessService } from '../../production-readiness/services/backup-readiness.service';
import { ProductionReadinessReportService } from '../../production-readiness/services/production-readiness-report.service';
import { ReconciliationReportService } from '../../reconciliation/services/reconciliation-report.service';
import { RealPilotStepService } from '../../real-pilot/services/real-pilot-step.service';
import {
  RealPilotAssistantInvalidModeError,
  RealPilotAssistantLimitExceededError,
} from '../real-pilot-assistant.errors';
import { PilotAssistantSetupPreviewInput } from '../real-pilot-assistant.schemas';
import {
  buildAssistantCurls,
  placeholderEnv,
  sanitizeAssistantData,
} from './real-pilot-assistant-safety.service';

@Injectable()
export class RealPilotSetupPreviewService {
  constructor(
    private readonly config: AppConfigService,
    private readonly accounts: IntegrationAccountService,
    private readonly blingAuth: BlingAuthService,
    private readonly magazordAuth: MagazordAuthService,
    private readonly backups: BackupReadinessService,
    private readonly production: ProductionReadinessReportService,
    private readonly reconciliation: ReconciliationReportService,
    private readonly steps: RealPilotStepService,
  ) {}

  async preview(input: PilotAssistantSetupPreviewInput) {
    this.assertDryRunOnly(input.mode);
    this.assertLimits(input);
    const [account, bling, magazord, backupStatus, production, reconciliation] = await Promise.all([
      this.accounts.getAccountById(input.accountId),
      this.safe(() => this.blingAuth.getAuthStatus(input.accountId)),
      this.safe(() => this.magazordAuth.validateMagazordReadiness(input.accountId)),
      this.safe(() => this.backups.getStatus()),
      this.safe(() => this.production.getReport()),
      this.safe(() => this.reconciliation.getAccountReport(input.accountId)),
    ]);
    const blockers = [
      ...(!account.active ? ['ACCOUNT_INACTIVE'] : []),
      ...(this.config.realPilotAssistantRequireBlingOAuth && !this.isBlingReady(bling)
        ? ['BLING_OAUTH_NOT_READY']
        : []),
      ...(this.config.realPilotAssistantRequireMagazordConnection && !this.isMagazordReady(magazord)
        ? ['MAGAZORD_NOT_READY']
        : []),
      ...(this.config.realPilotAssistantRequireBackup && !this.isBackupRecent(backupStatus)
        ? ['BACKUP_NOT_RECENT']
        : []),
      ...(!this.isProductionAcceptable(production) ? ['PRODUCTION_READINESS_HAS_CRITICALS'] : []),
      ...(!this.isReconciliationAcceptable(reconciliation) ? ['RECONCILIATION_HAS_CRITICALS'] : []),
    ];
    const warnings = [
      ...(this.config.realPilotEnabled ? ['REAL_PILOT_ENABLED_SHOULD_STAY_FALSE_IN_STAGE_30'] : []),
      ...(this.config.blingRealSyncEnabled ? ['BLING_REAL_SYNC_ENABLED_SHOULD_STAY_FALSE'] : []),
      ...(this.config.magazordRealSyncEnabled
        ? ['MAGAZORD_REAL_SYNC_ENABLED_SHOULD_STAY_FALSE']
        : []),
    ];

    return sanitizeAssistantData({
      ready: blockers.length === 0,
      blockers,
      warnings,
      sanitizedInput: input,
      proposedPilotRun: { ...input, mode: 'DRY_RUN_ONLY' },
      proposedSteps: this.steps.getDefinitions().map((step) => ({
        stepKey: step.stepKey,
        title: step.title,
        realWrite: step.realWrite,
        optional: step.optional,
      })),
      requiredEnvForRealControlledLater: placeholderEnv(account.slug),
      curlsToRun: buildAssistantCurls(input.accountId),
      nextRecommendedAction:
        blockers.length === 0
          ? 'Create a DRY_RUN_ONLY PilotRun and run the dry sequence.'
          : 'Resolve blockers before creating the dry-run pilot.',
    });
  }

  assertDryRunOnly(mode: string): void {
    if (mode !== 'DRY_RUN_ONLY') throw new RealPilotAssistantInvalidModeError();
  }

  assertLimits(input: {
    allowedSkus?: string[];
    allowedMagazordOrderIds?: string[];
    allowedBlingInvoiceIds?: string[];
    allowedAccessKeys?: string[];
  }): void {
    if (
      (input.allowedSkus ?? []).length > this.config.realPilotAssistantMaxSkus ||
      (input.allowedMagazordOrderIds ?? []).length > this.config.realPilotAssistantMaxOrders ||
      (input.allowedBlingInvoiceIds ?? []).length > this.config.realPilotAssistantMaxInvoices ||
      (input.allowedAccessKeys ?? []).length > this.config.realPilotAssistantMaxInvoices
    ) {
      throw new RealPilotAssistantLimitExceededError();
    }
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
    const typed = result as { lastBackupAgeHours?: number | null; blockers?: string[] };
    return typeof typed.lastBackupAgeHours === 'number' && (typed.blockers ?? []).length === 0;
  }

  private isProductionAcceptable(result: unknown): boolean {
    const typed = result as { summary?: { critical?: number }; overallStatus?: string };
    if (!typed.summary) return false;
    return (typed.summary.critical ?? 0) === 0 && typed.overallStatus !== 'NOT_READY';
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
