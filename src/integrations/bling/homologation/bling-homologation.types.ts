export const REAL_BLING_WRITE_CONFIRMATION_PHRASE = 'I_UNDERSTAND_THIS_WRITES_TO_BLING';

export type BlingRealOperation = 'READ' | 'WRITE';

export interface BlingRealWriteConfirmationInput {
  confirmRealBlingWrite?: boolean;
  confirmationPhrase?: string;
  force?: boolean;
  magazordOrderId?: string;
}

export interface BlingRealOperationGuardEntity {
  magazordOrderId?: string;
  orderReference?: string;
  sku?: string;
}

export interface BlingRealOperationGuardStatus {
  accountId?: string;
  operation?: BlingRealOperation;
  realReadEnabled: boolean;
  realSyncEnabled: boolean;
  homologationMode: boolean;
  reportsEnabled: boolean;
  requiresConfirmation: boolean;
  allowedAccountSlugs: string[];
  allowedOrderIds: string[];
  allowedOrderReferences: string[];
  allowedSkus: string[];
  accountAllowed: boolean;
  accountActive?: boolean;
  oauthReady?: boolean;
  orderAllowed: boolean;
  skuAllowed: boolean;
  blocked: boolean;
  blockers: string[];
  warnings: string[];
}

export interface BlingHomologationReport {
  accountId: string;
  generatedAt: string;
  blingOAuthStatus: unknown;
  accountReadiness: unknown;
  guardStatus: BlingRealOperationGuardStatus;
  orderReadiness?: unknown;
  orderPayloadValidation?: unknown;
  invoiceReadiness?: unknown;
  lastOrderSyncLog?: unknown;
  lastOrderJobAttempts?: unknown[];
  lastInvoicePollingRuns?: unknown[];
  warnings: string[];
  blockers: string[];
  nextRecommendedAction: string;
}
