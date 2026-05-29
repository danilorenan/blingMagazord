export type OrderRoutingStatus = 'RESOLVED' | 'AMBIGUOUS' | 'NOT_FOUND';

export type OrderRoutingMatchType =
  | 'RAW_FIELD_EQUALS'
  | 'RAW_FIELD_CONTAINS'
  | 'ALL_ITEMS_FIELD_EQUALS'
  | 'ANY_ITEM_FIELD_EQUALS'
  | 'SKU_PREFIX'
  | 'BRAND'
  | 'CATEGORY'
  | 'MANUAL_ORDER_ALLOWLIST';

export interface OrderRoutingRule {
  id: string;
  name: string;
  isActive: boolean;
  matchType: OrderRoutingMatchType;
  rawFieldPath?: string;
  expectedValue: string;
  targetBlingAccountId?: string;
  targetBlingAccountSlug?: string;
  priority: number;
  stopProcessing: boolean;
}

export interface OrderRoutingMatchedRule {
  id: string;
  name: string;
  matchType: OrderRoutingMatchType;
  rawFieldPath?: string;
  expectedValue: string;
  targetBlingAccountId?: string;
  targetBlingAccountSlug?: string;
  priority: number;
  evidence: {
    path?: string;
    value?: string;
    matchedBy: string;
  };
}

export interface OrderRoutingDecision {
  routingRequired: boolean;
  status: OrderRoutingStatus;
  sourceMagazordAccountId: string;
  magazordOrderId: string;
  targetBlingAccountId?: string;
  targetBlingAccountSlug?: string;
  matchedRules: OrderRoutingMatchedRule[];
  evidence: Record<string, unknown>;
  blockers: string[];
  warnings: string[];
  confidence: number;
}
