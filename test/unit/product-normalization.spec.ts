import {
  calculateProductSourceHash,
  normalizeDimension,
  normalizeEan,
  normalizeNcm,
  normalizePrice,
  normalizeProductName,
  normalizeSku,
  normalizeWeight,
} from '../../src/domain/products/product-normalization';

describe('product normalization', () => {
  it('normalizes SKU and rejects empty values', () => {
    expect(normalizeSku('  SKU-001\u200B ')).toBe('SKU-001');
    expect(() => normalizeSku('   ')).toThrow('SKU cannot be empty');
  });

  it('normalizes product name and rejects empty values', () => {
    expect(normalizeProductName(' Produto   Teste ')).toBe('Produto Teste');
    expect(() => normalizeProductName('   ')).toThrow('Product name cannot be empty');
  });

  it('normalizes EAN and NCM defensively', () => {
    expect(normalizeEan('789-1234567895')).toBe('7891234567895');
    expect(normalizeEan('123')).toBeNull();
    expect(normalizeNcm('6104.42.00')).toBe('61044200');
    expect(normalizeNcm('6104')).toBeNull();
  });

  it('normalizes numeric fields and rejects negatives', () => {
    expect(normalizeWeight('0.5')).toBe(0.5);
    expect(normalizeDimension('10')).toBe(10);
    expect(normalizePrice('99.90')).toBe(99.9);
    expect(() => normalizeWeight(-1)).toThrow();
    expect(() => normalizeDimension(-1)).toThrow();
    expect(() => normalizePrice(-1)).toThrow();
  });

  it('calculates deterministic source hashes independent of object key order', () => {
    const first = calculateProductSourceHash({ sku: 'SKU-001', name: 'Produto', price: 10 });
    const second = calculateProductSourceHash({ price: 10, name: 'Produto', sku: 'SKU-001' });
    const third = calculateProductSourceHash({ sku: 'SKU-002', name: 'Produto', price: 10 });
    expect(first).toBe(second);
    expect(first).not.toBe(third);
  });
});
