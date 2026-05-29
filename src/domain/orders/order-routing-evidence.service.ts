import { Injectable } from '@nestjs/common';

type CandidateConfidence = 'HIGH' | 'MEDIUM' | 'LOW';
type SuggestedMatchType =
  | 'RAW_FIELD_EQUALS'
  | 'RAW_FIELD_CONTAINS'
  | 'ALL_ITEMS_FIELD_EQUALS'
  | 'ANY_ITEM_FIELD_EQUALS'
  | 'SKU_PREFIX'
  | 'ITEM_FIELD_EQUALS'
  | 'BRAND'
  | 'CATEGORY'
  | 'MANUAL_ORDER_ALLOWLIST';

const CONFIGURED_DEPOSITO_IDS = ['249', '250', '251'];

interface RoutingEvidenceCandidate {
  path: string;
  valuePreview: unknown;
  valueType: string;
  reason: string;
  confidence: CandidateConfidence;
  piiRedactionApplied: boolean;
  canBeUsedAsRoutingRule: boolean;
  suggestedMatchType: SuggestedMatchType;
}

@Injectable()
export class OrderRoutingEvidenceService {
  discover(rawPayload: unknown): Record<string, unknown> {
    const allCandidates = collectEvidenceCandidates(rawPayload);
    const itemCandidates = allCandidates.filter((candidate) => isItemPath(candidate.path));
    const itemRoutingConsistency = analyzeItemRoutingConsistency(rawPayload);
    const skuSignals = allCandidates.filter((candidate) =>
      /sku|codigo/i.test(lastSegment(candidate.path)),
    );
    const brandSignals = allCandidates.filter((candidate) =>
      /marca|brand/i.test(lastSegment(candidate.path)),
    );
    const categorySignals = allCandidates.filter((candidate) =>
      /categoria|category/i.test(lastSegment(candidate.path)),
    );
    const routingCandidates = allCandidates.filter((candidate) =>
      /loja|empresa|filial|vendedor|seller|marketplace|canal|origem|unidade|parceiro|site|centroDistribuicao|deposito/i.test(
        candidate.path,
      ),
    );
    const confidence = calculateOverallConfidence(routingCandidates);

    return {
      rawTopLevelKeys: Object.keys(toRecord(rawPayload)).slice(0, 80),
      rawNestedKeyHints: collectNestedKeyHints(rawPayload),
      candidateRoutingFields: routingCandidates,
      candidateStoreFields: filterByPath(allCandidates, /loja|empresa|filial|unidade|site/i),
      candidateSellerFields: filterByPath(allCandidates, /vendedor|seller|parceiro/i),
      candidateChannelFields: filterByPath(allCandidates, /canal|canalVenda/i),
      candidateMarketplaceFields: filterByPath(allCandidates, /marketplace/i),
      candidateOriginFields: filterByPath(allCandidates, /origem|origemPedido|pedidoLoja/i),
      candidateCustomerFields: filterByPath(
        allCandidates,
        /cliente|comprador|pessoa|documento|cpf|cnpj|email|telefone|celular|endereco|cep/i,
      ),
      candidateBusinessFields: filterByPath(
        allCandidates,
        /centroDistribuicao|deposito|transportadora/i,
      ),
      candidateItemLevelFields: itemCandidates,
      itemRoutingConsistency,
      candidateSkuSignals: skuSignals,
      candidateBrandSignals: brandSignals,
      candidateCategorySignals: categorySignals,
      confidence,
      missingRoutingEvidence: missingRoutingEvidence(confidence, itemRoutingConsistency),
      suggestedNextInspection: suggestedNextInspection(confidence, itemRoutingConsistency),
    };
  }
}

function collectEvidenceCandidates(rawPayload: unknown): RoutingEvidenceCandidate[] {
  const values = collectScalarValues(rawPayload).slice(0, 400);
  return values
    .map(toCandidate)
    .filter((candidate): candidate is RoutingEvidenceCandidate => Boolean(candidate))
    .slice(0, 160);
}

