export type ObservabilitySeverity = 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL';
export type ObservabilityStatus = 'OK' | 'DEGRADED' | 'ERROR' | 'UNKNOWN';

export interface ObservabilityDependencyStatus {
  status: ObservabilityStatus;
  message?: string;
  checkedAt: string;
}

export interface ObservabilityDependenciesStatus {
  database: ObservabilityDependencyStatus;
  redis: ObservabilityDependencyStatus;
  queues: ObservabilityDependencyStatus;
  bling: ObservabilityDependencyStatus;
  magazord: ObservabilityDependencyStatus;
  warnings: string[];
  blockers: string[];
}

export interface ObservabilityQueueStatus {
  queueName: string;
  group: 'catalog' | 'operational';
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
  paused: number;
  isPaused: boolean;
  oldestWaitingAgeSeconds: number | null;
  oldestFailedAgeSeconds: number | null;
  recentFailedJobs: ObservabilityQueueJobSummary[];
  warnings: string[];
}

export interface ObservabilityQueueJobSummary {
  id: string | null;
  name: string;
  failedReason: string | null;
  attemptsMade: number;
  timestamp: string | null;
  finishedOn: string | null;
}

export interface ObservabilityPollingCursorStatus {
  id: string;
  accountId: string;
  source: string;
  resource: string;
  status: string;
  lastSuccessfulRunAt: string | null;
  lastAttemptedRunAt: string | null;
  lastFetchedUpdatedAt: string | null;
  lastFetchedExternalId: string | null;
  stale: boolean;
  lastError: string | null;
}

export interface ObservabilityPollingRunSummary {
  id: string;
  accountId: string;
  source: string;
  resource: string;
  status: string;
  mode: string;
  startedAt: string;
  finishedAt: string | null;
  fetchedCount: number;
  enqueuedCount: number;
  skippedCount: number;
  failedCount: number;
  pageCount: number;
  error: string | null;
}

export interface ObservabilityPollingStatus {
  cursors: ObservabilityPollingCursorStatus[];
  recentRuns: ObservabilityPollingRunSummary[];
  errorRuns: number;
  partialRuns: number;
  averageFetchedPerRun: number;
  averageEnqueuedPerRun: number;
  staleCursors: number;
  warnings: string[];
}

export interface ObservabilitySyncEntityStats {
  total: number;
  synced: number;
  ready?: number;
  blocked?: number;
  errors: number;
  latestSyncAt: string | null;
}

export interface ObservabilitySyncStatus {
  catalog: {
    products: ObservabilitySyncEntityStats;
    variations: ObservabilitySyncEntityStats;
    images: ObservabilitySyncEntityStats;
    priceHistory: ObservabilitySyncEntityStats;
    stockHistory: ObservabilitySyncEntityStats;
  };
  orders: ObservabilitySyncEntityStats;
  invoices: ObservabilitySyncEntityStats;
  fiscalEvents: ObservabilitySyncEntityStats;
  jobs: {
    attemptsLast24h: number;
    success: number;
    error: number;
    dead: number;
    retrying: number;
  };
}

export interface ObservabilityErrorItem {
  id: string;
  source: string;
  entityType: string;
  entityId: string | null;
  status: string;
  message: string;
  code: string | null;
  retryable: boolean | null;
  occurredAt: string;
  requestId: string | null;
  nextRecommendedAction: string;
}

export interface ObservabilityErrorSummary {
  count: number;
  highestSeverity: ObservabilitySeverity | null;
  items: ObservabilityErrorItem[];
}

export interface ObservabilityAlert {
  id: string;
  severity: ObservabilitySeverity;
  code: string;
  title: string;
  message: string;
  accountId?: string;
  source: string;
  entityType?: string;
  entityId?: string;
  createdAt: string;
  nextRecommendedAction: string;
  metadata?: Record<string, unknown>;
}

export interface HomologationReadiness {
  accountId: string;
  ready: boolean;
  checklist: {
    code: string;
    ready: boolean;
    message: string;
  }[];
  warnings: string[];
  blockers: string[];
  nextRecommendedAction: string;
}

export interface AccountOperationalStatus {
  accountId: string;
  accountSlug: string;
  active: boolean;
  blingOAuth: {
    authorized: boolean;
    hasAccessToken: boolean;
    hasRefreshToken: boolean;
    tokenExpiresAt: string | null;
    lastRefreshAt: string | null;
  };
  magazord: {
    configured: boolean;
    authStrategy: string;
    ready: boolean;
  };
  sync: ObservabilitySyncStatus;
  polling: ObservabilityPollingStatus;
  recentErrors: ObservabilityErrorSummary;
  alerts: ObservabilityAlert[];
  homologation: HomologationReadiness;
  warnings: string[];
  blockers: string[];
  nextRecommendedAction: string;
}

export interface GlobalOperationalStatus {
  app: {
    name: string;
    version: string;
    environment: string;
    uptimeSeconds: number;
    nodeVersion: string;
  };
  dependencies: ObservabilityDependenciesStatus;
  queues: ObservabilityQueueStatus[];
  accounts: {
    total: number;
    active: number;
    inactive: number;
    readyForBling: number;
    readyForMagazord: number;
  };
  polling: ObservabilityPollingStatus;
  sync: ObservabilitySyncStatus;
  recentErrors: ObservabilityErrorSummary;
  alerts: ObservabilityAlert[];
  security: {
    adminAuthEnabled: boolean;
    realSyncFlagsEnabled: string[];
  };
  warnings: string[];
  blockers: string[];
}

export interface ObservabilityErrorFilters {
  accountId?: string;
  source?: string;
  entityType?: string;
  since?: Date;
  limit?: number;
  offset?: number;
}
