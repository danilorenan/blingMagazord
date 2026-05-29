export interface DerivativeCodeInput {
  originalSku?: string | null;
  productName?: string | null;
  variationSku?: string | null;
  existingMappingCode?: string | null;
  overrideCode?: string | null;
}

export interface StockPolicyInput {
  blingStockRaw?: number | null;
  quantityForStockDryRun?: number;
}

export function buildDerivativeCodeSanitization(input: DerivativeCodeInput) {
  const originalCode = firstNonEmpty([
    input.overrideCode,
    input.existingMappingCode,
    input.variationSku,
    input.originalSku,
  ]);
  const originalSku = input.originalSku?.trim() ?? '';
  const normalizedCodeCandidate = normalizeDerivativeCode(originalCode);
  const overrideProvided = Boolean(input.overrideCode?.trim());
  const existingMappingProvided = Boolean(input.existingMappingCode?.trim());
  const normalizationApplied = originalCode !== normalizedCodeCandidate;
  const blockers = [
    ...(!normalizedCodeCandidate ? ['MAGAZORD_DERIVATIVE_CODE_REQUIRED_FOR_STOCK_MOVEMENT'] : []),
    ...(!existingMappingProvided
      ? ['MAGAZORD_DERIVATIVE_CODE_REQUIRES_OPERATOR_CONFIRMATION']
      : []),
  ];
  const warnings = [
    ...(normalizationApplied ? ['MAGAZORD_DERIVATIVE_CODE_NORMALIZED_FROM_BLING_SKU'] : []),
    ...(overrideProvided ? ['MAGAZORD_DERIVATIVE_CODE_OPERATOR_OVERRIDE'] : []),
  ];

  return {
    originalSku,
    originalCode,
    normalizedSku: normalizeDerivativeCode(originalSku),
    normalizedCodeCandidate,
    derivativeCodeCandidate: normalizedCodeCandidate,
    derivativeCodeSource: overrideProvided
      ? 'OPERATOR_PROVIDED'
      : existingMappingProvided
        ? 'EXISTING_MAGAZORD_MAPPING'
        : input.variationSku?.trim()
          ? 'BLING_VARIATION_SKU'
          : input.originalSku?.trim()
            ? 'BLING_SKU'
            : 'PENDING_AFTER_PRODUCT_CREATION',
    overrideSource: overrideProvided ? 'OPERATOR_PROVIDED' : null,
    normalizationApplied,
    normalizationRulesApplied: [
      'trim',
      'normalize_accents',
      'spaces_to_hyphen',
      'remove_unsafe_characters',
      'collapse_separators',
      'limit_80_chars',
    ],
    requiresOperatorConfirmation: !existingMappingProvided,
    validForMagazordDerivativeCode: normalizedCodeCandidate.length > 0 && blockers.length === 0,
    warnings: Array.from(new Set(warnings)),
    blockers: Array.from(new Set(blockers)),
    confidence: existingMappingProvided ? 'HIGH' : normalizationApplied ? 'MEDIUM' : 'LOW',
  };
}

export function buildStockPolicy(input: StockPolicyInput) {
  const blingStockRaw = input.blingStockRaw ?? null;
  const negative = typeof blingStockRaw === 'number' && blingStockRaw < 0;
  const quantityForStockDryRun =
    input.quantityForStockDryRun ??
    (typeof blingStockRaw === 'number' && blingStockRaw > 0 ? blingStockRaw : 1);

  return {
    blingStockRaw,
    quantityForStockDryRun,
    willNeverUseNegativeStockForMagazord: true,
    stockPolicyInterpretation: negative
      ? [
          'NEGATIVE_STOCK_FROM_BLING',
          'POSSIBLE_UNLIMITED_OR_NOT_CONTROLLED',
          'REQUIRES_OPERATOR_QUANTITY_FOR_MAGAZORD',
        ]
      : ['BLING_STOCK_NON_NEGATIVE_OR_UNAVAILABLE'],
    requiresOperatorQuantityConfirmation: negative,
    warnings: negative ? ['NEGATIVE_STOCK_FROM_BLING'] : [],
    blockers: negative ? ['CAME_STOCK_QUANTITY_REQUIRES_OPERATOR_CONFIRMATION'] : [],
  };
}

function normalizeDerivativeCode(value: string | null | undefined): string {
  const trimmed = value?.trim() ?? '';
  if (trimmed.length === 0) return '';
  return trimmed
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '-')
    .replace(/[^A-Za-z0-9_-]/g, '')
    .replace(/[-_]{2,}/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '')
    .slice(0, 80);
}

function firstNonEmpty(values: (string | null | undefined)[]): string {
  return values.find((value) => value?.trim())?.trim() ?? '';
}
