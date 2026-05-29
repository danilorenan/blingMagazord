import { maskSensitiveData } from '../../src/common/utils/mask-sensitive-data';

describe('maskSensitiveData', () => {
  it('masks sensitive fields and preserves non-sensitive fields', () => {
    const value = {
      authorization: 'Bearer secret',
      access_token: 'access',
      refresh_token: 'refresh',
      password: 'password',
      nested: {
        api_key: 'api-key',
        name: 'Visible Store',
      },
    };

    expect(maskSensitiveData(value)).toEqual({
      authorization: '[REDACTED]',
      access_token: '[REDACTED]',
      refresh_token: '[REDACTED]',
      password: '[REDACTED]',
      nested: {
        api_key: '[REDACTED]',
        name: 'Visible Store',
      },
    });
  });
});
