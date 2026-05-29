export type ReconciliationEntityType =
  | 'PRODUCT'
  | 'VARIATION'
  | 'IMAGE'
  | 'PRICE'
  | 'STOCK'
  | 'ORDER'
  | 'ORDER_ITEM'
  | 'INVOICE'
  | 'FISCAL_EVENT'
  | 'JOB'
  | 'POLLING'
  | 'ACCOUNT'
  | 'CONFIG';

export type ReconciliationSeverity = 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL';
export type ReconciliationFindingStatus = 'OPEN' | 'IGNORED' | 'RESOLVED_BY_CURRENT_STATE';
export type ReconciliationScope = 'GLOBAL' | 'ACCOUNT';
export type ReconciliationRiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export type ReconciliationActionType =
  | 'ENQUEUE_CATALOG_PRODUCT_SYNC'
  | 'ENQUEUE_VARIATION_SYNC'
  | 'ENQUEUE_IMAGE_SYNC'
  | 'ENQUEUE_PRICE_SYNC'
  | 'ENQUEUE_STOCK_SYNC'
  | 'ENQUEUE_ORDER_SYNC_TO_BLING'
  | 'ENQUEUE_INVOICE_SYNC_TO_MAGAZORD'
  | 'ENQUEUE_FISCAL_EVENT_SYNC_TO_MAGAZORD'
  | 'RETRY_JOB_ATTEMPT'
  | 'RESET_POLLING_CURSOR'
  | 'MANUAL_MAPPING_REQUIRED'
  | 'CHECK_CREDENTIALS'
  | 'CHECK_CONFIGURATION'
  | 'NO_SAFE_AUTOMATIC_ACTION';

export interface SuggestedReconciliationAction {
  actionType: ReconciliationActionType;
  label: string;
  requiresConfirmation: boolean;
  riskLevel: ReconciliationRiskLevel;
  jobPayloadPreview?: Record<string, unknown>;
  reason: string;
}

export interface ReconciliationFinding {
  id: string;
  accountId?: string;
  entityType: ReconciliationEntityType;
  entityId: string;
  code: string;
  severity: ReconciliationSeverity;
  status: ReconciliationFindingStatus;
  title: string;
  message: string;
  detectedAt: string;
  relatedEntities: {
    entityType: ReconciliationEntityType;
    entityId: string;
  }[];
  blockers: string[];
  warnings: string[];
  suggestedActions: SuggestedReconciliationAction[];
  safeMetadata: Record<string, unknown>;
  nextRecommendedAction: string;
}

export interface ReconciliationFilters {
  accountId?: string;
  entityType?: ReconciliationEntityType;
  severity?: ReconciliationSeverity;
  code?: string;
  repairableOnly?: boolean;
  limit?: number;
  offset?: number;
  includeResolved?: boolean;
  includeLowSeverity?: boolean;
}

export interface ReconciliationSummary {
  totalFindings: number;
  critical: number;
  errors: number;
  warnings: number;
  info: number;
  repairable: number;
  manualOnly: number;
}

export interface ReconciliationReport {
  generatedAt: string;
  scope: ReconciliationScope;
  accountId?: string;
  summary: ReconciliationSummary;
  findings: ReconciliationFinding[];
  nextRecommendedActions: string[];
  safetyWarnings: string[];
}

export interface ReconciliationConfirmationInput {
  confirmRepairAction?: boolean;
  confirmationPhrase?: string;
}

export interface ReconciliationActionResult {
  findingId: string;
  actionType: ReconciliationActionType;
  executed: boolean;
  queueName?: string;
  jobName?: string;
  jobId?: string;
  status: 'PREVIEW' | 'ENQUEUED' | 'RETRIED';
  jobPayloadPreview?: Record<string, unknown>;
  warnings: string[];
}
