export const REAL_PILOT_CONFIRMATION_PHRASE = 'I_UNDERSTAND_THIS_IS_A_REAL_PILOT';

export const REAL_PILOT_STEP_KEYS = [
  'PRECHECK_ADMIN_AUTH',
  'PRECHECK_BACKUP',
  'PRECHECK_PRODUCTION_READINESS',
  'PRECHECK_OBSERVABILITY',
  'PRECHECK_RECONCILIATION',
  'PRECHECK_ACCOUNT',
  'DRY_RUN_CATALOG',
  'REAL_SYNC_CATALOG',
  'DRY_RUN_ORDER_TO_BLING',
  'REAL_SYNC_ORDER_TO_BLING',
  'MANUAL_VERIFY_ORDER_IN_BLING',
  'READ_REAL_BLING_INVOICE',
  'PREPARE_INVOICE',
  'DRY_RUN_INVOICE_TO_MAGAZORD',
  'REAL_SYNC_INVOICE_TO_MAGAZORD',
  'MANUAL_VERIFY_INVOICE_IN_MAGAZORD',
  'OPTIONAL_FISCAL_EVENT_DRY_RUN',
  'OPTIONAL_FISCAL_EVENT_REAL_SYNC',
  'FINAL_RECONCILIATION',
  'FINAL_REPORT',
] as const;

export type RealPilotStepKey = (typeof REAL_PILOT_STEP_KEYS)[number];

export interface PilotStepDefinition {
  stepKey: RealPilotStepKey;
  stepOrder: number;
  title: string;
  description: string;
  requiresConfirmation: boolean;
  requiresManualVerification: boolean;
  realWrite: boolean;
  dryRunStepKey?: RealPilotStepKey;
  optional?: boolean;
}

export interface RealPilotCreateInput {
  accountId: string;
  name: string;
  mode: 'DRY_RUN_ONLY' | 'REAL_CONTROLLED';
  allowedSkus?: string[];
  allowedMagazordOrderIds?: string[];
  allowedBlingInvoiceIds?: string[];
  allowedAccessKeys?: string[];
  notes?: string;
}

export interface RealPilotConfirmationInput {
  confirmRealPilot?: boolean;
  confirmationPhrase?: string;
  force?: boolean;
}

export interface RealPilotManualVerifyInput {
  verified: boolean;
  note?: string;
}

export interface RealPilotAbortInput {
  reason: string;
}

export interface RealPilotGuardStatus {
  enabled: boolean;
  adminEndpointsEnabled: boolean;
  requireAdminAuth: boolean;
  accountAllowed: boolean;
  blockers: string[];
  warnings: string[];
  limits: {
    maxProducts: number;
    maxOrders: number;
    maxInvoices: number;
    maxFiscalEvents: number;
  };
  realOperations: {
    magazordWriteAllowed: boolean;
    blingWriteAllowed: boolean;
    blingReadAllowed: boolean;
    magazordReadAllowed: boolean;
  };
}
