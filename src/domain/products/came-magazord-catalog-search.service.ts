import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { ExternalHttpError } from '../../http/external-http-client.errors';
import { ExternalHttpResponse } from '../../http/external-http-client.types';
import { MagazordCatalogClient } from '../../integrations/magazord/catalog/magazord-catalog.client';
import { MagazordHttpClientFactory } from '../../integrations/magazord/http/magazord-http-client.factory';

type SearchKind = 'CATEGORY' | 'BRAND' | 'STORE' | 'DERIVATION' | 'DERIVATION_ITEM';

export interface CatalogCandidate {
  id: string;
  name?: string;
  value?: string;
  slug?: string;
  code?: string;
  active?: boolean;
  parentId?: string;
  path?: string;
  rawKeys: string[];
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
}

const CATEGORY_PROBE_PATHS = [
  '/categorias',
  '/categorias?descricao={query}',
  '/categorias?nome={query}',
  '/categoria',
  '/produtos/categorias',
];
const BRAND_PROBE_PATHS = [
  '/marcas',
  '/marcas?descricao={query}',
  '/marcas?nome={query}',
  '/marca',
  '/produtos/marcas',
];
const MAGAZORD_DOCS_URL = 'https://docs.api.magazord.com.br/';
const STORE_SEARCH_PATHS = ['/api/v2/site/loja?ativo=1', '/api/v2/site/loja'];
const STORE_DEPOSIT_SEARCH_PATHS = ['/api/v2/estoqueLocalizacao/lojaDeposito'];
const DERIVATION_SEARCH_PATHS = ['/api/v2/site/derivacao'];
const DERIVATION_ITEM_SEARCH_PATHS = [
  '/api/v2/site/derivacao/{derivationId}/item',
  '/api/v2/site/derivacao/{derivationId}/item?limit=100',
];

@Injectable()
export class CameMagazordCatalogSearchService {
  constructor(
    private readonly config: AppConfigService,
    private readonly catalogClient: MagazordCatalogClient,
    private readonly httpClientFactory: MagazordHttpClientFactory,
  ) {}

  async searchCategories(accountId: string, query = '', limitInput = 20) {
    const limit = normalizeLimit(limitInput);
    const providerPath = this.config.magazordCatalogCategoriesPath;
    return this.search({
      accountId,
      kind: 'CATEGORY',
      query,
      limit,
      providerPath,
      read: () =>
        this.catalogClient.listCategories(accountId, { query: buildSearchQuery(query, limit) }),
    });
  }

  async searchBrands(accountId: string, query = '', limitInput = 20) {
    const limit = normalizeLimit(limitInput);
    const providerPath = this.config.magazordCatalogBrandsPath;
    return this.search({
      accountId,
      kind: 'BRAND',
      query,
      limit,
      providerPath,
      read: () =>
        this.catalogClient.listBrands(accountId, { query: buildSearchQuery(query, limit) }),
    });
  }

  async searchStores(accountId: string, query = '', limitInput = 20) {
    return this.searchPathCandidates({
      accountId,
      kind: 'STORE',
      query,
      limit: normalizeLimit(limitInput),
      paths: [...STORE_SEARCH_PATHS, ...STORE_DEPOSIT_SEARCH_PATHS],
      missingBlocker: 'MAGAZORD_DOCUMENTED_STORES_READ_PATH_NOT_CONFIRMED',
      suggestedManualAction: 'Verificar ID da loja CAME no painel Magazord.',
      documentation: documentedEndpoint('STORE_LIST'),
    });
  }

  async searchDerivations(accountId: string, query = '', limitInput = 20) {
    return this.searchPathCandidates({
      accountId,
      kind: 'DERIVATION',
      query,
      limit: normalizeLimit(limitInput),
      paths: DERIVATION_SEARCH_PATHS,
      missingBlocker: 'MAGAZORD_DOCUMENTED_DERIVATIONS_READ_PATH_NOT_CONFIRMED',
      suggestedManualAction: 'Verificar IDs de derivacao de Tamanho e Cor no painel Magazord.',
      documentation: documentedEndpoint('DERIVATION_LIST'),
    });
  }

