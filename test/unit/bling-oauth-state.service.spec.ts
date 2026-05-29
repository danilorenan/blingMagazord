import { BlingOAuthState } from '@prisma/client';
import {
  BlingOAuthStateExpiredError,
  BlingOAuthStateInvalidError,
} from '../../src/integrations/bling/auth/bling-auth.errors';
import {
  BlingOAuthStateRepository,
  CreateBlingOAuthStateParams,
} from '../../src/integrations/bling/auth/bling-oauth-state.repository';
import { BlingOAuthStateService } from '../../src/integrations/bling/auth/bling-oauth-state.service';

const future = new Date(Date.now() + 60_000);
const past = new Date(Date.now() - 60_000);

describe('BlingOAuthStateService', () => {
  let saved: CreateBlingOAuthStateParams | undefined;
  const repository = {
    create: jest.fn(async (data: CreateBlingOAuthStateParams) => {
      saved = data;
      return stateRow(data);
    }),
    findByStateHash: jest.fn<Promise<BlingOAuthState | null>, [string]>(),
    markUsed: jest.fn(async (id: string) =>
      stateRow({
        accountId: 'account-1',
        stateHash: 'hash',
        redirectUri: 'http://localhost/callback',
        status: 'USED',
        expiresAt: future,
        metadata: { id },
      }),
    ),
    markExpired: jest.fn(async (id: string) =>
      stateRow({
        accountId: 'account-1',
        stateHash: 'hash',
        redirectUri: 'http://localhost/callback',
        status: 'EXPIRED',
        expiresAt: past,
        metadata: { id },
      }),
    ),
    expireOldStates: jest.fn(async () => ({ count: 1 })),
  } satisfies Partial<BlingOAuthStateRepository>;
  let service: BlingOAuthStateService;

  beforeEach(() => {
    jest.clearAllMocks();
    saved = undefined;
    service = new BlingOAuthStateService(repository as unknown as BlingOAuthStateRepository);
  });

  it('generateState creates a random state and stores only its hash', async () => {
    const result = await service.generateState('account-1', 'http://localhost/callback', {
      requestId: 'req-1',
    });

    expect(result.state).toEqual(expect.any(String));
    expect(result.expiresAt.getTime()).toBeGreaterThan(Date.now());
    expect(saved?.accountId).toBe('account-1');
    expect(saved?.stateHash).toHaveLength(64);
    expect(saved?.stateHash).not.toBe(result.state);
    expect(JSON.stringify(saved)).not.toContain(result.state);
  });

  it('generates different states', async () => {
    const first = await service.generateState('account-1', 'http://localhost/callback');
    const second = await service.generateState('account-1', 'http://localhost/callback');

    expect(first.state).not.toBe(second.state);
  });

  it('validateAndConsumeState accepts a pending state', async () => {
    const hash = service.hashState('valid-state');
    repository.findByStateHash.mockResolvedValueOnce(
      stateRow({
        accountId: 'account-1',
        stateHash: hash,
        redirectUri: 'http://localhost/callback',
        status: 'PENDING',
        expiresAt: future,
      }),
    );

    await expect(service.validateAndConsumeState('valid-state')).resolves.toEqual({
      accountId: 'account-1',
      redirectUri: 'http://localhost/callback',
    });
  });

  it('rejects missing state', async () => {
    repository.findByStateHash.mockResolvedValueOnce(null);

    await expect(service.validateAndConsumeState('missing')).rejects.toBeInstanceOf(
      BlingOAuthStateInvalidError,
    );
  });

  it('rejects expired state and marks it expired', async () => {
    repository.findByStateHash.mockResolvedValueOnce(
      stateRow({
        accountId: 'account-1',
        stateHash: service.hashState('expired'),
        redirectUri: 'http://localhost/callback',
        status: 'PENDING',
        expiresAt: past,
      }),
    );

    await expect(service.validateAndConsumeState('expired')).rejects.toBeInstanceOf(
      BlingOAuthStateExpiredError,
    );
    expect(repository.markExpired).toHaveBeenCalled();
  });

  it('rejects already used state', async () => {
    repository.findByStateHash.mockResolvedValueOnce(
      stateRow({
        accountId: 'account-1',
        stateHash: service.hashState('used'),
        redirectUri: 'http://localhost/callback',
        status: 'USED',
        expiresAt: future,
      }),
    );

    await expect(service.validateAndConsumeState('used')).rejects.toBeInstanceOf(
      BlingOAuthStateInvalidError,
    );
  });

  it('markUsedByState marks state as used', async () => {
    repository.findByStateHash.mockResolvedValueOnce(
      stateRow({
        accountId: 'account-1',
        stateHash: service.hashState('valid'),
        redirectUri: 'http://localhost/callback',
        status: 'PENDING',
        expiresAt: future,
      }),
    );

    await service.markUsedByState('valid');

    expect(repository.markUsed).toHaveBeenCalledWith('state-1');
  });

  it('hashState is deterministic', () => {
    expect(service.hashState('same-state')).toBe(service.hashState('same-state'));
    expect(service.hashState('same-state')).not.toBe(service.hashState('other-state'));
  });
});

function stateRow(params: CreateBlingOAuthStateParams): BlingOAuthState {
  return {
    id: 'state-1',
    accountId: params.accountId,
    stateHash: params.stateHash,
    redirectUri: params.redirectUri,
    status: params.status ?? 'PENDING',
    expiresAt: params.expiresAt,
    usedAt: null,
    metadata: params.metadata === undefined ? null : JSON.parse(JSON.stringify(params.metadata)),
    createdAt: new Date('2026-05-15T10:00:00.000Z'),
    updatedAt: new Date('2026-05-15T10:00:00.000Z'),
  };
}
