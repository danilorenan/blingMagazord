import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { createHash } from 'node:crypto';
import { Request } from 'express';
import { AppConfigService } from '../../config/app-config.service';
import { AdminScopeDeniedError } from './admin-auth.errors';
import { AdminAuthAuditService } from './admin-auth-audit.service';
import { AdminAuthService } from './admin-auth.service';
import { AdminRateLimitService } from './admin-rate-limit.service';
import {
  ADMIN_AUTH_METADATA_KEYS,
  AdminAuditEventInput,
  AdminAuthenticatedRequest,
} from './admin-auth.types';

@Injectable()
export class AdminAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly config: AppConfigService,
    private readonly adminAuthService: AdminAuthService,
    private readonly rateLimit: AdminRateLimitService,
    private readonly audit: AdminAuthAuditService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AdminAuthenticatedRequest>();
    const path = getRequestPath(request);

    if (!path.startsWith('/admin')) {
      return true;
    }

    const skipAuth = this.reflector.getAllAndOverride<boolean>(ADMIN_AUTH_METADATA_KEYS.skip, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (skipAuth) {
      return true;
    }

    if (!this.config.adminAuthEnabled) {
      return true;
    }

    await this.consumeRateLimit(request, path);

    try {
      const authContext = this.adminAuthService.authenticateRequest(request);
      const metadataScopes = this.reflector.getAllAndOverride<string[] | undefined>(
        ADMIN_AUTH_METADATA_KEYS.scopes,
        [context.getHandler(), context.getClass()],
      );
      const requiredScopes =
        metadataScopes ?? this.adminAuthService.getRequiredScopesForPath(path, request.method);

      if (!this.adminAuthService.hasRequiredScopes(authContext.scopes, requiredScopes)) {
        await this.audit.record(
          'admin_scope_denied',
          buildAuditInput(request, {
            status: 'DENIED',
            authMethod: authContext.method,
            scopes: authContext.scopes,
            reason: 'scope_denied',
          }),
        );
        throw new AdminScopeDeniedError(requiredScopes);
      }

      request.adminAuth = authContext;
      await this.audit.record(
        'admin_auth_success',
        buildAuditInput(request, {
          status: 'SUCCESS',
          authMethod: authContext.method,
          scopes: authContext.scopes,
        }),
      );

      const sensitive = this.reflector.getAllAndOverride<boolean>(
        ADMIN_AUTH_METADATA_KEYS.sensitive,
        [context.getHandler(), context.getClass()],
      );

      if (sensitive) {
        await this.audit.record(
          'admin_sensitive_operation_accessed',
          buildAuditInput(request, {
            status: 'SUCCESS',
            authMethod: authContext.method,
            scopes: authContext.scopes,
          }),
        );
      }

      return true;
    } catch (error) {
      if (error instanceof AdminScopeDeniedError) {
        throw error;
      }

      await this.audit.record(
        'admin_auth_failed',
        buildAuditInput(request, {
          status: 'FAILED',
          reason: this.adminAuthService.sanitizeAuthFailure(error).code,
        }),
      );
      throw error;
    }
  }

  private async consumeRateLimit(request: Request, path: string): Promise<void> {
    if (!this.config.adminAuthRateLimitEnabled) {
      return;
    }

    try {
      this.rateLimit.consume(`${hashValue(request.ip ?? 'unknown')}:${request.method}:${path}`);
    } catch (error) {
      await this.audit.record(
        'admin_rate_limited',
        buildAuditInput(request, {
          status: 'RATE_LIMITED',
          reason: 'rate_limited',
        }),
      );
      throw error;
    }
  }
}

function getRequestPath(request: Request): string {
  return request.path || request.url.split('?')[0] || '';
}

function buildAuditInput(
  request: Request,
  extra: {
    status: 'SUCCESS' | 'FAILED' | 'DENIED' | 'RATE_LIMITED';
    authMethod?: 'API_KEY';
    scopes?: string[];
    reason?: string;
  },
): AdminAuditEventInput {
  const userAgent = getHeaderValue(request.headers['user-agent']);
  const requestId = getHeaderValue(request.headers['x-request-id']);

  return {
    requestId,
    method: request.method,
    path: getRequestPath(request),
    ip: request.ip,
    userAgent,
    ...extra,
  };
}

function hashValue(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function getHeaderValue(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) {
    return value[0];
  }

  return value;
}
