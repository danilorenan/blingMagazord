import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { BlingAuthService } from '../../integrations/bling/auth/bling-auth.service';
import { MagazordAuthService } from '../../integrations/magazord/auth/magazord-auth.service';
import { AlertObservabilityService } from '../../observability/services/alert-observability.service';
import { BackupReadinessService } from '../../production-readiness/services/backup-readiness.service';
import { ProductionReadinessReportService } from '../../production-readiness/services/production-readiness-report.service';
import { ReconciliationReportService } from '../../reconciliation/services/reconciliation-report.service';
import { RealPilotStepService } from '../../real-pilot/services/real-pilot-step.service';
import { RealControlledRunNotFoundError } from '../real-controlled.errors';
import {
  REAL_CONTROLLED_DRY_RUN_BY_REAL_STEP,
  REAL_CONTROLLED_REAL_STEPS,
} from '../real-controlled.types';
import { isProductionReadinessAcceptable } from './real-controlled-readiness.rules';
import { RealControlledSafetyService } from './real-controlled-safety.service';

@Injectable()
export class RealControlledChecklistService {
  constructor(
    private readonly db: DatabaseService,
    private readonly blingAuth: BlingAuthService,
    private readonly magazordAuth: MagazordAuthService,
    private readonly backups: BackupReadinessService,
    private readonly production: ProductionReadinessReportService,
    private readonly observability: AlertObservabilityService,
    private readonly reconciliation: ReconciliationReportService,
    private readonly steps: RealPilotStepService,
    private readonly safety: RealControlledSafetyService,
  ) {}

  async getChecklist(pilotRunId: string) {
    const run = await this.db.pilotRun.findUnique({
      where: { id: pilotRunId },
      include: { steps: { orderBy: { stepOrder: 'asc' } }, account: true },
    });
    if (!run) throw new RealControlledRunNotFoundError();
    const [bling, magazord, backup, production, alerts, reconciliation] = await Promise.all([
      this.safe(() => this.blingAuth.getAuthStatus(run.accountId)),
      this.safe(() => this.magazordAuth.validateMagazordReadiness(run.accountId)),
      this.safe(() => this.backups.getStatus()),
      this.safe(() => this.production.getReport()),
      this.safe(() => this.observability.getAlerts(run.accountId)),
      this.safe(() => this.reconciliation.getAccountReport(run.accountId)),
    ]);
    const dryRunSource = await this.resolveDryRunSource(run);
    const requiredDryRunSteps = this.requiredDryRunSteps(run);
    const dryRunsPassed = requiredDryRunSteps.every((stepKey) =>
      (dryRunSource?.steps ?? []).some(
        (step) => step.stepKey === stepKey && step.status === 'PASSED',
      ),
    );
    const checks = [
      check(
        'DRY_RUN_SOURCE_FOUND',
        'Dry-run source PilotRun is available',
        dryRunSource != null,
        run.mode === 'REAL_CONTROLLED',
      ),
      check('DRY_RUN_COMPLETED', 'Required dry-run steps passed', dryRunsPassed),
      check('PREFLIGHT_PASSED', 'Preflight snapshot exists', run.preflightSnapshot != null, false),
      check('BACKUP_RECENT', 'Recent backup available', hasRecentBackup(backup)),
      check('ACCOUNT_ACTIVE', 'Account is active', run.account.active),
      check(
        'SINGLE_ENTITY_LIMITS',
        'PilotRun respects single-entity limits',
        this.singleLimits(run),
      ),
      check('BLING_OAUTH_READY', 'Bling OAuth is ready', isBlingReady(bling)),
      check('MAGAZORD_READY', 'Magazord local readiness is ready', isMagazordReady(magazord)),
      check(
        'PRODUCTION_READINESS_OK',
        'Production readiness has no criticals',
        isProductionReadinessAcceptable(production),
      ),
      check('OBSERVABILITY_OK', 'Observability has no critical alerts', noCriticalAlerts(alerts)),
      check('RECONCILIATION_OK', 'Reconciliation has no criticals', noCriticals(reconciliation)),
      check(
        'REAL_PILOT_ENABLED_REVIEWED',
        'REAL_PILOT_ENABLED must be reviewed manually',
        false,
        false,
      ),
      check('CONFIRMATION_REQUIRED', 'Confirmation phrase is required', true),
    ];
    const blockers = checks
      .filter((item) => !item.passed && item.severity === 'CRITICAL')
      .map((item) => item.id);
    return this.safety.sanitizeOutput({
      pilotRunId,
      currentMode: run.mode,
      dryRunSourcePilotRunId: dryRunSource?.id,
      accountId: run.accountId,
      accountSlug: run.accountSlug ?? run.account.slug,
      checks,
      eligibleRealSteps: REAL_CONTROLLED_REAL_STEPS.map((stepKey) => ({
        stepKey,
        dryRunStepKey: REAL_CONTROLLED_DRY_RUN_BY_REAL_STEP[stepKey],
        blockedByDefault: true,
        definition: this.steps.getDefinition(stepKey),
      })),
      blockers,
      warnings: ['Category real-sync flags are intentionally blocked by default.'],
      ready: blockers.length === 0,
    });
  }