  async searchDerivationItems(
    accountId: string,
    derivationId: string,
    query = '',
    limitInput = 20,
  ) {
    return this.searchPathCandidates({
      accountId,
      kind: 'DERIVATION_ITEM',
      query,
      limit: normalizeLimit(limitInput),
      paths: DERIVATION_ITEM_SEARCH_PATHS.map((path) =>
        path.replace('{derivationId}', encodeURIComponent(derivationId)),
      ),
      missingBlocker: 'MAGAZORD_DOCUMENTED_DERIVATION_ITEM_READ_PATH_NOT_CONFIRMED',
      suggestedManualAction:
        'Verificar item de derivacao no painel Magazord; nao criar item nesta etapa.',
      extra: { derivationId },
      documentation: documentedEndpoint('DERIVATION_ITEM_LIST'),
    });
  }

  getDocumentedCatalogEndpointMap() {
    return {
      source: MAGAZORD_DOCS_URL,
      sourceType: 'MAGAZORD_OFFICIAL_DOCS',
      documentationMappedAt: '2026-05-28',
      status: 'DOCUMENTED_ENDPOINTS_ONLY',
      endpoints: {
        stores: documentedEndpoint('STORE_LIST'),
        storeDepositRelation: documentedEndpoint('STORE_DEPOSIT_RELATION'),
        derivations: documentedEndpoint('DERIVATION_LIST'),
        derivationItems: documentedEndpoint('DERIVATION_ITEM_LIST'),
        parentProductRead: documentedEndpoint('PARENT_PRODUCT_READ'),
        productDerivativeReadByParent: documentedEndpoint('PRODUCT_DERIVATIVE_READ_BY_PARENT'),
        productDerivativeReadSpecific: documentedEndpoint('PRODUCT_DERIVATIVE_READ_SPECIFIC'),
        parentProductCreate: documentedEndpoint('PARENT_PRODUCT_CREATE'),
        productDerivativeCreate: documentedEndpoint('PRODUCT_DERIVATIVE_CREATE'),
      },
      deprecatedGenericPaths: [
        '/lojas',
        '/lojas?nome={query}',
        '/lojas?descricao={query}',
        '/sites',
        '/derivacoes',
        '/derivacoes?nome={query}',
        '/derivacoes?descricao={query}',
        '/produtos/derivacoes',
        '/derivacoes/{derivationId}/itens',
        '/produtos/derivacoes/{derivationId}/itens',
      ],
      camePilotUsage: {
        storeSearchUses: STORE_SEARCH_PATHS,
        storeDepositCrossCheckUses: STORE_DEPOSIT_SEARCH_PATHS,
        derivationSearchUses: DERIVATION_SEARCH_PATHS,
        derivationItemSearchUses: DERIVATION_ITEM_SEARCH_PATHS,
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  async probeCategoryBrandPaths(
    accountId: string,
    input: { categoryQuery?: string; brandQuery?: string; limit?: number },
  ) {
    const limit = normalizeLimit(input.limit ?? 10);
    const client = await this.httpClientFactory.createForAccount(accountId);
    const categoryQuery = input.categoryQuery ?? 'vestido';
    const brandQuery = input.brandQuery ?? 'came';
    const categoryResults = await Promise.all(
      CATEGORY_PROBE_PATHS.map((path) =>
        this.probeOne(client, 'CATEGORY', path, categoryQuery, limit),
      ),
    );
    const brandResults = await Promise.all(
      BRAND_PROBE_PATHS.map((path) => this.probeOne(client, 'BRAND', path, brandQuery, limit)),
    );
    const bestCategoryCandidate = firstFoundCandidate(categoryResults);
    const bestBrandCandidate = firstFoundCandidate(brandResults);

    return {
      accountId,
      categoryQuery,
      brandQuery,
      limit,
      probeResults: [...categoryResults, ...brandResults],
      bestCategoryCandidate,
      bestBrandCandidate,
      conclusion: {
        categories:
          bestCategoryCandidate !== null
            ? 'CATEGORIES_ENDPOINT_CONFIRMED'
            : concludeProbe(categoryResults, 'NO_CATEGORY_READ_PATH_FOUND'),
        brands:
          bestBrandCandidate !== null
            ? 'BRANDS_ENDPOINT_CONFIRMED'
            : concludeProbe(brandResults, 'NO_BRAND_READ_PATH_FOUND'),
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  private async search(input: {
    accountId: string;
    kind: SearchKind;
    query: string;
    limit: number;
    providerPath: string;
    read: () => Promise<unknown>;
  }) {
    const blockers = input.providerPath
      ? []
      : [`MAGAZORD_${plural(input.kind)}_READ_PATH_NOT_CONFIGURED`];
    if (blockers.length > 0) {
      return this.searchResponse(input, [], {
        blockers,
        warnings: [],
        diagnostic: null,
      });
    }

    try {
      const response = await input.read();
      const payload = unwrapExternalResponse(response);
      const candidates = extractCandidates(payload, input.kind, input.query, input.limit);
      return this.searchResponse(input, candidates, {
        blockers: [],
        warnings: candidates.length === 0 ? [`MAGAZORD_${plural(input.kind)}_EMPTY_RESULT`] : [],
        diagnostic: null,
      });
    } catch (error) {
      const diagnostic = sanitizeProviderError(error);
      return this.searchResponse(input, [], {
        blockers: [diagnostic.blocker],
        warnings: [],
        diagnostic,
      });
    }
  }

  private searchResponse(
    input: {
      accountId: string;
      kind: SearchKind;
      query: string;
      limit: number;
      providerPath: string;
    },
    candidates: CatalogCandidate[],
    options: {
      blockers: string[];
      warnings: string[];
      diagnostic: ReturnType<typeof sanitizeProviderError> | null;
    },
  ) {
    const key = input.kind === 'CATEGORY' ? 'categories' : 'brands';
    return {
      accountId: input.accountId,
      query: input.query,
      limit: input.limit,
      providerPath: input.providerPath,
      [key]: candidates,
      recommendedForPilot: recommendCandidates(candidates, input.query),
      emptyResult: candidates.length === 0,
      diagnostic: options.diagnostic,
      blockers: options.blockers,
      warnings: options.warnings,
      nextRecommendedAction:
        candidates.length > 0
          ? 'Escolher o ID correto no resultado e criar mapping local CAME com confirmacao.'
          : 'Confirmar path/permissao Magazord ou usar category-brand-path-probe para diagnosticar endpoints de leitura.',
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  private async probeOne(
    client: {
      get<T = unknown>(path: string, options?: unknown): Promise<ExternalHttpResponse<T>>;
    },
    kind: SearchKind,
    template: string,
    query: string,
    limit: number,
  ) {
    const providerPath = template.replace('{query}', encodeURIComponent(query));
    try {
      const response = await client.get(providerPath, { retryEnabled: false });
      const payload = unwrapExternalResponse(response);
      const candidates = extractCandidates(payload, kind, query, limit);
      return {
        label: `${kind}_${template}`,
        providerPath,
        method: 'GET',
        attempted: true,
        found: candidates.length > 0,
        statusCode: 200,
        rawKeys: rawKeys(payload),
        candidates,
        errorCode: undefined,
        errorMessage: undefined,
        parserError: undefined,
      };
    } catch (error) {
      const diagnostic = sanitizeProviderError(error);
      return {
        label: `${kind}_${template}`,
        providerPath,
        method: 'GET',
        attempted: true,
        found: false,
        statusCode: diagnostic.statusCode,
        rawKeys: [],
        candidates: [],
        errorCode: diagnostic.errorCode,
        errorMessage: diagnostic.errorMessage,
        parserError: diagnostic.parserError,
      };
    }
  }

  private async searchPathCandidates(input: {
    accountId: string;
    kind: SearchKind;
    query: string;
    limit: number;
    paths: string[];
    missingBlocker: string;
    suggestedManualAction: string;
    extra?: Record<string, unknown>;
    documentation?: ReturnType<typeof documentedEndpoint>;
  }) {
    const client = await this.httpClientFactory.createForAccount(input.accountId);
    const results = [];
    for (const template of input.paths.slice(0, 5)) {
      results.push(await this.probeOne(client, input.kind, template, input.query, input.limit));
      if (results.at(-1)?.found) break;
    }
    const candidates = firstFoundCandidates(results);
    const providerPath = results[0]?.providerPath ?? input.paths[0];
    const diagnostic = results.find((result) => result.errorCode);
    const readPathAvailable = results.some((result) => result.statusCode !== 404);
    const emptyResult = candidates.length === 0;
    return {
      accountId: input.accountId,
      ...input.extra,
      query: input.query,
      limit: input.limit,
      readPathAvailable,
      documentation: input.documentation,
      providerPath,
      method: 'GET',
      statusCode: results.find((result) => result.statusCode)?.statusCode,
      durationMs: undefined,
      candidates,
      recommendedStoreCandidate:
        input.kind === 'STORE'
          ? (recommendCandidates(candidates, input.query)[0] ?? null)
          : undefined,
      recommendedSizeDerivationCandidate:
        input.kind === 'DERIVATION' && /tamanho/i.test(input.query)
          ? (recommendCandidates(candidates, input.query)[0] ?? null)
          : undefined,
      recommendedColorDerivationCandidate:
        input.kind === 'DERIVATION' && /cor/i.test(input.query)
          ? (recommendCandidates(candidates, input.query)[0] ?? null)
          : undefined,
      recommendedItemCandidate:
        input.kind === 'DERIVATION_ITEM'
          ? (recommendCandidates(candidates, input.query)[0] ?? null)
          : undefined,
      confidence: candidates.length > 0 ? candidates[0]?.confidence : 'LOW',
      probeResults: results,
      diagnostic: diagnostic
        ? {
            statusCode: diagnostic.statusCode,
            errorCode: diagnostic.errorCode,
            errorMessage: diagnostic.errorMessage,
            parserError: diagnostic.parserError,
          }
        : null,
      emptyResult,
      blockers: emptyResult
        ? [
            input.missingBlocker,
            ...(input.kind === 'DERIVATION_ITEM'
              ? [
                  `MAGAZORD_${/cinza/i.test(input.query) ? 'COLOR' : 'SIZE'}_DERIVATION_ITEM_NOT_FOUND_READ_ONLY`,
                ]
              : []),
          ]
        : [],
      warnings: [],
      suggestedManualAction: input.suggestedManualAction,
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }
}

function buildSearchQuery(query: string, limit: number): Record<string, string | number> {
  return query.trim() ? { query, nome: query, descricao: query, limit } : { limit };
}

function documentedEndpoint(
  id:
    | 'STORE_LIST'
    | 'STORE_DEPOSIT_RELATION'
    | 'DERIVATION_LIST'
    | 'DERIVATION_ITEM_LIST'
    | 'PARENT_PRODUCT_READ'
    | 'PRODUCT_DERIVATIVE_READ_BY_PARENT'
    | 'PRODUCT_DERIVATIVE_READ_SPECIFIC'
    | 'PARENT_PRODUCT_CREATE'
    | 'PRODUCT_DERIVATIVE_CREATE',
) {
  const endpoints = {
    STORE_LIST: {
      label: 'Consulta de Lojas',
      method: 'GET',
      providerPath: '/api/v2/site/loja',
      confidence: 'DOCUMENTED',
      notes: [
        'Operacao OpenAPI: get/v2/site/loja.',
        'URL documentada inclui prefixo /api: https://urlmagazord.com.br/api/v2/site/loja.',
        'Query documentada: ativo=0|1.',
      ],
    },
    STORE_DEPOSIT_RELATION: {
      label: 'Consulta LojaXDeposito',
      method: 'GET',
      providerPath: '/api/v2/estoqueLocalizacao/lojaDeposito',
      confidence: 'DOCUMENTED',
      notes: [
        'Operacao OpenAPI: get/v2/estoqueLocalizacao/lojaDeposito.',
        'URL documentada inclui prefixo /api.',
        'Usar como evidencia auxiliar de relacao loja/deposito, nao como cadastro.',
      ],
    },
    DERIVATION_LIST: {
      label: 'Consulta de Derivacoes',
      method: 'GET',
      providerPath: '/api/v2/site/derivacao',
      confidence: 'DOCUMENTED',
      notes: [
        'Operacao OpenAPI: get/v2/site/derivacao.',
        'URL documentada inclui prefixo /api: https://urlmagazord.com.br/api/v2/site/derivacao.',
        'Query documentada: limit, page, order, orderDirection.',
      ],
    },
    DERIVATION_ITEM_LIST: {
      label: 'Consulta de Itens da Derivacao',
      method: 'GET',
      providerPath: '/api/v2/site/derivacao/{id}/item',
      confidence: 'DOCUMENTED',
      notes: [
        'Operacao OpenAPI: get/v2/site/derivacao/{id}/item.',
        'URL documentada inclui prefixo /api.',
        'Path parameter documentado: id da derivacao.',
      ],
    },
    PARENT_PRODUCT_READ: {
      label: 'Consultar Produto Pai',
      method: 'GET',
      providerPath: '/api/v2/site/produto/{codigoProduto}',
      confidence: 'DOCUMENTED',
      notes: [
        'Operacao OpenAPI: get/v2/site/produto/{codigoProduto}.',
        'URL documentada inclui prefixo /api.',
        'Path parameter documentado: codigo do Produto Pai.',
      ],
    },
    PRODUCT_DERIVATIVE_READ_BY_PARENT: {
      label: 'Consulta de Produtos x Derivacoes por Produto Pai',
      method: 'GET',
      providerPath: '/api/v2/site/produto/{codigoProduto}/derivacao',
      confidence: 'DOCUMENTED',
      notes: [
        'Operacao OpenAPI: get/v2/site/produto/{codigoProduto}/derivacao.',
        'URL documentada inclui prefixo /api.',
        'Path parameter documentado: codigo do Produto Pai.',
      ],
    },
    PRODUCT_DERIVATIVE_READ_SPECIFIC: {
      label: 'Consulta Derivacao Especifica',
      method: 'GET',
      providerPath: '/api/v2/site/produto/{codigoProduto}/derivacao/{codigoDerivacao}',
      confidence: 'DOCUMENTED',
      notes: [
        'Operacao OpenAPI: get/v2/site/produto/{codigoProduto}/derivacao/{codigoDerivacao}.',
        'URL documentada inclui prefixo /api.',
        'Path parameters documentados: codigoProduto e codigoDerivacao.',
      ],
    },
    PARENT_PRODUCT_CREATE: {
      label: 'Adicionar Produto Pai',
      method: 'POST',
      providerPath: '/api/v2/site/produto',
      confidence: 'DOCUMENTED_WRITE_NOT_USED_HERE',
      notes: [
        'Operacao OpenAPI: post/v2/site/produto.',
        'URL documentada inclui prefixo /api.',
        'Campos documentados incluem codigo <= 25, marca, tipo, origemFiscal, categorias, derivacoes e produtoLoja.',
      ],
    },
    PRODUCT_DERIVATIVE_CREATE: {
      label: 'Cadastrar Produto Derivacao',
      method: 'POST',
      providerPath: '/api/v2/site/produto/{codigoProduto}/derivacao',
      confidence: 'DOCUMENTED_WRITE_NOT_USED_HERE',
      notes: [
        'Operacao OpenAPI: post/v2/site/produto/{codigoProduto}/derivacao.',
        'URL documentada inclui prefixo /api.',
        'Campos documentados incluem codigo, nome, derivacoes[] e lojas[].',
      ],
    },
  } as const;
  return {
    id,
    docsUrl: MAGAZORD_DOCS_URL,
    ...endpoints[id],
  };
}

function unwrapExternalResponse(value: unknown): unknown {
  if (isRecord(value) && 'data' in value && 'status' in value && 'providerName' in value) {
    return value.data;
  }
  return value;
}

function plural(kind: SearchKind): string {
  if (kind === 'STORE') return 'STORES';
  if (kind === 'DERIVATION') return 'DERIVATIONS';
  if (kind === 'DERIVATION_ITEM') return 'DERIVATION_ITEMS';
  return kind === 'CATEGORY' ? 'CATEGORIES' : 'BRANDS';
}

function normalizeLimit(value: number): number {
  return Math.min(Math.max(Math.trunc(value || 20), 1), 50);
}

function extractCandidates(
  response: unknown,
  kind: SearchKind,
  query: string,
  limit: number,
): CatalogCandidate[] {
  return flattenRecords(response)
    .map((record) => toCandidate(record, kind, query))
    .filter((candidate): candidate is CatalogCandidate => candidate !== null)
    .slice(0, limit);
}

function toCandidate(
  record: Record<string, unknown>,
  kind: SearchKind,
  query: string,
): CatalogCandidate | null {
  const id = readString(record.id ?? record.codigo ?? record.categoryId ?? record.brandId);
  const name = readString(
    record.nome ?? record.descricao ?? record.name ?? record.titulo ?? record.label,
  );
  const value = readString(record.valor ?? record.value);
  const slug = readString(record.slug ?? record.identificador);
  const code = readString(record.codigo ?? record.code);
  const active = readBoolean(record.ativo ?? record.active ?? record.status);
  if (!id && !name && !value) return null;
  const path = readString(record.path ?? record.caminho);
  const parentId = readString(record.parentId ?? record.paiId ?? record.idPai);
  return {
    id: id ?? name ?? 'UNKNOWN',
    name,
    value,
    slug,
    code,
    active,
    parentId,
    path,
    rawKeys: Object.keys(record).sort(),
    confidence: confidenceFor(kind, name, path, value, query),
  };
}

function confidenceFor(
  kind: SearchKind,
  name: string | undefined,
  path: string | undefined,
  value: string | undefined,
  query: string,
): 'HIGH' | 'MEDIUM' | 'LOW' {
  const text = `${name ?? ''} ${path ?? ''} ${value ?? ''}`.toLowerCase();
  const needle = query.trim().toLowerCase();
  if (needle && text.includes(needle)) return 'HIGH';
  if (kind === 'CATEGORY' && /vestido|infantil|menina|crianca|criança/i.test(text)) return 'MEDIUM';
  if (kind === 'BRAND' && /came|kids|sem marca/i.test(text)) return 'MEDIUM';
  if (kind === 'STORE' && /came|kids|loja/i.test(text)) return 'MEDIUM';
  if (kind === 'DERIVATION' && /tamanho|cor|color/i.test(text)) return 'MEDIUM';
  if (kind === 'DERIVATION_ITEM' && /04|cinza|gray|tamanho|cor/i.test(text)) return 'MEDIUM';
  return 'LOW';
}

function flattenRecords(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) {
    return value.flatMap(flattenRecords);
  }
  if (!isRecord(value)) return [];
  const directKeys = ['id', 'codigo', 'nome', 'descricao', 'name'];
  if (directKeys.some((key) => key in value)) return [value];
  for (const key of [
    'data',
    'dados',
    'items',
    'registros',
    'categorias',
    'marcas',
    'lojas',
    'derivacoes',
    'itens',
    'retorno',
  ]) {
    const nested = value[key];
    const records = flattenRecords(nested);
    if (records.length > 0) return records;
  }
  return [];
}

function recommendCandidates(candidates: CatalogCandidate[], query: string): CatalogCandidate[] {
  return candidates
    .filter((candidate) => candidate.confidence !== 'LOW')
    .sort((left, right) => score(right, query) - score(left, query))
    .slice(0, 5);
}

function score(candidate: CatalogCandidate, query: string): number {
  const base = candidate.confidence === 'HIGH' ? 3 : candidate.confidence === 'MEDIUM' ? 2 : 1;
  return query && candidate.name?.toLowerCase().includes(query.toLowerCase()) ? base + 1 : base;
}

function sanitizeProviderError(error: unknown) {
  const parserIssue = isRecord(error) ? error.issues : undefined;
  if (Array.isArray(parserIssue)) {
    return {
      statusCode: undefined,
      errorCode: 'PROVIDER_READ_PARSER_ERROR',
      errorMessage: 'Provider read response could not be parsed safely.',
      parserError: sanitizeParserIssues(parserIssue),
      blocker: 'PROVIDER_READ_PARSER_ERROR',
    };
  }
  const statusCode =
    error instanceof ExternalHttpError ? error.status : readNumberField(error, 'statusCode');
  const errorCode =
    statusCode === 401 || statusCode === 403
      ? 'AUTH_OR_PERMISSION_BLOCKED'
      : statusCode === 404
        ? 'PROVIDER_READ_NOT_FOUND'
        : (readStringField(error, 'code') ?? 'PROVIDER_READ_FAILED');
  return {
    statusCode,
    errorCode,
    errorMessage: error instanceof Error ? sanitizeMessage(error.message) : 'Provider read failed',
    parserError: undefined,
    blocker:
      statusCode === 401 || statusCode === 403
        ? 'AUTH_OR_PERMISSION_BLOCKED'
        : statusCode === 404
          ? 'PROVIDER_READ_NOT_FOUND'
          : 'PROVIDER_READ_FAILED',
  };
}

function sanitizeParserIssues(issues: unknown[]): unknown[] {
  return issues.slice(0, 20).map((issue) => {
    if (!isRecord(issue)) return '[unserializable]';
    return Object.fromEntries(
      Object.entries(issue)
        .filter(([key]) => !/(token|secret|authorization|api[-_]?key|password)/i.test(key))
        .map(([key, value]) => [
          key,
          typeof value === 'string' ? sanitizeMessage(value) : Array.isArray(value) ? value : value,
        ]),
    );
  });
}

function concludeProbe(results: { errorCode?: string }[], fallback: string): string {
  if (results.some((result) => result.errorCode === 'AUTH_OR_PERMISSION_BLOCKED')) {
    return 'AUTH_OR_PERMISSION_BLOCKED';
  }
  return fallback;
}

function firstFoundCandidate(results: { candidates: CatalogCandidate[] }[]) {
  return results.find((result) => result.candidates.length > 0)?.candidates[0] ?? null;
}

function firstFoundCandidates(results: { candidates: CatalogCandidate[] }[]) {
  return results.find((result) => result.candidates.length > 0)?.candidates ?? [];
}

function rawKeys(value: unknown): string[] {
  return isRecord(value) ? Object.keys(value).sort() : [];
}

function readString(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim() !== '') return value;
  if (typeof value === 'number') return String(value);
  return undefined;
}

function readStringField(value: unknown, field: string): string | undefined {
  return isRecord(value) ? readString(value[field]) : undefined;
}

function readNumberField(value: unknown, field: string): number | undefined {
  if (!isRecord(value)) return undefined;
  const entry = value[field];
  return typeof entry === 'number' ? entry : undefined;
}

function readBoolean(value: unknown): boolean | undefined {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    if (/^(ativo|active|true|1)$/i.test(value)) return true;
    if (/^(inativo|inactive|false|0)$/i.test(value)) return false;
  }
  return undefined;
}

function sanitizeMessage(message: string): string {
  return message
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
    .replace(/\b\d{11,14}\b/g, '[document]')
    .replace(/(authorization|token|secret|api[-_]?key)=?[^,\s]*/gi, '$1=[redacted]')
    .slice(0, 300);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
