import { Injectable } from '@nestjs/common';
import { ZodError } from 'zod';
import { AppConfigService } from '../../config/app-config.service';
import { ApplicationError } from '../../common/errors/application-error';
import { ExternalHttpError } from '../../http/external-http-client.errors';
import { OrderMappingService } from '../orders/order-mapping.service';
import { ProductMappingService } from './product-mapping.service';
import { MagazordProductsClient } from '../../integrations/magazord/products/magazord-products.client';
import { MagazordProductStocksClient } from '../../integrations/magazord/products/magazord-product-stocks.client';
import { MagazordProductVariationsClient } from '../../integrations/magazord/products/magazord-product-variations.client';
import { MagazordHttpClientFactory } from '../../integrations/magazord/http/magazord-http-client.factory';

const PAVANI_REFERENCE_ORDER_ID = '0012605146661';
const PAVANI_DEPOSIT_ID = '186';
const PAVANI_DEPOSIT_NAME = 'Lojista Pavani Calcados';
const PAVANI_REFERENCE_SKUS = ['57078117-25-MARI', '57104002-25-PRET', '60026155-25-AZUL'];
const DEPOSIT_KEY_PATTERN =
  /deposito|deposit|lojista|loja|seller|merchant|centroDistribuicao|centro_distribuicao/i;
const VARIATION_PATH_PATTERN = /variac|variaç|deriv/i;
const MAX_PATH_PROBE_CALLS = 18;

@Injectable()
export class MagazordDepositDiscoveryService {
  constructor(
    private readonly config: AppConfigService,
    private readonly orderMappings: OrderMappingService,
    private readonly productMappings: ProductMappingService,
    private readonly magazordProducts: MagazordProductsClient,
    private readonly magazordStocks: MagazordProductStocksClient,
    private readonly magazordVariations: MagazordProductVariationsClient,
    private readonly magazordHttpClientFactory: MagazordHttpClientFactory,
  ) {}

  async getPavaniReferenceSummary(accountId: string) {
    try {
      const orderMapping = await this.orderMappings.getByMagazordOrderId(
        accountId,
        PAVANI_REFERENCE_ORDER_ID,
      );
      const rawOrder = asRecord(orderMapping.rawMagazordOrder);
      const orderItemEvidence = extractOrderItemEvidence(rawOrder);
      return {
        reference: 'PAVANI_186_READ_ONLY_REFERENCE',
        magazordOrderId: PAVANI_REFERENCE_ORDER_ID,
        expectedDepositId: PAVANI_DEPOSIT_ID,
        expectedDepositName: PAVANI_DEPOSIT_NAME,
        orderEvidenceFound: orderItemEvidence.length > 0,
        orderItemEvidence: orderItemEvidence.slice(0, 5),
        discoveredDepositFieldCandidates: discoverDepositCandidates(rawOrder).slice(0, 20),
        confidence:
          orderItemEvidence.some((item) => item.depositId === PAVANI_DEPOSIT_ID) &&
          orderItemEvidence.length > 0
            ? 'HIGH_FOR_ORDER_ITEMS'
            : 'UNKNOWN',
        writesPerformed: false,
      };
    } catch {
      return {
        reference: 'PAVANI_186_READ_ONLY_REFERENCE',
        magazordOrderId: PAVANI_REFERENCE_ORDER_ID,
        expectedDepositId: PAVANI_DEPOSIT_ID,
        expectedDepositName: PAVANI_DEPOSIT_NAME,
        orderEvidenceFound: false,
        orderItemEvidence: [],
        discoveredDepositFieldCandidates: [],
        confidence: 'UNAVAILABLE_LOCAL_ORDER_MAPPING',
        writesPerformed: false,
      };
    }
  }

