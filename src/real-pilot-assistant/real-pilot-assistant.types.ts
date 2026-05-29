import { RealPilotStepKey } from '../real-pilot/real-pilot.types';

export const REAL_PILOT_ASSISTANT_SAFE_STEPS: RealPilotStepKey[] = [
  'PRECHECK_ADMIN_AUTH',
  'PRECHECK_BACKUP',
  'PRECHECK_PRODUCTION_READINESS',
  'PRECHECK_OBSERVABILITY',
  'PRECHECK_RECONCILIATION',
  'PRECHECK_ACCOUNT',
  'DRY_RUN_CATALOG',
  'DRY_RUN_ORDER_TO_BLING',
  'DRY_RUN_INVOICE_TO_MAGAZORD',
  'OPTIONAL_FISCAL_EVENT_DRY_RUN',
  'FINAL_RECONCILIATION',
  'FINAL_REPORT',
];

export const REAL_PILOT_ASSISTANT_DEFAULT_SEQUENCE: RealPilotStepKey[] = [
  'PRECHECK_ADMIN_AUTH',
  'PRECHECK_BACKUP',
  'PRECHECK_PRODUCTION_READINESS',
  'PRECHECK_OBSERVABILITY',
  'PRECHECK_RECONCILIATION',
  'PRECHECK_ACCOUNT',
  'DRY_RUN_CATALOG',
  'DRY_RUN_ORDER_TO_BLING',
  'DRY_RUN_INVOICE_TO_MAGAZORD',
  'FINAL_RECONCILIATION',
  'FINAL_REPORT',
];

export interface PilotAssistantSetupInput {
  accountId: string;
  mode: 'DRY_RUN_ONLY' | 'REAL_CONTROLLED';
  allowedSkus?: string[];
  allowedMagazordOrderIds?: string[];
  allowedBlingInvoiceIds?: string[];
  allowedAccessKeys?: string[];
}
