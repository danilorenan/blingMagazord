import { BlingOrderPayload } from '../../integrations/bling/orders/bling-orders.types';

export interface OrderBlingSyncOptions {
  force?: boolean;
  validateRealPayload?: boolean;
  resolveProviderContract?: boolean;
}

export type OrderBlingSyncAction =
  | 'CREATED'
  | 'SKIPPED'
  | 'UPDATED'
  | 'DRY_RUN'
  | 'LINKED_AFTER_PROVIDER_SUCCESS';

export interface OrderBlingSyncResult {
  orderMappingId: string;
  magazordOrderId: string;
  orderNumber?: string | null;
  blingOrderId?: string | null;
  action: OrderBlingSyncAction;
  status: string;
  ready: boolean;
  warnings: string[];
  blockers: string[];
  payloadPreview?: BlingOrderPayload;
  routing?: unknown;
  durationMs: number;
}

export interface OrderBlingPayloadValidationIssue {
  path: string;
  message: string;
}

export interface OrderBlingRealPayloadValidationResult {
  validForRealExecution: boolean;
  blockers: string[];
  warnings: string[];
  suspectedRiskFields: string[];
  localValidationErrors: OrderBlingPayloadValidationIssue[];
}
