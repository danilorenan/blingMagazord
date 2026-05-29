import {
  buildCategoryPath,
  calculateCatalogHash,
  normalizeAttributeName,
  normalizeCatalogName,
  normalizeCategoryPath,
} from '../../src/domain/catalog/catalog-normalization';

describe('catalog normalization', () => {
  it('normalizes catalog names', () => {
    expect(normalizeCatalogName('  Móda   Feminína  ')).toBe('moda feminina');
    expect(normalizeCatalogName('Marca 123')).toBe('marca 123');
  });

  it('normalizes category paths from array, greater-than and slash separators', () => {
    expect(normalizeCategoryPath(['Moda', 'Feminino', 'Vestidos'])).toBe('moda/feminino/vestidos');
    expect(normalizeCategoryPath('Moda > Feminino > Vestidos')).toBe('moda/feminino/vestidos');
    expect(normalizeCategoryPath('Moda/Feminino/Vestidos')).toBe('moda/feminino/vestidos');
  });

  it('builds category paths and normalizes attribute names', () => {
    expect(buildCategoryPath(['Casa', 'Decoração'])).toBe('casa/decoracao');
    expect(normalizeAttributeName('  Côr  ')).toBe('cor');
  });

  it('calculates deterministic hashes and ignores object key order', () => {
    const first = calculateCatalogHash({ name: 'Vestidos', path: ['Moda', 'Feminino'] });
    const second = calculateCatalogHash({ path: ['Moda', 'Feminino'], name: 'Vestidos' });
    const changed = calculateCatalogHash({ name: 'Calças', path: ['Moda', 'Feminino'] });

    expect(first).toBe(second);
    expect(first).not.toBe(changed);
  });
});
