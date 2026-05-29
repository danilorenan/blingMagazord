import {
  buildDerivativeCodeSanitization,
  buildStockPolicy,
} from '../../src/domain/products/came-product-pilot-sanitization';

describe('CAME product pilot sanitization', () => {
  it('converts spaces to hyphens for Magazord derivative code candidates', () => {
    const result = buildDerivativeCodeSanitization({
      originalSku: 'vestido-gatinho fluflu cinza-04',
    });

    expect(result).toMatchObject({
      originalCode: 'vestido-gatinho fluflu cinza-04',
      normalizedCodeCandidate: 'vestido-gatinho-fluflu-cinza-04',
      derivativeCodeCandidate: 'vestido-gatinho-fluflu-cinza-04',
      normalizationApplied: true,
    });
    expect(result.warnings).toContain('MAGAZORD_DERIVATIVE_CODE_NORMALIZED_FROM_BLING_SKU');
    expect(result.blockers).toContain('MAGAZORD_DERIVATIVE_CODE_REQUIRES_OPERATOR_CONFIRMATION');
  });

  it('removes unsafe characters and normalizes accents', () => {
    const result = buildDerivativeCodeSanitization({
      originalSku: 'Tênis / CAME Infantil #04',
    });

    expect(result.normalizedCodeCandidate).toBe('Tenis-CAME-Infantil-04');
  });

  it('preserves an already safe code', () => {
    const result = buildDerivativeCodeSanitization({ originalSku: 'CAME-SKU_001' });

    expect(result.normalizedCodeCandidate).toBe('CAME-SKU_001');
    expect(result.normalizationApplied).toBe(false);
  });

  it('blocks an empty SKU', () => {
    const result = buildDerivativeCodeSanitization({ originalSku: ' ' });

    expect(result.blockers).toContain('MAGAZORD_DERIVATIVE_CODE_REQUIRED_FOR_STOCK_MOVEMENT');
  });

  it('marks operator override explicitly', () => {
    const result = buildDerivativeCodeSanitization({
      originalSku: 'vestido-gatinho fluflu cinza-04',
      overrideCode: 'VESTIDO-GATINHO-FLUFLU-CINZA-04',
    });

    expect(result).toMatchObject({
      derivativeCodeCandidate: 'VESTIDO-GATINHO-FLUFLU-CINZA-04',
      derivativeCodeSource: 'OPERATOR_PROVIDED',
      overrideSource: 'OPERATOR_PROVIDED',
    });
    expect(result.warnings).toContain('MAGAZORD_DERIVATIVE_CODE_OPERATOR_OVERRIDE');
  });

  it('interprets negative Bling stock without using it as Magazord quantity', () => {
    const result = buildStockPolicy({ blingStockRaw: -1, quantityForStockDryRun: 1 });

    expect(result).toMatchObject({
      blingStockRaw: -1,
      quantityForStockDryRun: 1,
      willNeverUseNegativeStockForMagazord: true,
      requiresOperatorQuantityConfirmation: true,
    });
    expect(result.stockPolicyInterpretation).toContain('NEGATIVE_STOCK_FROM_BLING');
    expect(result.blockers).toContain('CAME_STOCK_QUANTITY_REQUIRES_OPERATOR_CONFIRMATION');
  });
});
