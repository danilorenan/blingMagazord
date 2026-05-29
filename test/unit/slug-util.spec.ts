import { assertValidSlug, generateSlug } from '../../src/domain/accounts/slug.util';

describe('slug util', () => {
  it('generates slug from a normal name', () => {
    expect(generateSlug('Minha Loja Teste')).toBe('minha-loja-teste');
  });

  it('removes accents', () => {
    expect(generateSlug('Loja São João')).toBe('loja-sao-joao');
  });

  it('removes invalid symbols', () => {
    expect(generateSlug('Loja @#$ Teste!!!')).toBe('loja-teste');
  });

  it('rejects empty slug', () => {
    expect(() => generateSlug('@@@')).toThrow('Invalid integration account slug');
  });

  it('accepts valid slug', () => {
    expect(() => {
      assertValidSlug('minha-loja-123');
    }).not.toThrow();
  });
});
