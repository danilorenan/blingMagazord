import {
  CanonicalAttributeSchema,
  CanonicalBrandSchema,
  CanonicalCategoryAttributeSchema,
  CanonicalCategorySchema,
  ManualAttributeMappingSchema,
  ManualBrandMappingSchema,
  ManualCategoryMappingSchema,
} from '../../src/domain/catalog/catalog.schemas';

describe('catalog schemas', () => {
  it('validates canonical category fields', () => {
    expect(
      CanonicalCategorySchema.parse({
        accountId: 'account-1',
        externalSource: 'BLING',
        externalId: 'cat-1',
        name: 'Vestidos',
        level: 0,
      }),
    ).toMatchObject({ name: 'Vestidos' });
    expect(() => CanonicalCategorySchema.parse({ externalSource: 'BLING' })).toThrow();
    expect(() =>
      CanonicalCategorySchema.parse({
        accountId: 'account-1',
        externalSource: 'BLING',
        externalId: 'cat-1',
        name: 'Vestidos',
        level: -1,
      }),
    ).toThrow();
  });

  it('validates canonical brand and attribute fields', () => {
    expect(
      CanonicalBrandSchema.parse({
        accountId: 'account-1',
        externalSource: 'MAGAZORD',
        externalId: 'brand-1',
        name: 'Minha Marca',
      }),
    ).toMatchObject({ name: 'Minha Marca' });
    expect(() =>
      CanonicalBrandSchema.parse({
        accountId: 'account-1',
        externalSource: 'MAGAZORD',
        externalId: 'brand-1',
        name: '',
      }),
    ).toThrow();

    expect(
      CanonicalAttributeSchema.parse({
        accountId: 'account-1',
        externalSource: 'BLING',
        externalId: 'cor',
        name: 'Cor',
        type: 'SELECT',
        values: ['Azul'],
      }),
    ).toMatchObject({ type: 'SELECT' });
    expect(() =>
      CanonicalAttributeSchema.parse({
        accountId: 'account-1',
        externalSource: 'BLING',
        externalId: 'cor',
        name: 'Cor',
        type: 'INVALID',
      }),
    ).toThrow();
  });

  it('validates category attribute contracts', () => {
    expect(
      CanonicalCategoryAttributeSchema.parse({
        accountId: 'account-1',
        categoryExternalId: 'cat-1',
        attributeExternalId: 'cor',
        position: 0,
      }),
    ).toMatchObject({ required: false });
    expect(() =>
      CanonicalCategoryAttributeSchema.parse({
        accountId: 'account-1',
        categoryExternalId: 'cat-1',
        attributeExternalId: 'cor',
        position: -1,
      }),
    ).toThrow();
  });

  it('validates manual mapping payloads', () => {
    expect(
      ManualCategoryMappingSchema.parse({
        blingCategoryId: 'bling-cat-1',
        name: 'Vestidos',
      }),
    ).toMatchObject({ blingCategoryId: 'bling-cat-1' });
    expect(
      ManualCategoryMappingSchema.parse({
        magazordCategoryId: 'mag-cat-1',
        name: 'Vestidos',
      }),
    ).toMatchObject({ magazordCategoryId: 'mag-cat-1' });
    expect(() => ManualCategoryMappingSchema.parse({ name: 'Vestidos' })).toThrow();
    expect(() => ManualBrandMappingSchema.parse({ blingBrandId: 'brand-1', name: '' })).toThrow();
    expect(
      ManualAttributeMappingSchema.parse({
        blingAttributeId: 'cor',
        name: 'Cor',
        values: ['Azul'],
      }),
    ).toMatchObject({ type: 'UNKNOWN' });
    expect(() =>
      ManualAttributeMappingSchema.parse({ blingAttributeId: 'cor', name: 'Cor', type: 'BAD' }),
    ).toThrow();
  });
});