  async debugProductDeposit(
    accountId: string,
    productId: string,
    orderId = PAVANI_REFERENCE_ORDER_ID,
  ) {
    const orderSummary = await this.getPavaniReferenceSummary(accountId);
    const mappingEvidence = await this.getMappingEvidence(accountId);
    const pavaniItemEvidence = selectPavaniItemEvidence(orderSummary, productId);
    const variationId = readString(pavaniItemEvidence?.variationId);
    const sku = readString(pavaniItemEvidence?.sku);
    const pathsAttempted = this.buildPathsAttempted(productId, variationId, sku);
    const productRead = await this.safeReadProduct(accountId, productId);
    const variationRead = await this.safeReadVariation(accountId, productId, variationId);
    const stockByProductRead = await this.safeReadProductStock(accountId, productId);
    const stockByVariationRead = await this.safeReadVariationStock(
      accountId,
      productId,
      variationId,
    );
    const skuRead = await this.safeReadSku(accountId, sku);

    const productCandidateFields = readCandidates(productRead);
    const variationCandidateFields = [
      ...readCandidates(variationRead),
      ...productCandidateFields.filter((candidate) =>
        pathMatches(candidate, VARIATION_PATH_PATTERN),
      ),
    ];
    const stockCandidateFields = [
      ...readCandidates(stockByProductRead),
      ...readCandidates(stockByVariationRead),
    ];
    const skuCandidateFields = readCandidates(skuRead);
    const allProviderCandidateFields = [
      ...productCandidateFields,
      ...variationCandidateFields,
      ...stockCandidateFields,
      ...skuCandidateFields,
    ];
    const depositCandidateFields = allProviderCandidateFields.filter((candidate) =>
      pathMatches(candidate, /deposit/i),
    );
    const lojistaCandidateFields = allProviderCandidateFields.filter((candidate) =>
      pathMatches(candidate, /lojista|loja|seller|merchant/i),
    );
    const confidence = classifyConfidence(
      productCandidateFields,
      variationCandidateFields,
      stockCandidateFields,
      orderSummary,
    );
    const depositMappingHypothesis = buildDepositMappingHypothesis(
      orderSummary,
      productCandidateFields,
      variationCandidateFields,
      stockCandidateFields,
      confidence,
    );

    return {
      accountId,
      productId,
      productFound: readBoolean(productRead, 'found') ?? false,
      source: 'READ_ONLY',
      referenceOrderId: orderId,
      requestedIdentifiers: {
        productId,
        variationId,
        sku,
      },
      pathsAttempted,
      pathBlockers: this.pathBlockers(pathsAttempted),
      pavaniReference: {
        depositId: PAVANI_DEPOSIT_ID,
        depositName: PAVANI_DEPOSIT_NAME,
        isProductionRoute: false,
        mustNotBecomeTargetBlingRoute: true,
      },
      pavaniOrderItemEvidence: readArrayField(orderSummary, 'orderItemEvidence'),
      orderEvidence: orderSummary,
      mappingEvidence,
      productRead,
      variationRead,
      stockRead: stockByProductRead,
      stockByProductRead,
      stockByVariationRead,
      skuRead,
      productCandidateFields,
      variationCandidateFields,
      stockCandidateFields,
      skuCandidateFields,
      depositCandidateFields,
      lojistaCandidateFields,
      rawKeys: {
        product: readArrayField(productRead, 'rawKeys') ?? [],
        variation: readArrayField(variationRead, 'rawKeys') ?? [],
        stockByProduct: readArrayField(stockByProductRead, 'rawKeys') ?? [],
        stockByVariation: readArrayField(stockByVariationRead, 'rawKeys') ?? [],
        sku: readArrayField(skuRead, 'rawKeys') ?? [],
      },
      sanitizedRawPreview: {
        product: sanitizeReadPreview(productRead),
        variation: sanitizeReadPreview(variationRead),
        stockByProduct: sanitizeReadPreview(stockByProductRead),
        stockByVariation: sanitizeReadPreview(stockByVariationRead),
        sku: sanitizeReadPreview(skuRead),
      },
      matchedKnownDepositId:
        confidence === 'FOUND_IN_PRODUCT' ||
        confidence === 'FOUND_IN_VARIATION' ||
        confidence === 'FOUND_IN_STOCK'
          ? PAVANI_DEPOSIT_ID
          : null,
      matchedKnownDepositName: confidence !== 'NOT_FOUND' ? PAVANI_DEPOSIT_NAME : null,
      confidence,
      depositMappingHypothesis,
      conclusion: depositMappingHypothesis,
      pathProbeRecommended:
        confidence === 'FOUND_IN_ORDER_ONLY' &&
        depositMappingHypothesis.likelyWritePath === 'UNKNOWN',
      nextDiagnosticEndpoint:
        confidence === 'FOUND_IN_ORDER_ONLY' &&
        depositMappingHypothesis.likelyWritePath === 'UNKNOWN'
          ? `/admin/magazord/catalog/${encodeURIComponent(accountId)}/deposit-path-probe`
          : null,
      recommendedProbeCommand:
        confidence === 'FOUND_IN_ORDER_ONLY' &&
        depositMappingHypothesis.likelyWritePath === 'UNKNOWN'
          ? `GET /admin/magazord/catalog/${accountId}/deposit-path-probe?productId=${encodeURIComponent(productId)}${variationId ? `&variationId=${encodeURIComponent(variationId)}` : ''}${sku ? `&sku=${encodeURIComponent(sku)}` : ''}`
          : null,
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  async probeDepositPaths(
    accountId: string,
    input: {
      productId?: string;
      variationId?: string;
      sku?: string;
      codigoPai?: string;
    },
  ) {
    const startedAt = Date.now();
    const requestedIdentifiers = {
      productId: input.productId ?? null,
      variationId: input.variationId ?? null,
      sku: input.sku ?? null,
      codigoPai: input.codigoPai ?? null,
    };
    const candidates = this.buildProbeCandidates(requestedIdentifiers).slice(
      0,
      MAX_PATH_PROBE_CALLS,
    );
    const client = await this.magazordHttpClientFactory.createForAccount(accountId);
    const probeResults = [];

    for (const candidate of candidates) {
      if (!candidate.providerPath) {
        probeResults.push({
          label: candidate.label,
          providerPath: null,
          method: 'GET',
          attempted: false,
          found: false,
          errorCode: 'PATH_NOT_CONFIGURED',
        });
        continue;
      }

      const start = Date.now();
      try {
        const response = await client.get<unknown>(candidate.providerPath, {
          retryEnabled: false,
          maxRetries: 0,
        });
        const raw = response.data;
        const rawRecord = asRecord(raw);
        const depositFieldCandidates = discoverDepositCandidates(raw);
        const lojistaFieldCandidates = depositFieldCandidates.filter((entry) =>
          pathMatches(entry, /lojista|loja|seller|merchant/i),
        );
        probeResults.push({
          label: candidate.label,
          providerPath: candidate.providerPath,
          method: 'GET',
          attempted: true,
          statusCode: response.status,
          found: response.status >= 200 && response.status < 300,
          rawKeys: Object.keys(rawRecord).sort().slice(0, 30),
          depositFieldCandidates,
          lojistaFieldCandidates,
          productIdMatches: valueAppearsInPayload(raw, requestedIdentifiers.productId),
          variationIdMatches: valueAppearsInPayload(raw, requestedIdentifiers.variationId),
          skuMatches: valueAppearsInPayload(raw, requestedIdentifiers.sku),
          durationMs: Date.now() - start,
        });
      } catch (error) {
        const sanitized = sanitizeError(error);
        probeResults.push({
          label: candidate.label,
          providerPath: candidate.providerPath,
          method: 'GET',
          attempted: true,
          statusCode: sanitized.statusCode,
          found: false,
          errorCode: sanitized.errorCode,
          errorMessage: sanitized.errorMessage,
          responseBodyKeys: sanitized.responseBodyKeys,
          parserError: sanitized.parserError,
          durationMs: Date.now() - start,
        });
      }
    }

    const conclusion = classifyProbe(probeResults);
    const bestCandidate = selectBestProbeCandidate(probeResults);
    return {
      accountId,
      requestedIdentifiers,
      maxProbeCalls: MAX_PATH_PROBE_CALLS,
      attemptedCount: probeResults.filter((result) => result.attempted).length,
      probeResults,
      bestCandidate,
      conclusion,
      writesPerformed: false,
      providerWritesPerformed: false,
      durationMs: Date.now() - startedAt,
    };
  }

  private buildProbeCandidates(input: {
    productId: string | null;
    variationId: string | null;
    sku: string | null;
    codigoPai: string | null;
  }) {
    const productId = input.productId;
    const variationId = input.variationId;
    const sku = input.sku;
    const codigoPai = input.codigoPai;
    return dedupeProbeCandidates([
      {
        label: 'CONFIG_PRODUCT_BY_ID',
        providerPath: productId
          ? buildConfiguredPath(this.config.magazordProductByIdPath, { id: productId })
          : null,
      },
      {
        label: 'PRODUCT_BY_QUERY_ID',
        providerPath: productId ? `/produtos?id=${encodeURIComponent(productId)}` : null,
      },
      {
        label: 'CONFIG_PRODUCT_BY_SKU',
        providerPath: sku
          ? buildConfiguredPath(this.config.magazordProductBySkuPath, { sku })
          : null,
      },
      {
        label: 'PRODUCT_BY_SKU_PARAM',
        providerPath: sku ? `/produtos?sku=${encodeURIComponent(sku)}` : null,
      },
      {
        label: 'PRODUCT_BY_CODIGO_PARAM',
        providerPath: sku ? `/produtos?codigo=${encodeURIComponent(sku)}` : null,
      },
      {
        label: 'PRODUCT_BY_CODIGO_PAI_PARAM',
        providerPath: codigoPai ? `/produtos?codigoPai=${encodeURIComponent(codigoPai)}` : null,
      },
      {
        label: 'CONFIG_PRODUCT_VARIATIONS',
        providerPath: productId
          ? buildConfiguredPath(this.config.magazordProductVariationsPath, { productId })
          : null,
      },
      {
        label: 'CONFIG_VARIATION_BY_ID',
        providerPath:
          productId && variationId
            ? buildConfiguredPath(this.config.magazordProductVariationByIdPath, {
                productId,
                variationId,
              })
            : null,
      },
      {
        label: 'VARIATION_BY_GLOBAL_PRODUCT_PATH',
        providerPath: variationId ? `/produtos/variacoes/${encodeURIComponent(variationId)}` : null,
      },
      {
        label: 'VARIATION_BY_GLOBAL_PATH',
        providerPath: variationId ? `/variacoes/${encodeURIComponent(variationId)}` : null,
      },
      {
        label: 'STOCK_BY_PRODUCT_ALT',
        providerPath: productId ? `/estoque/produtos/${encodeURIComponent(productId)}` : null,
      },
      {
        label: 'STOCK_BY_VARIATION_ALT',
        providerPath: variationId ? `/estoque/variacoes/${encodeURIComponent(variationId)}` : null,
      },
      {
        label: 'CONFIG_STOCK_BY_PRODUCT',
        providerPath: productId
          ? buildConfiguredPath(this.config.magazordProductStockPath, { productId })
          : null,
      },
      {
        label: 'CONFIG_STOCK_BY_VARIATION',
        providerPath:
          productId && variationId
            ? buildConfiguredPath(this.config.magazordProductVariationStockPath, {
                productId,
                variationId,
              })
            : null,
      },
      { label: 'DEPOSITOS', providerPath: '/depositos' },
      { label: 'ESTOQUES', providerPath: '/estoques' },
      { label: 'LOJISTAS', providerPath: '/lojistas' },
      { label: 'MARKETPLACE_LOJISTAS', providerPath: '/marketplace/lojistas' },
    ]);
  }

  async debugFirstMappedPavaniProduct(accountId: string) {
    const mappingEvidence = await this.getMappingEvidence(accountId);
    const firstMappedProduct = mappingEvidence.find((entry) => entry.magazordProductId);
    return this.debugProductDeposit(
      accountId,
      firstMappedProduct?.magazordProductId ?? 'local-only',
      PAVANI_REFERENCE_ORDER_ID,
    );
  }

  private buildPathsAttempted(productId: string, variationId: string | null, sku: string | null) {
    return {
      productByIdPath: buildConfiguredPath(this.config.magazordProductByIdPath, {
        id: productId,
      }),
      variationByIdPath: variationId
        ? buildConfiguredPath(this.config.magazordProductVariationByIdPath, {
            productId,
            variationId,
          })
        : null,
      stockByProductPath: buildConfiguredPath(this.config.magazordProductStockPath, {
        productId,
      }),
      stockByVariationPath: variationId
        ? buildConfiguredPath(this.config.magazordProductVariationStockPath, {
            productId,
            variationId,
          })
        : null,
      skuLookupPath: sku
        ? buildConfiguredPath(this.config.magazordProductBySkuPath, {
            sku,
          })
        : null,
    };
  }

  private pathBlockers(paths: Record<string, string | null>) {
    const blockers = [];
    if (!paths.productByIdPath) blockers.push('MAGAZORD_PRODUCT_READ_PATH_NOT_CONFIGURED');
    if (!paths.stockByProductPath) blockers.push('MAGAZORD_STOCK_READ_PATH_NOT_CONFIGURED');
    return blockers;
  }

  private async getMappingEvidence(accountId: string) {
    const evidence = [];
    for (const sku of PAVANI_REFERENCE_SKUS) {
      const mapping = await this.productMappings.findBySku(accountId, sku);
      evidence.push({
        sku,
        productMappingFound: Boolean(mapping),
        blingProductId: mapping?.blingProductId ?? null,
        magazordProductId: mapping?.magazordProductId ?? null,
      });
    }
    return evidence;
  }

  private async safeReadProduct(accountId: string, productId: string) {
    if (!productId || productId === 'local-only') {
      return skippedRead(
        'PRODUCT_BY_ID',
        this.config.magazordProductByIdPath,
        'PRODUCT_ID_NOT_PROVIDED',
      );
    }
    const providerPath = buildConfiguredPath(this.config.magazordProductByIdPath, {
      id: productId,
    });
    const start = Date.now();
    try {
      const product = await this.magazordProducts.getProductById(accountId, productId);
      const raw = asRecord(product.rawPayload);
      return {
        attempted: true,
        found: true,
        operation: 'PRODUCT_BY_ID',
        providerPath,
        requestMethod: 'GET',
        durationMs: Date.now() - start,
        id: product.id,
        sku: product.codigo,
        nome: product.nome,
        rawKeys: Object.keys(raw).sort(),
        depositFieldCandidates: discoverDepositCandidates(raw),
        providerDataPreview: {
          id: product.id,
          sku: product.codigo,
          nome: product.nome,
          rawKeys: Object.keys(raw).sort().slice(0, 30),
        },
      };
    } catch (error) {
      return failedRead('PRODUCT_BY_ID', providerPath, error, Date.now() - start);
    }
  }

  private async safeReadVariation(
    accountId: string,
    productId: string,
    variationId: string | null,
  ) {
    if (!productId || productId === 'local-only') {
      return skippedRead(
        'VARIATION_BY_ID',
        this.config.magazordProductVariationByIdPath,
        'PRODUCT_ID_NOT_PROVIDED',
      );
    }
    if (!variationId) {
      return skippedRead(
        'VARIATION_BY_ID',
        this.config.magazordProductVariationByIdPath,
        'VARIATION_ID_NOT_FOUND_IN_ORDER_EVIDENCE',
      );
    }
    const providerPath = buildConfiguredPath(this.config.magazordProductVariationByIdPath, {
      productId,
      variationId,
    });
    const start = Date.now();
    try {
      const variation = await this.magazordVariations.getVariationById(
        accountId,
        productId,
        variationId,
      );
      const raw = asRecord(variation.rawPayload);
      return {
        attempted: true,
        found: true,
        operation: 'VARIATION_BY_ID',
        providerPath,
        requestMethod: 'GET',
        durationMs: Date.now() - start,
        id: variation.id,
        sku: variation.codigo,
        rawKeys: Object.keys(raw).sort(),
        depositFieldCandidates: discoverDepositCandidates(raw),
        providerDataPreview: {
          id: variation.id,
          sku: variation.codigo,
          rawKeys: Object.keys(raw).sort().slice(0, 30),
        },
      };
    } catch (error) {
      return failedRead('VARIATION_BY_ID', providerPath, error, Date.now() - start);
    }
  }

  private async safeReadProductStock(accountId: string, productId: string) {
    if (!productId || productId === 'local-only') {
      return skippedRead(
        'STOCK_BY_PRODUCT',
        this.config.magazordProductStockPath,
        'PRODUCT_ID_NOT_PROVIDED',
      );
    }
    const providerPath = buildConfiguredPath(this.config.magazordProductStockPath, { productId });
    const start = Date.now();
    try {
      const stock = await this.magazordStocks.getProductStock(accountId, productId);
      const raw = asRecord(stock.rawPayload);
      return {
        attempted: true,
        found: true,
        operation: 'STOCK_BY_PRODUCT',
        providerPath,
        requestMethod: 'GET',
        durationMs: Date.now() - start,
        rawKeys: Object.keys(raw).sort(),
        depositFieldCandidates: discoverDepositCandidates(raw),
        providerDataPreview: {
          rawKeys: Object.keys(raw).sort().slice(0, 30),
        },
      };
    } catch (error) {
      return failedRead('STOCK_BY_PRODUCT', providerPath, error, Date.now() - start);
    }
  }

  private async safeReadVariationStock(
    accountId: string,
    productId: string,
    variationId: string | null,
  ) {
    if (!productId || productId === 'local-only') {
      return skippedRead(
        'STOCK_BY_VARIATION',
        this.config.magazordProductVariationStockPath,
        'PRODUCT_ID_NOT_PROVIDED',
      );
    }
    if (!variationId) {
      return skippedRead(
        'STOCK_BY_VARIATION',
        this.config.magazordProductVariationStockPath,
        'VARIATION_ID_NOT_FOUND_IN_ORDER_EVIDENCE',
      );
    }
    const providerPath = buildConfiguredPath(this.config.magazordProductVariationStockPath, {
      productId,
      variationId,
    });
    const start = Date.now();
    try {
      const stock = await this.magazordStocks.getVariationStock(accountId, productId, variationId);
      const raw = asRecord(stock.rawPayload);
      return {
        attempted: true,
        found: true,
        operation: 'STOCK_BY_VARIATION',
        providerPath,
        requestMethod: 'GET',
        durationMs: Date.now() - start,
        rawKeys: Object.keys(raw).sort(),
        depositFieldCandidates: discoverDepositCandidates(raw),
        providerDataPreview: {
          rawKeys: Object.keys(raw).sort().slice(0, 30),
        },
      };
    } catch (error) {
      return failedRead('STOCK_BY_VARIATION', providerPath, error, Date.now() - start);
    }
  }

  private async safeReadSku(accountId: string, sku: string | null) {
    if (!sku) {
      return skippedRead(
        'SKU_LOOKUP',
        this.config.magazordProductBySkuPath,
        'SKU_NOT_FOUND_IN_ORDER_EVIDENCE',
      );
    }
    const providerPath = buildConfiguredPath(this.config.magazordProductBySkuPath, { sku });
    const start = Date.now();
    try {
      const lookup = await this.magazordProducts.findProductBySku(accountId, sku);
      const raw = asRecord(lookup);
      return {
        attempted: true,
        found: lookup.found,
        operation: 'SKU_LOOKUP',
        providerPath,
        requestMethod: 'GET',
        durationMs: Date.now() - start,
        rawKeys: Object.keys(raw).sort(),
        depositFieldCandidates: discoverDepositCandidates(raw),
        providerDataPreview: {
          rawKeys: Object.keys(raw).sort().slice(0, 30),
        },
      };
    } catch (error) {
      return failedRead('SKU_LOOKUP', providerPath, error, Date.now() - start);
    }
  }
}

function buildDepositMappingHypothesis(
  orderSummary: unknown,
  productCandidates: unknown[],
  variationCandidates: unknown[],
  stockCandidates: unknown[],
  confidence: string,
) {
  const productDepositFieldConfirmed = candidateMatchesKnownDeposit(productCandidates);
  const variationDepositFieldConfirmed = candidateMatchesKnownDeposit(variationCandidates);
  const stockDepositFieldConfirmed = candidateMatchesKnownDeposit(stockCandidates);
  const hasProviderDepositEvidence =
    productDepositFieldConfirmed || variationDepositFieldConfirmed || stockDepositFieldConfirmed;
  const likelyWritePath = stockDepositFieldConfirmed
    ? 'STOCK_FIELD'
    : variationDepositFieldConfirmed
      ? 'VARIATION_FIELD'
      : productDepositFieldConfirmed
        ? 'PRODUCT_FIELD'
        : 'UNKNOWN';
  return {
    orderItemDepositFieldConfirmed: hasOrderItemDepositEvidence(orderSummary),
    productDepositFieldConfirmed,
    variationDepositFieldConfirmed,
    stockDepositFieldConfirmed,
    likelyWritePath,
    confirmedOrderItemField: 'arrayPedidoRastreio[*].pedidoItem[*].deposito',
    productOrStockDepositFieldFound: hasProviderDepositEvidence,
    confidence,
    depositWritePathCandidate: likelyWritePath,
    safeHypothesisForCame251:
      'Order items expose deposito/depositoNome. Product/stock payload must not be written until the Magazord product or stock contract field for deposito 251 is confirmed.',
    recommendedNextAction: hasProviderDepositEvidence
      ? 'Confirmar no painel/API Magazord se o campo candidato e gravavel para associar produto/estoque ao deposito 251 antes de liberar qualquer escrita CAME.'
      : 'Manter escrita CAME bloqueada e confirmar no painel/API Magazord onde produto, variacao ou estoque recebem o deposito/lojista.',
    recommendedBlockers: hasProviderDepositEvidence
      ? ['MAGAZORD_DEPOSIT_MAPPING_REQUIRES_OPERATOR_CONFIRMATION']
      : ['MAGAZORD_DEPOSIT_MAPPING_NOT_CONFIRMED', 'MAGAZORD_PRODUCT_DEPOSIT_FIELD_UNKNOWN'],
  };
}

function dedupeProbeCandidates(candidates: { label: string; providerPath: string | null }[]) {
  const seen = new Set<string>();
  return candidates.filter((candidate) => {
    const key = candidate.providerPath ?? candidate.label;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function selectBestProbeCandidate(results: Record<string, unknown>[]) {
  return (
    results.find((result) => candidatesContainKnownDeposit(readCandidatesFromProbe(result))) ??
    results.find((result) => result.found === true) ??
    null
  );
}

function classifyProbe(results: Record<string, unknown>[]) {
  const foundWithDeposit = results.find((result) =>
    candidatesContainKnownDeposit(readCandidatesFromProbe(result)),
  );
  if (foundWithDeposit) {
    const label = typeof foundWithDeposit.label === 'string' ? foundWithDeposit.label : '';
    const likelyWritePath = label.includes('STOCK')
      ? 'STOCK_FIELD'
      : label.includes('VARIATION')
        ? 'VARIATION_FIELD'
        : label.includes('DEPOSIT') || label.includes('LOJISTA')
          ? 'PANEL_ONLY'
          : 'PRODUCT_FIELD';
    const conclusion = label.includes('STOCK')
      ? 'STOCK_ENDPOINT_CONFIRMED'
      : label.includes('VARIATION')
        ? 'VARIATION_ENDPOINT_CONFIRMED'
        : label.includes('DEPOSIT') || label.includes('LOJISTA')
          ? 'SELLER_OR_DEPOSIT_ENDPOINT_CONFIRMED'
          : 'PRODUCT_ENDPOINT_CONFIRMED';
    return {
      status: conclusion,
      likelyWritePath,
      exactPath: foundWithDeposit.providerPath ?? null,
      confidence: 'PROVIDER_READ_FOUND_DEPOSIT_FIELD',
      blockers: ['MAGAZORD_DEPOSIT_MAPPING_REQUIRES_OPERATOR_CONFIRMATION'],
      recommendedNextAction:
        'Confirmar operacionalmente se o path/campo encontrado e o contrato correto de escrita para associar CAME ao deposito 251.',
    };
  }

  const hasAuthBlock = results.some(
    (result) => result.statusCode === 401 || result.statusCode === 403,
  );
  if (hasAuthBlock) {
    return {
      status: 'AUTH_OR_PERMISSION_BLOCKED',
      likelyWritePath: 'UNKNOWN',
      confidence: 'BLOCKED_BY_PROVIDER_AUTH_OR_PERMISSION',
      blockers: ['MAGAZORD_PRODUCT_DEPOSIT_FIELD_UNKNOWN'],
      recommendedNextAction:
        'Confirmar se as credenciais Magazord possuem permissao de leitura de produto/estoque/lojista.',
    };
  }

  const attempted = results.filter((result) => result.attempted === true);
  if (attempted.length === 0) {
    return {
      status: 'PATHS_NOT_CONFIGURED',
      likelyWritePath: 'UNKNOWN',
      confidence: 'NO_PATH_ATTEMPTED',
      blockers: [
        'MAGAZORD_PRODUCT_READ_PATH_NOT_CONFIGURED',
        'MAGAZORD_STOCK_READ_PATH_NOT_CONFIGURED',
      ],
      recommendedNextAction: 'Configurar paths de leitura Magazord antes de nova probe.',
    };
  }

  const foundAny = results.some((result) => result.found === true);
  return {
    status: foundAny ? 'ONLY_ORDER_ITEM_EVIDENCE_FOUND' : 'NO_READ_PATH_FOUND',
    likelyWritePath: 'UNKNOWN',
    confidence: foundAny ? 'PROVIDER_READ_WITHOUT_DEPOSIT_FIELD' : 'NO_PROVIDER_READ_MATCH',
    blockers: ['MAGAZORD_DEPOSIT_MAPPING_NOT_CONFIRMED', 'MAGAZORD_PRODUCT_DEPOSIT_FIELD_UNKNOWN'],
    recommendedNextAction:
      'Confirmar no painel/API Magazord ou suporte Magazord qual endpoint expõe produto/estoque por lojista/deposito.',
  };
}

function readCandidatesFromProbe(result: Record<string, unknown>) {
  const candidates = result.depositFieldCandidates;
  return Array.isArray(candidates) ? (candidates as unknown[]) : [];
}

function candidatesContainKnownDeposit(candidates: unknown[]) {
  return candidateMatchesKnownDeposit(candidates);
}

function valueAppearsInPayload(payload: unknown, expected: string | null) {
  if (!expected) return false;
  return JSON.stringify(sanitizePayloadForSearch(payload)).includes(expected);
}

function sanitizePayloadForSearch(payload: unknown): unknown {
  if (Array.isArray(payload)) return payload.slice(0, 20).map(sanitizePayloadForSearch);
  if (!isRecord(payload)) return payload;
  return Object.fromEntries(
    Object.entries(payload)
      .filter(
        ([key]) => !/token|secret|senha|password|authorization|email|cpf|cnpj|documento/i.test(key),
      )
      .slice(0, 60)
      .map(([key, value]) => [key, sanitizePayloadForSearch(value)]),
  );
}

function buildConfiguredPath(template: string | undefined, params: Record<string, string | null>) {
  if (!template || template.trim() === '') return null;
  return Object.entries(params).reduce((path, [key, value]) => {
    if (!value) return path;
    return path.replace(`{${key}}`, encodeURIComponent(value));
  }, template);
}

function skippedRead(operation: string, providerPath: string | undefined, reason: string) {
  return {
    attempted: false,
    found: false,
    operation,
    providerPath: providerPath && providerPath.trim() !== '' ? providerPath : null,
    requestMethod: 'GET',
    reason,
  };
}

function failedRead(
  operation: string,
  providerPath: string | null,
  error: unknown,
  durationMs: number,
) {
  const sanitized = sanitizeError(error);
  return {
    attempted: true,
    found: false,
    operation,
    providerPath,
    requestMethod: 'GET',
    durationMs,
    statusCode: sanitized.statusCode,
    errorCode: sanitized.errorCode,
    errorMessage: sanitized.errorMessage,
    responseBodyKeys: sanitized.responseBodyKeys,
    parserError: sanitized.parserError,
  };
}

function sanitizeError(error: unknown) {
  if (error instanceof ExternalHttpError) {
    return {
      statusCode: error.status,
      errorCode: error.code,
      errorMessage: sanitizeMessage(error.message),
      responseBodyKeys: isRecord(error.responseBodyMasked)
        ? Object.keys(error.responseBodyMasked).sort().slice(0, 20)
        : undefined,
    };
  }
  if (error instanceof ApplicationError) {
    return {
      statusCode: error.statusCode,
      errorCode: error.code,
      errorMessage: sanitizeMessage(error.message),
      responseBodyKeys: isRecord(error.details)
        ? Object.keys(error.details).sort().slice(0, 20)
        : undefined,
    };
  }
  if (error instanceof ZodError) {
    return {
      errorCode: 'SCHEMA_PARSE_ERROR',
      errorMessage: 'Provider response did not match expected Magazord schema',
      parserError: {
        name: 'ZodError',
        issueCount: error.issues.length,
        issues: error.issues.slice(0, 5).map((issue) => ({
          path: issue.path.join('.'),
          code: issue.code,
          message: sanitizeMessage(issue.message),
        })),
      },
    };
  }
  if (error instanceof Error) {
    const maybeZod = extractZodCause(error);
    return {
      statusCode: readNumberField(error, 'statusCode') ?? readNumberField(error, 'status'),
      errorCode: readStringField(error, 'code') ?? error.name,
      errorMessage: sanitizeMessage(error.message || error.name),
      parserError: maybeZod,
    };
  }
  return {
    errorCode: 'UNKNOWN_ERROR',
    errorMessage: 'Unknown provider read error',
  };
}

function extractZodCause(error: Error) {
  const cause = (error as { cause?: unknown }).cause;
  if (cause instanceof ZodError) {
    return {
      name: 'ZodError',
      issueCount: cause.issues.length,
      issues: cause.issues.slice(0, 5).map((issue) => ({
        path: issue.path.join('.'),
        code: issue.code,
        message: sanitizeMessage(issue.message),
      })),
    };
  }
  if (error.name === 'ZodError') {
    return { name: 'ZodError', issueCount: 0 };
  }
  return undefined;
}

function sanitizeMessage(message: string) {
  return message
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
    .replace(/\b\d{11,14}\b/g, '[document]')
    .replace(/(authorization|token|secret|api[-_]?key)=?[^,\s]*/gi, '$1=[redacted]')
    .slice(0, 300);
}

function readCandidates(value: unknown): unknown[] {
  if (!isRecord(value) || !Array.isArray(value.depositFieldCandidates)) return [];
  return value.depositFieldCandidates;
}

function classifyConfidence(
  productCandidates: unknown[],
  variationCandidates: unknown[],
  stockCandidates: unknown[],
  orderSummary: unknown,
) {
  if (candidateMatchesKnownDeposit(stockCandidates)) return 'FOUND_IN_STOCK';
  if (candidateMatchesKnownDeposit(variationCandidates)) return 'FOUND_IN_VARIATION';
  if (candidateMatchesKnownDeposit(productCandidates)) return 'FOUND_IN_PRODUCT';
  if (hasOrderItemDepositEvidence(orderSummary)) return 'FOUND_IN_ORDER_ONLY';
  return 'NOT_FOUND';
}

function candidateMatchesKnownDeposit(candidates: unknown[]) {
  return candidates.some((candidate) => {
    if (!isRecord(candidate)) return false;
    const preview = candidate.valuePreview;
    if (String(preview) === PAVANI_DEPOSIT_ID) return true;
    if (!isRecord(preview)) return false;
    return Object.values(preview).some((value) => String(value).includes(PAVANI_DEPOSIT_ID));
  });
}

function hasOrderItemDepositEvidence(orderSummary: unknown) {
  const evidence = readArrayField(orderSummary, 'orderItemEvidence') ?? [];
  return evidence.some((entry) => isRecord(entry) && entry.depositId === PAVANI_DEPOSIT_ID);
}

function selectPavaniItemEvidence(orderSummary: unknown, productId: string) {
  const evidence = readArrayField(orderSummary, 'orderItemEvidence') ?? [];
  const byProduct = evidence.find(
    (entry) => isRecord(entry) && String(entry.productId) === productId,
  );
  if (isRecord(byProduct)) return byProduct;
  const first = evidence.find(isRecord);
  return isRecord(first) ? first : undefined;
}

function extractOrderItemEvidence(raw: Record<string, unknown>) {
  const items = extractPedidoItems(raw);
  return items.map((item, index) => ({
    itemIndex: index,
    sku: readString(item.produtoDerivacaoCodigo ?? item.sku ?? item.codigo),
    productId: readString(item.produtoId ?? item.produto),
    variationId: readString(item.produtoDerivacaoId ?? item.derivacaoId),
    depositId: readString(item.deposito ?? item.depositoId ?? item.depositoCodigo),
    depositName: readString(item.depositoNome ?? item.lojista ?? item.lojaNome),
    rawFieldPaths: [
      `arrayPedidoRastreio[*].pedidoItem[${String(index)}].produtoDerivacaoCodigo`,
      `arrayPedidoRastreio[*].pedidoItem[${String(index)}].produtoId`,
      `arrayPedidoRastreio[*].pedidoItem[${String(index)}].produtoDerivacaoId`,
      `arrayPedidoRastreio[*].pedidoItem[${String(index)}].deposito`,
      `arrayPedidoRastreio[*].pedidoItem[${String(index)}].depositoNome`,
    ],
    rawKeys: Object.keys(item).sort(),
    canInformRouting:
      item.deposito !== undefined ||
      item.depositoId !== undefined ||
      item.depositoCodigo !== undefined,
  }));
}

function extractPedidoItems(raw: Record<string, unknown>): Record<string, unknown>[] {
  const data = asRecord(raw.data ?? raw);
  const rastreios = Array.isArray(data.arrayPedidoRastreio) ? data.arrayPedidoRastreio : [];
  return rastreios.flatMap((rastreio) => {
    const record = asRecord(rastreio);
    const pedidoItem = record.pedidoItem;
    if (Array.isArray(pedidoItem)) return pedidoItem.map(asRecord);
    if (isRecord(pedidoItem)) return [pedidoItem];
    return [];
  });
}

function discoverDepositCandidates(value: unknown, basePath = '', depth = 0): unknown[] {
  if (depth > 5 || value === null || value === undefined) return [];
  if (Array.isArray(value)) {
    return value.flatMap((entry, index) =>
      discoverDepositCandidates(entry, `${basePath}[${String(index)}]`, depth + 1),
    );
  }
  if (!isRecord(value)) return [];

  const candidates: unknown[] = [];
  for (const [key, entry] of Object.entries(value)) {
    const path = basePath ? `${basePath}.${key}` : key;
    if (DEPOSIT_KEY_PATTERN.test(key)) {
      candidates.push({
        path,
        key,
        valuePreview: previewValue(entry),
        valueType: Array.isArray(entry) ? 'array' : typeof entry,
        confidence: key.toLowerCase().includes('deposito') ? 'HIGH' : 'MEDIUM',
      });
    }
    candidates.push(...discoverDepositCandidates(entry, path, depth + 1));
  }
  return candidates;
}

function pathMatches(candidate: unknown, pattern: RegExp) {
  if (!isRecord(candidate)) return false;
  const path = typeof candidate.path === 'string' ? candidate.path : '';
  const key = typeof candidate.key === 'string' ? candidate.key : '';
  return pattern.test(path || key);
}

function readArrayField(value: unknown, field: string): unknown[] | undefined {
  if (!isRecord(value)) return undefined;
  const entry = value[field];
  return Array.isArray(entry) ? entry : undefined;
}

function readBoolean(value: unknown, field: string): boolean | undefined {
  if (!isRecord(value)) return undefined;
  const entry = value[field];
  return typeof entry === 'boolean' ? entry : undefined;
}

function readNumberField(value: unknown, field: string): number | undefined {
  if (!isRecord(value)) return undefined;
  const entry = value[field];
  return typeof entry === 'number' ? entry : undefined;
}

function readStringField(value: unknown, field: string): string | undefined {
  if (!isRecord(value)) return undefined;
  const entry = value[field];
  return typeof entry === 'string' ? entry : undefined;
}

function sanitizeReadPreview(readResult: unknown) {
  if (!isRecord(readResult)) return null;
  return {
    attempted: readResult.attempted === true,
    found: readResult.found === true,
    rawKeys: readArrayField(readResult, 'rawKeys') ?? [],
    depositFieldCandidates: readCandidates(readResult).slice(0, 20),
  };
}

function previewValue(value: unknown): unknown {
  if (Array.isArray(value)) return { type: 'array', count: value.length };
  if (isRecord(value)) return { type: 'object', keys: Object.keys(value).sort().slice(0, 20) };
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value).slice(0, 80);
  }
  return undefined;
}

function readString(value: unknown): string | null {
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  return null;
}

function asRecord(value: unknown): Record<string, unknown> {
  return isRecord(value) ? value : {};
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
