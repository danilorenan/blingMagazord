import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { BlingAuthService } from '../../integrations/bling/auth/bling-auth.service';
import { MagazordAuthService } from '../../integrations/magazord/auth/magazord-auth.service';
import { BackupReadinessService } from '../../production-readiness/services/backup-readiness.service';
import { RealOrderPilotReadinessService } from '../../real-order-pilot/services/real-order-pilot-readiness.service';
import { RealControlledChecklistService } from '../../real-controlled-enablement/services/real-controlled-checklist.service';
import { FirstRealOrderSafetyService } from './first-real-order-safety.service';
import { FirstRealOrderSessionService } from './first-real-order-session.service';
import { FirstRealOrderSkuMappingService } from './first-real-order-sku-mapping.service';

@Injectable()
export class FirstRealOrderChecklistService {
  constructor(
    private readonly config: AppConfigService,
    private readonly sessions: FirstRealOrderSessionService,
    private readonly skuMappings: FirstRealOrderSkuMappingService,
    private readonly orderReadiness: RealOrderPilotReadinessService,
    private readonly blingAuth: BlingAuthService,
    private readonly magazordAuth: MagazordAuthService,
    private readonly backups: BackupReadinessService,
    private readonly realControlled: RealControlledChecklistService,
    private readonly safety: FirstRealOrderSafetyService,
  ) {}

  async getChecklist(sessionId: string) {
    const session = await this.sessions.getRawSession(sessionId);
    const promotionPilotRunId = session.pilotRunId;
    const promotionPromise =
      promotionPilotRunId !== null
        ? this.safe(() => this.realControlled.getChecklist(promotionPilotRunId))
        : Promise.resolve({ skipped: true });
    const [sku, readiness, bling, magazord, backup, promotion] = await Promise.all([
      this.safe(() => this.skuMappings.getChecklist(sessionId)),
      this.safe(() => this.orderReadiness.getReadiness(session.accountId, session.magazordOrderId)),
      this.safe(() => this.blingAuth.getAuthStatus(session.accountId)),
      this.safe(() => this.magazordAuth.validateMagazordReadiness(session.accountId)),
      this.safe(() => this.backups.getStatus()),
      promotionPromise,
    ]);
    const checks = [
      check(
        'BACKUP_RECENT',
        hasRecentBackup(backup),
        this.config.firstRealOrderWizardRequireBackup,
      ),
      check(
        'BLING_OAUTH_READY',
        isBlingReady(bling),
        this.config.firstRealOrderWizardRequireBlingOAuth,
      ),
      check(
        'MAGAZORD_CONNECTION_READY',
        isMagazordReady(magazord),
        this.config.firstRealOrderWizardRequireMagazordConnection,
      ),
      check('ACCOUNT_SELECTED', Boolean(session.accountId), true),
      check('ORDER_SELECTED', Boolean(session.magazordOrderId), true),
      check(
        'SKUS_ALLOWLISTED',
        ((sku as { missingAllowedSkus?: string[] }).missingAllowedSkus ?? []).length === 0,
        true,
      ),
      check(
        'SKU_MAPPINGS_READY',
        (sku as { readyForPrepareLocal?: boolean }).readyForPrepareLocal === true,
        this.config.firstRealOrderWizardRequireSkuMapping,
      ),
      check('ORDER_PREPARED', Boolean(session.preparedAt), true),
      check('PILOT_RUN_EXISTS', Boolean(session.pilotRunId), true),
      check(
        'DRY_RUN_DONE',
        Boolean(session.dryRunAt),
        this.config.firstRealOrderWizardRequireDryRun,
      ),
      check('READY_FOR_PROMOTION', noBlockers(promotion), false),
      check(
        'PROMOTED_REAL_CONTROLLED',
        Boolean(session.promotedAt),
        this.config.firstRealOrderWizardRequireRealControlled,
      ),
      check('REAL_EXECUTION_DONE', Boolean(session.realExecutedAt), false),
      check(
        'MANUAL_VERIFY_DONE',
        Boolean(session.manualVerifiedAt),
        this.config.firstRealOrderWizardRequireManualVerify,
      ),
    ];
    const blockers = checks.filter((item) => item.required && !item.passed).map((item) => item.id);
    return this.safety.sanitizeOutput({
      sessionId,
      status: session.status,
      checks,
      skuMapping: sku,
      orderReadiness: readiness,
      promotionChecklist: promotion,
      blockers,
      warnings: [],
      readyForNextStep: blockers.length === 0,
      nextRecommendedAction:
        blockers.length === 0 ? 'Proceed to the next wizard step.' : `Resolve ${blockers[0]}.`,
    });
  }

  private async safe<T>(fn: () => Promise<T>): Promise<T | { error: string }> {
    try {
      return await fn();
    } catch (error) {
      return { error: error instanceof Error ? error.message : 'unknown error' };
    }
  }
}

function check(id: string, passed: boolean, required: boolean) {
  return { id, passed, required, severity: passed ? 'INFO' : required ? 'ERROR' : 'WARNING' };
}

function hasRecentBackup(value: unknown): boolean {
  const typed = value as { lastBackupAgeHours?: number | null; blockers?: string[] };
  return typeof typed.lastBackupAgeHours === 'number' && (typed.blockers ?? []).length === 0;
}

function isBlingReady(value: unknown): boolean {
  return (value as { authorized?: boolean; hasAccessToken?: boolean }).authorized === true;
}

function isMagazordReady(value: unknown): boolean {
  const typed = value as { ready?: boolean; missing?: string[] };
  return typed.ready === true || (Array.isArray(typed.missing) && typed.missing.length === 0);
}

function noBlockers(value: unknown): boolean {
  return ((value as { blockers?: string[] }).blockers ?? []).length === 0;
}
