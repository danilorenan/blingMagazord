import { Injectable, OnModuleInit } from '@nestjs/common';
import { Request } from 'express';
import { AppConfigService } from '../../config/app-config.service';
import {
  AdminAuthInvalidApiKeyError,
  AdminAuthNotConfiguredError,
  AdminAuthRequiredError,
  AdminHttpsRequiredError,
  AdminIpNotAllowedError,
} from './admin-auth.errors';
import { hashAdminApiKey, verifyAdminApiKey } from './admin-api-key.util';
import { AdminAuthContext, AdminAuthStatus } from './admin-auth.types';

@Injectable()
export class AdminAuthService implements OnModuleInit {
  constructor(private readonly config: AppConfigService) {}

  onModuleInit(): void {
    this.assertConfiguredForEnvironment();
  }

  isEnabled(): boolean {
    return this.config.adminAuthEnabled;
  }

  getAuthStatus(): AdminAuthStatus {
    const warnings: string[] = [];

    if (!this.config.adminAuthEnabled) {
      warnings.push('ADMIN_AUTH_DISABLED');
    }

    if (!this.config.adminAuthApiKeyHash && !this.canUsePlaintextDevKey()) {
      warnings.push('ADMIN_AUTH_API_KEY_HASH_NOT_CONFIGURED');
    }

    if (this.config.adminAuthAllowPlaintextDevKey) {
      warnings.push('PLAINTEXT_DEV_KEY_ALLOWED_OUTSIDE_PRODUCTION_ONLY');
    }

    return {
      adminAuthEnabled: this.config.adminAuthEnabled,
      authHeaderName: this.config.adminAuthHeaderName,
      apiKeyHashConfigured: this.config.adminAuthApiKeyHash.length > 0,
      plaintextDevKeyAllowed: this.config.adminAuthAllowPlaintextDevKey,
      auditEnabled: this.config.adminAuthAuditEnabled,
      rateLimitEnabled: this.config.adminAuthRateLimitEnabled,
      scopeEnforcementEnabled: this.config.adminAuthEnforceScopes,
      ipAllowlistConfigured: this.config.adminAuthIpAllowlist.length > 0,
      productionRequiresAuth: this.config.adminAuthRequiredInProduction,
      httpsRequiredInProduction: this.config.adminAuthRequireHttpsInProduction,
      warnings,
    };
  }

  authenticateRequest(request: Request): AdminAuthContext {
    this.assertHttpsAllowed(request);
    this.assertIpAllowed(request);
    const apiKey = this.extractApiKey(request);

    if (!this.verifyApiKey(apiKey)) {
      throw new AdminAuthInvalidApiKeyError();
    }

    return {
      authenticated: true,
      method: 'API_KEY',
      scopes: this.extractScopes(),
    };
  }

  verifyApiKey(apiKey: string): boolean {
    const configuredHash = this.config.adminAuthApiKeyHash;

    if (configuredHash.length > 0) {
      return verifyAdminApiKey(apiKey, configuredHash);
    }

    if (this.canUsePlaintextDevKey()) {
      return verifyAdminApiKey(apiKey, hashAdminApiKey(this.config.adminAuthDevApiKey));
    }

    throw new AdminAuthNotConfiguredError();
  }

  assertConfiguredForEnvironment(): void {
    if (
      this.isProductionLike() &&
      this.config.adminAuthRequiredInProduction &&
      !this.config.adminAuthEnabled
    ) {
      throw new AdminAuthNotConfiguredError('ADMIN_AUTH_ENABLED must be true in production');
    }

    if (this.isProductionLike() && this.config.adminAuthAllowPlaintextDevKey) {
      throw new AdminAuthNotConfiguredError(
        'ADMIN_AUTH_ALLOW_PLAINTEXT_DEV_KEY is not allowed in production',
      );
    }

    if (
      this.isProductionLike() &&
      this.config.adminAuthEnabled &&
      this.config.adminAuthApiKeyHash.length === 0
    ) {
      throw new AdminAuthNotConfiguredError(
        'ADMIN_AUTH_API_KEY_HASH is required when admin auth is enabled in production',
      );
    }

    if (
      this.config.adminAuthEnabled &&
      this.config.adminAuthApiKeyHash.length === 0 &&
      !this.canUsePlaintextDevKey()
    ) {
      throw new AdminAuthNotConfiguredError(
        'Admin auth is enabled but no API key hash is configured',
      );
    }
  }