  private singleLimits(run: {
    allowedSkus: unknown;
    allowedMagazordOrderIds: unknown;
    allowedBlingInvoiceIds: unknown;
    allowedAccessKeys: unknown;
  }): boolean {
    return (
      length(run.allowedSkus) <= this.safety.maxSkus() &&
      length(run.allowedMagazordOrderIds) <= this.safety.maxOrders() &&
      length(run.allowedBlingInvoiceIds) <= this.safety.maxInvoices() &&
      length(run.allowedAccessKeys) <= this.safety.maxFiscalEvents()
    );
  }

  private requiredDryRunSteps(run: {
    allowedSkus: unknown;
    allowedMagazordOrderIds: unknown;
    allowedBlingInvoiceIds: unknown;
    allowedAccessKeys: unknown;
  }): string[] {
    if (length(run.allowedMagazordOrderIds) > 0) {
      return [REAL_CONTROLLED_DRY_RUN_BY_REAL_STEP.REAL_SYNC_ORDER_TO_BLING];
    }
    if (length(run.allowedBlingInvoiceIds) > 0) {
      return [REAL_CONTROLLED_DRY_RUN_BY_REAL_STEP.REAL_SYNC_INVOICE_TO_MAGAZORD];
    }
    if (length(run.allowedAccessKeys) > 0) {
      return [REAL_CONTROLLED_DRY_RUN_BY_REAL_STEP.OPTIONAL_FISCAL_EVENT_REAL_SYNC];
    }
    if (length(run.allowedSkus) > 0) {
      return [REAL_CONTROLLED_DRY_RUN_BY_REAL_STEP.REAL_SYNC_CATALOG];
    }
    return [];
  }

  private async safe<T>(fn: () => Promise<T>): Promise<T | { error: string }> {
    try {
      return await fn();
    } catch (error) {
      return { error: error instanceof Error ? error.message : 'unknown error' };
    }
  }

  private async resolveDryRunSource(run: {
    id: string;
    mode: string;
    preflightSnapshot: unknown;
    steps: { stepKey: string; status: string }[];
  }): Promise<{
    id: string;
    steps: { stepKey: string; status: string }[];
  } | null> {
    if (run.mode === 'DRY_RUN_ONLY') return { id: run.id, steps: run.steps };
    if (run.mode !== 'REAL_CONTROLLED') return null;
    const sourcePilotRunId = sourceDryRunPilotRunId(run.preflightSnapshot);
    if (!sourcePilotRunId) return null;
    const source = await this.db.pilotRun.findUnique({
      where: { id: sourcePilotRunId },
      include: { steps: { orderBy: { stepOrder: 'asc' } } },
    });
    return source ? { id: source.id, steps: source.steps } : null;
  }
}

function check(id: string, label: string, passed: boolean, critical = true) {
  return {
    id,
    label,
    passed,
    severity: passed ? ('INFO' as const) : critical ? ('CRITICAL' as const) : ('WARNING' as const),
    blocker: passed || !critical ? undefined : id,
  };
}

function length(value: unknown): number {
  return Array.isArray(value) ? value.length : 0;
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

function noCriticals(value: unknown): boolean {
  const typed = value as {
    summary?: { critical?: number; fail?: number };
    overallStatus?: string;
    blockers?: string[];
  };
  return (
    typed.summary != null &&
    (typed.summary.critical ?? 0) === 0 &&
    (typed.summary.fail ?? 0) === 0 &&
    (typed.blockers ?? []).length === 0 &&
    typed.overallStatus !== 'NOT_READY'
  );
}

function noCriticalAlerts(value: unknown): boolean {
  if (!Array.isArray(value)) return false;
  return !value.some((alert) => (alert as { severity?: string }).severity === 'CRITICAL');
}

function sourceDryRunPilotRunId(value: unknown): string | null {
  if (value == null || typeof value !== 'object' || Array.isArray(value)) return null;
  const typed = value as { sourceDryRunPilotRunId?: unknown };
  return typeof typed.sourceDryRunPilotRunId === 'string' && typed.sourceDryRunPilotRunId.length > 0
    ? typed.sourceDryRunPilotRunId
    : null;
}