function toCandidate(input: { path: string; value: unknown }): RoutingEvidenceCandidate | null {
  const key = lastSegment(input.path);
  const classification = classifyPath(input.path, key);
  if (!classification) return null;
  const redacted = sanitizeValue(input.path, input.value);
  return {
    path: input.path,
    valuePreview: redacted.value,
    valueType: typeof input.value,
    reason: classification.reason,
    confidence: classification.confidence,
    piiRedactionApplied: redacted.redacted,
    canBeUsedAsRoutingRule: classification.canBeUsedAsRoutingRule,
    suggestedMatchType: classification.suggestedMatchType,
  };
}

function classifyPath(
  path: string,
  key: string,
): Omit<
  RoutingEvidenceCandidate,
  'path' | 'valuePreview' | 'valueType' | 'piiRedactionApplied'
> | null {
  if (
    /cliente|comprador|pessoa|documento|cpf|cnpj|email|telefone|celular|endereco|cep/i.test(path)
  ) {
    return {
      reason: 'Customer/final-recipient data is PII and must not drive merchant routing.',
      confidence: 'LOW',
      canBeUsedAsRoutingRule: false,
      suggestedMatchType: 'MANUAL_ORDER_ALLOWLIST',
    };
  }
  if (/^deposito$/i.test(key) && isItemPath(path)) {
    return {
      reason: 'Magazord item deposit code is the primary merchant routing key.',
      confidence: 'HIGH',
      canBeUsedAsRoutingRule: true,
      suggestedMatchType: 'ALL_ITEMS_FIELD_EQUALS',
    };
  }
  if (/^depositoNome$/i.test(key) && isItemPath(path)) {
    return {
      reason: 'Magazord item deposit name is human evidence only; route by deposit code instead.',
      confidence: 'MEDIUM',
      canBeUsedAsRoutingRule: false,
      suggestedMatchType: 'ALL_ITEMS_FIELD_EQUALS',
    };
  }
  if (
    /lojaId|empresaId|filialId|sellerId|vendedorId|marketplaceId|siteId|unidadeId|parceiroId|depositoId/i.test(
      key,
    )
  ) {
    return {
      reason: 'Identifier-like field can point to the owning merchant/store.',
      confidence: 'HIGH',
      canBeUsedAsRoutingRule: true,
      suggestedMatchType: 'RAW_FIELD_EQUALS',
    };
  }
  if (
    /loja|empresa|filial|seller|vendedor|marketplace|canal|origem|unidade|parceiro|site/i.test(key)
  ) {
    return {
      reason: 'Business/store/channel field can identify the target Bling account.',
      confidence: 'MEDIUM',
      canBeUsedAsRoutingRule: true,
      suggestedMatchType: 'RAW_FIELD_EQUALS',
    };
  }
  if (/centroDistribuicao|deposito|transportadora/i.test(key)) {
    return {
      reason:
        'Operational logistics field can help routing only after item-level consistency check.',
      confidence: /deposito/i.test(key) ? 'MEDIUM' : 'LOW',
      canBeUsedAsRoutingRule: true,
      suggestedMatchType: 'RAW_FIELD_EQUALS',
    };
  }
  if (/produtoDerivacaoCodigo|sku|codigo/i.test(key) && isItemPath(path)) {
    return {
      reason: 'Item SKU/code may be usable as a fallback when prefixes are unique by merchant.',
      confidence: 'LOW',
      canBeUsedAsRoutingRule: true,
      suggestedMatchType: 'SKU_PREFIX',
    };
  }
  if (/produtoId|produtoDerivacaoId/i.test(key) && isItemPath(path)) {
    return {
      reason: 'Item product identifiers can help compare merchant catalogs.',
      confidence: 'LOW',
      canBeUsedAsRoutingRule: true,
      suggestedMatchType: 'ITEM_FIELD_EQUALS',
    };
  }
  if (/marca|brand/i.test(key)) {
    return {
      reason: 'Brand is a weak routing signal and should be combined with stronger evidence.',
      confidence: 'LOW',
      canBeUsedAsRoutingRule: true,
      suggestedMatchType: 'BRAND',
    };
  }
  if (/categoria|category/i.test(key)) {
    return {
      reason: 'Category is a weak routing signal and should be combined with stronger evidence.',
      confidence: 'LOW',
      canBeUsedAsRoutingRule: true,
      suggestedMatchType: 'CATEGORY',
    };
  }
  return null;
}