  extractApiKey(request: Request): string {
    const configuredHeader = this.config.adminAuthHeaderName.toLowerCase();
    const value = request.headers[configuredHeader];
    const apiKey = Array.isArray(value) ? value[0] : value;

    if (typeof apiKey !== 'string' || apiKey.length === 0) {
      throw new AdminAuthRequiredError();
    }

    return apiKey;
  }

  extractScopes(): string[] {
    return this.config.adminAuthDefaultScopes;
  }

  isIpAllowed(ip: string | undefined): boolean {
    if (this.config.adminAuthIpAllowlist.length === 0) {
      return true;
    }

    const normalizedIp = normalizeIp(ip);
    return normalizedIp ? this.config.adminAuthIpAllowlist.includes(normalizedIp) : false;
  }

  assertIpAllowed(request: Request): void {
    if (!this.isIpAllowed(request.ip)) {
      throw new AdminIpNotAllowedError();
    }
  }

  assertHttpsAllowed(request: Request): void {
    if (!this.config.adminAuthRequireHttpsInProduction || !this.isProductionLike()) {
      return;
    }

    const forwardedProto = request.headers['x-forwarded-proto'];
    const forwardedProtoValue = Array.isArray(forwardedProto) ? forwardedProto[0] : forwardedProto;

    if (request.secure || forwardedProtoValue === 'https') {
      return;
    }

    throw new AdminHttpsRequiredError();
  }

  sanitizeAuthFailure(error: unknown): { code: string; message: string } {
    if (error instanceof Error) {
      return {
        code: 'ADMIN_AUTH_FAILURE',
        message: error.message,
      };
    }

    return {
      code: 'ADMIN_AUTH_FAILURE',
      message: 'Admin authentication failed',
    };
  }

  getRequiredScopesForPath(path: string, method: string): string[] {
    const operation =
      method.toUpperCase() === 'GET' || method.toUpperCase() === 'HEAD' ? 'read' : 'write';

    if (path.startsWith('/admin/security')) {
      return [`security:${operation}`];
    }
    if (path.startsWith('/admin/jobs')) {
      return [`jobs:${operation}`];
    }
    if (path.startsWith('/admin/polling')) {
      return [`polling:${operation}`];
    }
    if (path.includes('/homologation')) {
      return [`homologation:${operation}`];
    }
    if (path.startsWith('/admin/integration-accounts') || path.startsWith('/admin/bling/auth')) {
      return [`accounts:${operation}`];
    }
    if (path.startsWith('/admin/invoices')) {
      return [`invoices:${operation}`];
    }
    if (path.startsWith('/admin/fiscal-events')) {
      return [`fiscal-events:${operation}`];
    }
    if (path.startsWith('/admin/orders') || path.startsWith('/admin/magazord/orders')) {
      return [`orders:${operation}`];
    }
    if (
      path.startsWith('/admin/catalog') ||
      path.includes('/products') ||
      path.includes('/catalog')
    ) {
      return [`catalog:${operation}`];
    }

    return [`admin:${operation}`];
  }

  hasRequiredScopes(currentScopes: string[], requiredScopes: string[]): boolean {
    if (!this.config.adminAuthEnforceScopes || requiredScopes.length === 0) {
      return true;
    }

    return requiredScopes.every((required) => {
      if (currentScopes.includes(required)) {
        return true;
      }

      const [, operation] = required.split(':');
      return operation === 'write'
        ? currentScopes.includes('admin:write')
        : currentScopes.includes('admin:read') || currentScopes.includes('admin:write');
    });
  }

  private canUsePlaintextDevKey(): boolean {
    return (
      !this.isProductionLike() &&
      this.config.adminAuthAllowPlaintextDevKey &&
      this.config.adminAuthDevApiKey.length > 0
    );
  }

  private isProductionLike(): boolean {
    return this.config.environment === 'production';
  }
}

function normalizeIp(ip: string | undefined): string | null {
  if (!ip) {
    return null;
  }

  return ip.startsWith('::ffff:') ? ip.slice('::ffff:'.length) : ip;
}
