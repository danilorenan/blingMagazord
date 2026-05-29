export const REAL_ORDER_PILOT_CONFIRMATION_PHRASE =
  'I_UNDERSTAND_THIS_CREATES_ONE_REAL_BLING_ORDER';

export const REAL_ORDER_PILOT_WARNING_ACCEPTANCE_PHRASE =
  'I_ACCEPT_CUSTOMER_PAYMENT_WARNINGS_FOR_ONE_ORDER';

export const REAL_ORDER_PILOT_CONTACT_CONFIRMATION_PHRASE =
  'I_UNDERSTAND_THIS_CREATES_ONE_REAL_BLING_CONTACT';

export const REAL_ORDER_PILOT_WARNINGS_REQUIRING_ACCEPTANCE = [
  'CUSTOMER_DOCUMENT_MISSING',
  'PAYMENT_NOT_PREPARED_IN_MAPPING',
] as const;

export interface RealOrderPilotValidationResult {
  ready: boolean;
  blockers: string[];
  warnings: string[];
  nextRecommendedAction: string;
}

export interface RealOrderPilotOrderContext {
  accountId: string;
  magazordOrderId: string;
  skus: string[];
  itemCount: number;
  hasLocalOrder: boolean;
  hasBlingOrderId: boolean;
}