function collectScalarValues(
  source: unknown,
  prefix = '',
  depth = 0,
): { path: string; value: unknown }[] {
  if (depth > 8 || !source || typeof source !== 'object') return [];
  if (Array.isArray(source)) {
    return source
      .slice(0, 30)
      .flatMap((item, index) =>
        collectScalarValues(item, `${prefix}[${String(index)}]`, depth + 1),
      );
  }
  return Object.entries(source as Record<string, unknown>).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (isScalar(value)) return [{ path, value }];
    return collectScalarValues(value, path, depth + 1);
  });
}

function collectNestedKeyHints(source: unknown): string[] {
  return Array.from(
    new Set(
      collectScalarValues(source)
        .map((item) => item.path)
        .filter((path) =>
          /loja|empresa|filial|vendedor|seller|marketplace|canal|origem|unidade|parceiro|site|centroDistribuicao|deposito|produto|marca|categoria/i.test(
            path,
          ),
        )
        .slice(0, 120),
    ),
  );
}

function filterByPath(
  candidates: RoutingEvidenceCandidate[],
  pattern: RegExp,
): RoutingEvidenceCandidate[] {
  return candidates.filter((candidate) => pattern.test(candidate.path));
}

function calculateOverallConfidence(candidates: RoutingEvidenceCandidate[]): CandidateConfidence {
  if (candidates.some((candidate) => candidate.confidence === 'HIGH')) return 'HIGH';
  if (candidates.some((candidate) => candidate.confidence === 'MEDIUM')) return 'MEDIUM';
  return 'LOW';
}

function suggestedNextInspection(
  confidence: CandidateConfidence,
  itemRoutingConsistency: Record<string, unknown>,
): string[] {
  if (itemRoutingConsistency.status === 'CONSISTENT') {
    return [
      'Preview an ALL_ITEMS_FIELD_EQUALS rule using arrayPedidoRastreio[*].pedidoItem[*].deposito.',
      'Compare the same deposit code across two or three orders before enabling ORDER_ROUTING_REQUIRED.',
    ];
  }
  if (itemRoutingConsistency.status === 'MIXED') {
    return [
      'Do not route this order automatically because items point to more than one deposit.',
      'Confirm with operations whether mixed-deposit orders must be split before Bling sync.',
    ];
  }
  if (itemRoutingConsistency.status === 'UNKNOWN') {
    return [
      'Ask Magazord/support which item field carries the seller deposit code.',
      'Collect read-only routing-debug for orders from CAME KIDS, DETERMINE, and MIMAR E AMAR.',
    ];
  }
  if (confidence === 'HIGH') {
    return [
      'Preview a RAW_FIELD_EQUALS rule with the strongest id-like field.',
      'Compare the same field across two or three orders from different stores.',
    ];
  }
  if (confidence === 'MEDIUM') {
    return [
      'Confirm whether the store/channel field is stable across orders.',
      'Avoid enabling ORDER_ROUTING_REQUIRED until at least two stores are compared.',
    ];
  }
  return [
    'Ask Magazord/support which field identifies the seller/store owner.',
    'Collect read-only routing-debug for two or three orders from different stores.',
  ];
}

function missingRoutingEvidence(
  confidence: CandidateConfidence,
  itemRoutingConsistency: Record<string, unknown>,
): string[] {
  if (itemRoutingConsistency.status === 'UNKNOWN') {
    return [
      'No item-level Magazord deposit code was found.',
      'Customer final data is intentionally not treated as routing evidence.',
    ];
  }
  if (confidence === 'LOW') {
    return [
      'No strong merchant/store field was found in the stored Magazord payload.',
      'Customer final data is intentionally not treated as routing evidence.',
    ];
  }
  return [];
}

