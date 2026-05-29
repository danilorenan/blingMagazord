import { Request } from 'express';

export const ADMIN_AUTH_METADATA_KEYS = {
  skip: 'adminAuth:skip',
  scopes: 'adminAuth:scopes',
  sensitive: 'adminAuth:sensitive',
} as const;

export type AdminAuthMethod = 'API_KEY';
export type AdminOperation = 'READ' | 'WRITE';

export interface AdminAuthContext {
  authenticated: boolean;
  method: AdminAuthMethod;
  scopes: string[];
}

export interface AdminAuthenticatedRequest extends Request {
  adminAuth?: AdminAuthContext;
}

export interface AdminAuthStatus {
  adminAuthEnabled: boolean;
  authHeaderName: string;
  apiKeyHashConfigured: boolean;
  plaintextDevKeyAllowed: boolean;
  auditEnabled: boolean;
  rateLimitEnabled: boolean;
  scopeEnforcementEnabled: boolean;
  ipAllowlistConfigured: boolean;
  productionRequiresAuth: boolean;
  httpsRequiredInProduction: boolean;
  warnings: string[];
}

export interface AdminAuditEventInput {
  requestId?: string;
  method?: string;
  path?: string;
  ip?: string;
  userAgent?: string;
  authMethod?: AdminAuthMethod;
  scopes?: string[];
  status: 'SUCCESS' | 'FAILED' | 'DENIED' | 'RATE_LIMITED';
  reason?: string;
}

export interface AdminRateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: Date;
  retryAfterSeconds: number;
}
