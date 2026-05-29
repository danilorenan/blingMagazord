import { buildExternalUrl, normalizeBaseUrl } from '../../src/http/external-http-url';

describe('external HTTP URL builder', () => {
  it('combines baseUrl without slash and path with slash', () => {
    expect(
      buildExternalUrl({
        baseUrl: 'https://api.example.com',
        path: '/products',
        environment: 'production',
      }),
    ).toBe('https://api.example.com/products');
  });

  it('combines baseUrl with slash and path without slash', () => {
    expect(
      buildExternalUrl({
        baseUrl: 'https://api.example.com/',
        path: 'products',
        environment: 'production',
      }),
    ).toBe('https://api.example.com/products');
  });

  it('adds and encodes query params', () => {
    expect(
      buildExternalUrl({
        baseUrl: 'https://api.example.com',
        path: '/products',
        query: { search: 'camiseta azul', page: 1, active: true },
        environment: 'production',
      }),
    ).toBe('https://api.example.com/products?search=camiseta+azul&page=1&active=true');
  });

  it('rejects malicious absolute path', () => {
    expect(() =>
      buildExternalUrl({
        baseUrl: 'https://api.example.com',
        path: 'https://evil.example.com/token',
        environment: 'production',
      }),
    ).toThrow('External HTTP path must be relative');
  });

  it('rejects invalid baseUrl', () => {
    expect(() => normalizeBaseUrl('not-url', false, 'production')).toThrow(
      'Invalid external HTTP baseUrl',
    );
  });

  it('blocks HTTP in production', () => {
    expect(() => normalizeBaseUrl('http://api.example.com', true, 'production')).toThrow(
      'External HTTP baseUrl must use HTTPS',
    );
  });

  it('allows HTTP in development only when enabled', () => {
    expect(normalizeBaseUrl('http://localhost:3001', true, 'development')).toBe(
      'http://localhost:3001',
    );
  });
});