function analyzeItemRoutingConsistency(rawPayload: unknown): Record<string, unknown> {
  const items = collectItemRecords(rawPayload);
  const depositoIds = uniqueStrings(
    items.map((item) => item.depositId).filter((value): value is string => Boolean(value)),
  );
  const depositoNomes = uniqueStrings(
    items.map((item) => item.depositName).filter((value): value is string => Boolean(value)),
  );
  const allItemsSameDeposito = items.length > 0 && depositoIds.length === 1;
  const status =
    depositoIds.length === 0 ? 'UNKNOWN' : depositoIds.length === 1 ? 'CONSISTENT' : 'MIXED';
  const configured = depositoIds.every((id) => CONFIGURED_DEPOSITO_IDS.includes(id));
  const warnings: string[] = [];
  const blockers: string[] = [];
  if (status === 'MIXED') {
    warnings.push('MIXED_DEPOSIT_ROUTING');
    blockers.push('MIXED_DEPOSIT_ROUTING');
  }
  if (status === 'UNKNOWN') {
    warnings.push('DEPOSIT_ROUTING_FIELD_NOT_FOUND');
    blockers.push('ORDER_ROUTING_NOT_RESOLVED');
  }
  if (status === 'CONSISTENT' && !configured) {
    warnings.push('TARGET_DEPOSIT_NOT_CONFIGURED');
    blockers.push('ORDER_ROUTING_NOT_CONFIGURED_FOR_DEPOSIT');
  }
  return {
    itemCount: items.length,
    distinctDepositoIds: depositoIds,
    distinctDepositoNomes: depositoNomes,
    allItemsSameDeposito,
    status,
    recommendedRoutingField: 'arrayPedidoRastreio[*].pedidoItem[*].deposito',
    recommendedRule:
      allItemsSameDeposito && depositoIds[0]
        ? {
            matchType: 'ALL_ITEMS_FIELD_EQUALS',
            rawFieldPath: 'arrayPedidoRastreio[*].pedidoItem[*].deposito',
            expectedValue: depositoIds[0],
          }
        : undefined,
    warnings,
    blockers,
  };
}

function collectItemRecords(source: unknown): { depositId?: string; depositName?: string }[] {
  const arrays = collectArraysByKey(source, /pedidoItem|itens|items/i);
  return arrays
    .flatMap((array) => array)
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item) => ({
      depositId: safeString(item.deposito),
      depositName: safeString(item.depositoNome),
    }));
}

function collectArraysByKey(source: unknown, keyPattern: RegExp): unknown[][] {
  if (!source || typeof source !== 'object') return [];
  if (Array.isArray(source)) return source.flatMap((item) => collectArraysByKey(item, keyPattern));
  return Object.entries(source as Record<string, unknown>).flatMap(([key, value]) => {
    const own = keyPattern.test(key) && Array.isArray(value) ? [value] : [];
    return [...own, ...collectArraysByKey(value, keyPattern)];
  });
}

function sanitizeValue(path: string, value: unknown): { value: unknown; redacted: boolean } {
  if (typeof value !== 'string' && typeof value !== 'number') return { value, redacted: false };
  const stringValue = String(value);
  if (
    /documento|cpf|cnpj|email|telefone|celular|endereco|logradouro|numero|bairro|cep/i.test(path)
  ) {
    return {
      value: `${stringValue.slice(0, 3)}***${stringValue.slice(-2)}`,
      redacted: true,
    };
  }
  return {
    value: stringValue.length > 100 ? `${stringValue.slice(0, 97)}...` : stringValue,
    redacted: false,
  };
}

function isItemPath(path: string): boolean {
  return /item|itens|pedidoItem|produto/i.test(path);
}

function lastSegment(path: string): string {
  return (
    path
      .split('.')
      .pop()
      ?.replace(/\[\d+\]/g, '') ?? path
  );
}

function isScalar(value: unknown): boolean {
  return ['string', 'number', 'boolean'].includes(typeof value);
}

function safeString(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return undefined;
}

function uniqueStrings(values: string[]): string[] {
  return Array.from(new Set(values.map((value) => value.trim()).filter(Boolean)));
}

function toRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
