import { CryptoService } from '../../src/security/crypto.service';
import { IntegrationAccountService } from '../../src/domain/accounts/integration-account.service';

const config = {
  encryptionKey: 'base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
  encryptionKeyVersion: 'v1',
  environment: 'test',
};

function makeAccount(overrides: Record<string, unknown> = {}) {
  const now = new Date('2026-05-15T10:00:00.000Z');

  return {
    id: 'account-1',
    name: 'Loja Teste',
    slug: 'loja-teste',
    active: true,
    blingAccessTokenEncrypted: null,
    blingRefreshTokenEncrypted: null,
    blingTokenExpiresAt: null,
    blingClientIdEncrypted: null,
    blingClientSecretEncrypted: null,
    magazordBaseUrl: null,
    magazordApiTokenEncrypted: null,
    magazordApiSecretEncrypted: null,
    magazordAuthStrategy: 'BEARER_TOKEN',
    settings: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe('IntegrationAccountService', () => {
  const crypto = new CryptoService(config as never);
  const repository = {
    create: jest.fn(),
    update: jest.fn(),
    findById: jest.fn(),
    findBySlug: jest.fn(),
    findMany: jest.fn(),
    existsBySlug: jest.fn(),
    deactivate: jest.fn(),
    reactivate: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    repository.existsBySlug.mockResolvedValue(false);
  });

  function createService(): IntegrationAccountService {
    return new IntegrationAccountService(repository as never, crypto);
  }

  it('creates account with encrypted credentials', async () => {
    repository.create.mockImplementation(async (input) =>
      makeAccount({
        ...input,
        id: 'account-1',
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    );

    const result = await createService().createAccount({
      name: 'Loja Teste',
      blingClientId: 'client-id',
      blingClientSecret: 'client-secret',
      magazordBaseUrl: 'https://example.magazord.com.br',
      magazordApiToken: 'api-token',
      magazordApiSecret: 'api-secret',
      magazordAuthStrategy: 'TOKEN_SECRET',
    });

    const createInput = repository.create.mock.calls[0]?.[0] as {
      blingClientIdEncrypted: string;
      magazordApiSecretEncrypted: string;
      magazordAuthStrategy: string;
    };
    expect(createInput.blingClientIdEncrypted).not.toContain('client-id');
    expect(createInput.magazordApiSecretEncrypted).not.toContain('api-secret');
    expect(createInput.magazordAuthStrategy).toBe('TOKEN_SECRET');
    expect(result).toMatchObject({
      slug: 'loja-teste',
      hasBlingClientId: true,
      hasBlingClientSecret: true,
      hasMagazordApiToken: true,
      hasMagazordApiSecret: true,
      magazordAuthStrategy: 'TOKEN_SECRET',
    });
    expect(JSON.stringify(result)).not.toContain('client-secret');
    expect(JSON.stringify(result)).not.toContain('api-token');
    expect(JSON.stringify(result)).not.toContain('api-secret');
    expect(JSON.stringify(result)).not.toContain('Encrypted');
  });

  it('returns decrypted credentials for internal use', async () => {
    repository.findById.mockResolvedValue(
      makeAccount({
        blingClientIdEncrypted: JSON.stringify(crypto.encryptPlainText('client-id')),
        blingClientSecretEncrypted: JSON.stringify(crypto.encryptPlainText('client-secret')),
        magazordBaseUrl: 'https://example.magazord.com.br',
        magazordApiTokenEncrypted: JSON.stringify(crypto.encryptPlainText('api-token')),
        magazordApiSecretEncrypted: JSON.stringify(crypto.encryptPlainText('api-secret')),
        magazordAuthStrategy: 'TOKEN_SECRET',
      }),
    );

    await expect(
      createService().getAccountCredentialsForInternalUse('account-1'),
    ).resolves.toMatchObject({
      blingClientId: 'client-id',
      blingClientSecret: 'client-secret',
      magazordApiToken: 'api-token',
      magazordApiSecret: 'api-secret',
      magazordAuthStrategy: 'TOKEN_SECRET',
    });
  });

  it('update preserves credentials not sent', async () => {
    repository.findById.mockResolvedValue(makeAccount());
    repository.update.mockResolvedValue(makeAccount({ name: 'Novo Nome' }));

    await createService().updateAccount('account-1', { name: 'Novo Nome' });

    expect(repository.update).toHaveBeenCalledWith(
      'account-1',
      expect.objectContaining({
        blingClientIdEncrypted: undefined,
        blingClientSecretEncrypted: undefined,
        magazordApiSecretEncrypted: undefined,
      }),
    );
  });

  it('deactivates and reactivates account', async () => {
    repository.findById.mockResolvedValue(makeAccount());
    repository.deactivate.mockResolvedValue(makeAccount({ active: false }));
    repository.reactivate.mockResolvedValue(makeAccount({ active: true }));

    await expect(createService().deactivateAccount('account-1')).resolves.toMatchObject({
      active: false,
    });
    await expect(createService().reactivateAccount('account-1')).resolves.toMatchObject({
      active: true,
    });
  });

  it('detects Bling and Magazord readiness', async () => {
    repository.findById.mockResolvedValue(
      makeAccount({
        blingClientIdEncrypted: 'encrypted',
        blingClientSecretEncrypted: 'encrypted',
        magazordBaseUrl: 'https://example.magazord.com.br',
        magazordApiTokenEncrypted: 'encrypted',
        magazordApiSecretEncrypted: 'encrypted',
        magazordAuthStrategy: 'TOKEN_SECRET',
      }),
    );

    await expect(createService().validateAccountReadiness('account-1')).resolves.toMatchObject({
      readyForBlingAuth: true,
      readyForMagazordApi: true,
      missing: [],
    });
  });

  it('lists missing readiness fields', async () => {
    repository.findById.mockResolvedValue(makeAccount());

    await expect(createService().validateAccountReadiness('account-1')).resolves.toMatchObject({
      readyForBlingAuth: false,
      readyForMagazordApi: false,
      missing: ['blingClientId', 'blingClientSecret', 'magazordBaseUrl', 'magazordApiToken'],
    });
  });

  it('throws conflict for duplicated slug', async () => {
    repository.existsBySlug.mockResolvedValue(true);

    await expect(createService().createAccount({ name: 'Loja Teste' })).rejects.toThrow(
      'Integration account slug already exists',
    );
  });
});
