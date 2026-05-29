import { AdminAuthAuditService } from '../../src/security/admin-auth/admin-auth-audit.service';
import { AdminAuthService } from '../../src/security/admin-auth/admin-auth.service';
import { AdminRateLimitService } from '../../src/security/admin-auth/admin-rate-limit.service';
import {
  AdminAuthInvalidApiKeyError,
  AdminAuthNotConfiguredError,
  AdminRateLimitExceededError,
} from '../../src/security/admin-auth/admin-auth.errors';
import {
  hashAdminApiKey,
  maskAdminApiKey,
  normalizeAdminApiKeyHash,
  verifyAdminApiKey,
} from '../../src/security/admin-auth/admin-api-key.util';
import { redactSensitiveData } from '../../src/security/secret-redaction.service';

function createConfig(overrides: Record<string, unknown> = {}) {
  const values: Record<string, unknown> = {
    environment: 'test',
    adminAuthEnabled: true,
    adminAuthHeaderName: 'x-admin-api-key',
    adminAuthApiKeyHash: hashAdminApiKey('correct-key'),
    adminAuthAllowPlaintextDevKey: false,
    adminAuthDevApiKey: '',
    adminAuthRequiredInProduction: true,
    adminAuthAuditEnabled: true,
    adminAuthRateLimitEnabled: true,
    adminAuthRateLimitWindowSeconds: 60,
    adminAuthRateLimitMaxRequests: 2,
    adminAuthIpAllowlist: [],
    adminAuthRequireHttpsInProduction: true,
    adminAuthScopeHeaderName: 'x-admin-scope',
    adminAuthDefaultScopes: ['admin:read', 'admin:write'],
    adminAuthEnforceScopes: true,
    ...overrides,
  };

  return new Proxy(
    {},
    {
      get: (_target, property: string) => values[property],
    },
  );
}

describe('admin-api-key.util', () => {
  it('hashes and verifies admin API keys safely', () => {
    const hash = hashAdminApiKey('secret-value');

    expect(hash).toMatch(/^sha256:[a-f0-9]{64}$/);
    expect(normalizeAdminApiKeyHash(hash)).toHaveLength(64);
    expect(normalizeAdminApiKeyHash(hash.replace('sha256:', ''))).toHaveLength(64);
    expect(verifyAdminApiKey('secret-value', hash)).toBe(true);
    expect(verifyAdminApiKey('wrong-value', hash)).toBe(false);
    expect(verifyAdminApiKey('', hash)).toBe(false);
    expect(verifyAdminApiKey('secret-value', 'invalid')).toBe(false);
    expect(maskAdminApiKey('secret-value')).not.toContain('secret-value');
  });
});

describe('AdminAuthService', () => {
  it('allows disabled auth in test and rejects unsafe production config', () => {
    expect(() => {
      new AdminAuthService(
        createConfig({ adminAuthEnabled: false }) as never,
      ).assertConfiguredForEnvironment();
    }).not.toThrow();

    expect(() => {
      new AdminAuthService(
        createConfig({ environment: 'production', adminAuthEnabled: false }) as never,
      ).assertConfiguredForEnvironment();
    }).toThrow(AdminAuthNotConfiguredError);

    expect(() => {
      new AdminAuthService(
        createConfig({
          environment: 'production',
          adminAuthEnabled: true,
          adminAuthApiKeyHash: '',
        }) as never,
      ).assertConfiguredForEnvironment();
    }).toThrow(AdminAuthNotConfiguredError);
  });

  it('authenticates API key and does not expose hash in status', () => {
    const service = new AdminAuthService(createConfig() as never);
    const request = {
      headers: { 'x-admin-api-key': 'correct-key' },
      ip: '127.0.0.1',
      secure: false,
    };

    expect(service.authenticateRequest(request as never)).toMatchObject({
      authenticated: true,
      method: 'API_KEY',
      scopes: ['admin:read', 'admin:write'],
    });
    expect(() =>
      service.authenticateRequest({
        ...request,
        headers: { 'x-admin-api-key': 'wrong-key' },
      } as never),
    ).toThrow(AdminAuthInvalidApiKeyError);

    expect(JSON.stringify(service.getAuthStatus())).not.toContain('correct-key');
    expect(JSON.stringify(service.getAuthStatus())).not.toContain(hashAdminApiKey('correct-key'));
  });

  it('enforces exact IP allowlist and scoped access', () => {
    const service = new AdminAuthService(
      createConfig({
        adminAuthIpAllowlist: ['127.0.0.1'],
        adminAuthDefaultScopes: ['admin:read'],
      }) as never,
    );

    expect(service.isIpAllowed('127.0.0.1')).toBe(true);
    expect(service.isIpAllowed('::ffff:127.0.0.1')).toBe(true);
    expect(service.isIpAllowed('10.0.0.10')).toBe(false);
    expect(service.hasRequiredScopes(['admin:read'], ['security:read'])).toBe(true);
    expect(service.hasRequiredScopes(['admin:read'], ['jobs:write'])).toBe(false);
  });
});

describe('AdminRateLimitService', () => {
  it('limits requests inside a fixed window without raw API key material', () => {
    const service = new AdminRateLimitService(
      createConfig({
        adminAuthRateLimitWindowSeconds: 60,
        adminAuthRateLimitMaxRequests: 1,
      }) as never,
    );

    expect(service.consume('safe-hash-key').allowed).toBe(true);
    expect(() => service.consume('safe-hash-key')).toThrow(AdminRateLimitExceededError);
    service.reset('safe-hash-key');
    expect(service.consume('safe-hash-key').allowed).toBe(true);
  });
});

describe('AdminAuthAuditService', () => {
  it('records admin audit event without request secrets', async () => {
    const create = jest.fn().mockResolvedValue({});
    const service = new AdminAuthAuditService(
      createConfig() as never,
      {
        systemEvent: { create },
      } as never,
    );

    await service.record('admin_auth_success', {
      status: 'SUCCESS',
      method: 'GET',
      path: '/admin/system-info',
      ip: '127.0.0.1',
      userAgent: 'jest',
      scopes: ['admin:read'],
    });

    const payload = JSON.stringify(create.mock.calls[0]);
    expect(payload).not.toContain('x-admin-api-key');
    expect(payload).not.toContain('correct-key');
    expect(payload).toContain('admin_auth_success');
  });
});

describe('admin auth redaction', () => {
  it('redacts admin API key fields', () => {
    const redacted = redactSensitiveData({
      headers: {
        'x-admin-api-key': 'secret-admin-key',
        authorization: 'Bearer token',
        cookie: 'session=secret',
      },
      ADMIN_AUTH_API_KEY_HASH: 'sha256:abc',
      ADMIN_AUTH_DEV_API_KEY: 'dev-secret',
    });

    expect(JSON.stringify(redacted)).not.toContain('secret-admin-key');
    expect(JSON.stringify(redacted)).not.toContain('dev-secret');
    expect(JSON.stringify(redacted)).not.toContain('Bearer token');
  });
});
