export type ProductionReadinessCategory =
  | 'ENVIRONMENT'
  | 'SECURITY'
  | 'DATABASE'
  | 'REDIS'
  | 'QUEUES'
  | 'BACKUP'
  | 'MIGRATIONS'
  | 'FLAGS'
  | 'OBSERVABILITY'
  | 'RECONCILIATION'
  | 'HOMOLOGATION'
  | 'DEPLOY';

export type ProductionReadinessCheckStatus = 'PASS' | 'WARNING' | 'FAIL' | 'SKIPPED';
export type ProductionReadinessSeverity = 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL';
export type ProductionReadinessOverallStatus = 'READY' | 'READY_WITH_WARNINGS' | 'NOT_READY';

export interface ProductionReadinessCheck {
  id: string;
  category: ProductionReadinessCategory;
  code: string;
  status: ProductionReadinessCheckStatus;
  severity: ProductionReadinessSeverity;
  title: string;
  message: string;
  nextRecommendedAction: string;
  safeMetadata?: Record<string, unknown>;
  docsReference?: string;
}

export interface ProductionReadinessSummary {
  pass: number;
  warning: number;
  fail: number;
  skipped: number;
  critical: number;
}

export interface ProductionReadinessReport {
  generatedAt: string;
  environment: string;
  overallStatus: ProductionReadinessOverallStatus;
  summary: ProductionReadinessSummary;
  checks: ProductionReadinessCheck[];
  blockers: string[];
  warnings: string[];
  nextRecommendedActions: string[];
}

export interface BackupReadinessStatus {
  backupDirConfigured: boolean;
  backupDirExists: boolean;
  backupDirWritable: boolean;
  backupDir: string;
  lastBackupAt: string | null;
  lastBackupAgeHours: number | null;
  retentionDays: number;
  commandExecutionAllowed: boolean;
  restoreCommandExecutionAllowed: boolean;
  warnings: string[];
  blockers: string[];
}

export interface MigrationReadinessStatus {
  prismaGenerateAvailable: boolean;
  migrationStatusKnown: boolean;
  pendingMigrations: 'unknown';
  databaseSchemaUpToDate: 'manual-check-required';
  advisoryLockWarning: string;
  lastKnownStatus: string;
  warnings: string[];
  blockers: string[];
}

export interface DeployChecklistItem {
  id: string;
  label: string;
  status: ProductionReadinessCheckStatus;
  command?: string;
  docsReference?: string;
  required: boolean;
}

export interface DeployChecklist {
  name: string;
  items: DeployChecklistItem[];
}

export interface RunbookTopic {
  topic: string;
  title: string;
  symptoms: string[];
  safeChecks: string[];
  recoverySteps: string[];
  escalation: string;
  warnings: string[];
  docsReference: string;
}
