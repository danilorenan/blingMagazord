import {
  BlingOAuthCallbackQuerySchema,
  BlingTokenResponseSchema,
} from '../../src/integrations/bling/auth/bling-auth.schemas';

describe('Bling auth schemas', () => {
  it('accepts a valid token response', () => {
    const result = BlingTokenResponseSchema.parse({
      access_token: 'access-token',
      refresh_token: 'refresh-token',
      expires_in: 3600,
      token_type: 'Bearer',
      scope: 'read write',
    });

    expect(result.access_token).toBe('access-token');
    expect(result.token_type).toBe('Bearer');
  });

  it('rejects token response without access_token', () => {
    expect(() =>
      BlingTokenResponseSchema.parse({ refresh_token: 'refresh-token', expires_in: 3600 }),
    ).toThrow();
  });

  it('rejects token response without refresh_token', () => {
    expect(() =>
      BlingTokenResponseSchema.parse({ access_token: 'access-token', expires_in: 3600 }),
    ).toThrow();
  });

  it('rejects invalid expires_in', () => {
    expect(() =>
      BlingTokenResponseSchema.parse({
        access_token: 'access-token',
        refresh_token: 'refresh-token',
        expires_in: 0,
      }),
    ).toThrow();
  });

  it('accepts callback with code and state', () => {
    expect(BlingOAuthCallbackQuerySchema.parse({ code: 'code-1', state: 'state-1' })).toEqual({
      code: 'code-1',
      state: 'state-1',
    });
  });

  it('rejects callback without state when there is no provider error', () => {
    expect(() => BlingOAuthCallbackQuerySchema.parse({ code: 'code-1' })).toThrow();
  });

  it('rejects callback without code when there is no provider error', () => {
    expect(() => BlingOAuthCallbackQuerySchema.parse({ state: 'state-1' })).toThrow();
  });

  it('accepts callback provider error without code/state', () => {
    expect(BlingOAuthCallbackQuerySchema.parse({ error: 'access_denied' })).toEqual({
      error: 'access_denied',
    });
  });
});
