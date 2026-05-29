import { Injectable } from '@nestjs/common';
import { ProductMapping } from '@prisma/client';
import { NotFoundDomainError, ValidationDomainError } from '../../common/errors/domain-errors';
import { DatabaseService } from '../../database/database.service';
import { toOptionalPrismaJson } from '../../database/prisma-json';
import { AppConfigService } from '../../config/app-config.service';
import { MagazordProductsClient } from '../../integrations/magazord/products/magazord-products.client';
import { MagazordAuthService } from '../../integrations/magazord/auth/magazord-auth.service';
import { MagazordProductStocksClient } from '../../integrations/magazord/products/magazord-product-stocks.client';
import { MagazordProductPricesClient } from '../../integrations/magazord/products/magazord-product-prices.client';
import { MagazordStockMovementPayloadSchema } from '../../integrations/magazord/products/magazord-stocks.schemas';
import { BlingProductsReadClient } from '../../integrations/bling/products/bling-products-read.client';
import { BlingProductRaw } from '../../integrations/bling/products/bling-products.schemas';
import { extractRawImages } from '../../integrations/bling/products/bling-images.schemas';
import { BlingProductToCanonicalMapper } from '../../mappers/bling/bling-product-to-canonical.mapper';
import { BlingImageToCanonicalMapper } from '../../mappers/bling/bling-image-to-canonical.mapper';
import { CanonicalProductToMagazordSimpleProductMapper } from '../../mappers/magazord/canonical-product-to-magazord-simple-product.mapper';
import { CatalogResolverService } from '../catalog/catalog-resolver.service';
import { BrandMappingService } from '../catalog/brand-mapping.service';
import { CategoryMappingService } from '../catalog/category-mapping.service';
import { CanonicalProduct } from './canonical-product.schema';
import {
  buildDerivativeCodeSanitization,
  buildStockPolicy,
} from './came-product-pilot-sanitization';
import { CameStockMovementPrepService } from './came-stock-movement-prep.service';
import { MagazordDepositDiscoveryService } from './magazord-deposit-discovery.service';
import { ApplicationError } from '../../common/errors/application-error';
import { calculateImageSourceHash, sanitizeImageUrlForLogs } from './product-image-normalization';

const CAME_ACCOUNT_SLUG = 'loja-real-oauth';
const CAME_ACCOUNT_ID = 'dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66';
const CAME_TARGET_DEPOSIT_ID = '251';
const CAME_PILOT_BLING_PRODUCT_ID = '16654503584';
const CAME_PILOT_DERIVATIVE_CODE = 'vestido-gatinho-fluflu-cinza-04';
const CAME_PILOT_CATEGORY_ID = '18';
const CAME_PILOT_BRAND_ID = '154';
const CAME_PILOT_ORIGIN_MOVEMENT_CANDIDATE = '1';
const CAME_PILOT_PARENT_PRODUCT_CODE = 'vgatinho-fluflu';
const CAME_PILOT_DERIVATIVE_PRODUCT_CODE = 'vgatinho-fluflu-04';
const CAME_MAGAZORD_CODE_MAX_LENGTH = 25;
const MAX_CANDIDATE_LIMIT = 10;
const CAME_EMPTY_BRAND_SENTINEL_ID = 'CAME_EMPTY_BRAND_OPERATOR_SELECTED';
const CAME_CATEGORY_MAPPING_CONFIRMATION =
  'I_UNDERSTAND_THIS_ONLY_CREATES_LOCAL_CAME_CATEGORY_MAPPING';
const CAME_BRAND_MAPPING_CONFIRMATION = 'I_UNDERSTAND_THIS_ONLY_CREATES_LOCAL_CAME_BRAND_MAPPING';
const CAME_STOCK_MOVEMENT_SCOPE = 'CAME_STOCK_MOVEMENT';
const CAME_STOCK_MOVEMENT_REPAIR_CONFIRMATION =
  'I_UNDERSTAND_THIS_ONLY_REPAIRS_LOCAL_IDEMPOTENCY_FOR_UNCERTAIN_CAME_STOCK_MOVEMENT';
const CAME_STOCK_LEGACY_RESOLUTION_CONFIRMATION =
  'I_UNDERSTAND_THIS_ONLY_RESOLVES_LOCAL_LEGACY_STOCK_ATTEMPT';
const CAME_STOCK_LEGACY_RESOLUTION_STATUS = 'LEGACY_CODE_NOT_BLOCKING_CURRENT_DERIVATIVE';
const CAME_PRODUCT_CREATE_SCOPE = 'CAME_PRODUCT_CREATE';
const CAME_PARENT_PRODUCT_CREATE_SCOPE = 'CAME_PARENT_PRODUCT_CREATE';
const CAME_PRODUCT_DERIVATIVE_CREATE_SCOPE = 'CAME_PRODUCT_DERIVATIVE_CREATE';
const CAME_PRICE_UPDATE_SCOPE = 'CAME_PRICE_UPDATE';
const CAME_CANDIDATE_MAPPING_SCOPE = 'CAME_CANDIDATE_MAPPING';
const CAME_PARENT_PRODUCT_CREATE_PROVIDER_PATH = '/api/v2/site/produto';
const CAME_PARENT_PRODUCT_READ_PROVIDER_PATH = '/api/v2/site/produto/{codigoProduto}';
const CAME_PARENT_PRODUCT_CONFIRMATION_PHRASE =
  'I_UNDERSTAND_THIS_CREATES_REAL_CAME_PARENT_PRODUCT';
const CAME_PRODUCT_DERIVATIVE_CONFIRMATION_PHRASE =
  'I_UNDERSTAND_THIS_CREATES_REAL_CAME_PRODUCT_DERIVATIVE';
const CAME_PRICE_CONFIRMATION_PHRASE = 'I_UNDERSTAND_THIS_UPDATES_REAL_CAME_PRICE';
const CAME_PRICE_CREATE_PROVIDER_PATH = '/api/v1/preco';
const CAME_PRICE_LIST_PROVIDER_PATH = '/api/v1/listPreco';
const CAME_PRICE_TABLE_LIST_PROVIDER_PATH = '/api/v2/site/tabelaPreco';
const CAME_PRICE_TABLE_ITEM_LIST_PROVIDER_PATH = '/api/v2/site/tabelaPrecoItem';
const CAME_STOCK_MOVEMENT_CREATE_PROVIDER_PATH = '/api/v1/estoque';
const CAME_STOCK_LIST_PROVIDER_PATH = '/api/v1/listEstoque';
const CAME_STOCK_MOVEMENT_LIST_PROVIDER_PATH = '/api/v1/listMovimentacaoEstoque';
const CAME_IMAGE_MEDIA_LIST_PROVIDER_PATH = '/api/v2/site/midia';
const CAME_IMAGE_MEDIA_UPLOAD_PROVIDER_PATH = '/api/v2/site/midia/upload';
const CAME_IMAGE_DERIVATIVE_MEDIA_PROVIDER_PATH =
  '/api/v2/site/produto/{codigoProduto}/derivacao/{codigo}/midia';
const CAME_IMAGE_PARENT_MEDIA_PROVIDER_PATH = '/api/v2/site/produto/{codigoProduto}/midias';
const CAME_IMAGE_UPLOAD_SCOPE = 'CAME_IMAGE_UPLOAD_DERIVATIVE';
const CAME_IMAGE_CONFIRMATION_PHRASE = 'I_UNDERSTAND_THIS_UPLOADS_AND_LINKS_REAL_CAME_IMAGE';
const CAME_IMAGE_MAX_DOWNLOAD_BYTES = 5 * 1024 * 1024;
const CAME_CANDIDATE_MAPPING_VALIDATE_CONFIRMATION =
  'I_UNDERSTAND_THIS_ONLY_VALIDATES_CAME_MAPPING';
const CAME_CANDIDATE_MAPPING_CONFIRM_LOCAL_PHRASE =
  'I_UNDERSTAND_THIS_ONLY_SAVES_LOCAL_MAPPING_AND_DOES_NOT_CREATE_MAGAZORD_PRODUCTS';

export interface CameFullPilotPackageInput {
  targetDepositId?: number;
  quantityForStockDryRun?: number;
  tipo?: number;
  tipoOperacao?: number | null;
  origemMovimento?: number | null;
  dataHoraMovimento?: string | null;
  magazordDerivativeCodeOverride?: string;
  includeImages?: boolean;
  includePrice?: boolean;
  includeStockMovement?: boolean;
}

export interface CameFinalPreflightInput extends CameFullPilotPackageInput {
  confirmedDerivativeCode?: string;
  confirmedInitialStockQuantity?: number;
  confirmDerivativeCode?: boolean;
  confirmInitialStockQuantity?: boolean;
  confirmStockMovementOrigin?: boolean;
  confirmDepositStockMovementHypothesis?: boolean;
}

export interface CameStockMovementExecuteRealControlledInput extends CameFinalPreflightInput {
  confirmationPhrase?: string;
}

export interface CameStockMovementRepairUncertainIdempotencyInput {
  idempotencyKey?: string;
  confirmationPhrase?: string;
}

export interface CamePricePreflightInput {
  confirmedDerivativeProductCode?: string;
  confirmedPriceTableId?: number | null;
  confirmPriceTable?: boolean;
  confirmedPrice?: number | null;
  confirmPrice?: boolean;
  confirmationPhrase?: string;
}

export interface CameStockReadinessInput {
  confirmedDerivativeProductCode?: string;
  confirmDerivativeProductCode?: boolean;
  confirmedDepositId?: number | null;
  confirmDeposit?: boolean;
  confirmedQuantity?: number | null;
  confirmQuantity?: boolean;
  confirmedStockType?: number | null;
  confirmedOperationType?: number | null;
  confirmedOriginMovement?: number | null;
  confirmOriginMovement?: boolean;
}

export interface CameStockLegacyUncertainResolveInput {
  confirmedLegacyDerivativeCode?: string;
  confirmedCurrentDerivativeCode?: string;
  confirmedDepositId?: number;
  confirmNoStockForLegacyCode?: boolean;
  confirmNoMovementsForLegacyCode?: boolean;
  confirmNoStockForCurrentCode?: boolean;
  confirmNoMovementsForCurrentCode?: boolean;
  confirmationPhrase?: string;
}

export interface CameImagePreflightInput {
  confirmedParentProductCode?: string;
  confirmedDerivativeProductCode?: string;
  confirmDerivativeProductCode?: boolean;
  confirmedTargetScope?: 'PARENT' | 'DERIVATIVE';
  confirmTargetScope?: boolean;
  maxImages?: number;
  confirmationPhrase?: string;
}

export interface CameCandidateMappingInput {
  confirmedParentProductCode?: string;
  confirmedDerivativeProductCode?: string;
  confirmCodes?: boolean;
  confirmedName?: string;
  confirmedBrandId?: number;
  confirmedCategoryId?: number;
  confirmedStoreId?: number;
  confirmedType?: number;
  confirmedOriginFiscal?: number;
  confirmedSizeDerivationId?: number;
  confirmedColorDerivationId?: number;
  confirmedSizeDerivationItemId?: number;
  confirmedColorDerivationItemId?: number;
  confirmedSizeValue?: string;
  confirmedColorValue?: string;
  confirmedPriceTableId?: number;
  confirmedPrice?: number;
  confirmedStockDepositId?: number;
  confirmedStockQuantity?: number;
  confirmedStockType?: number;
  confirmedStockOperationType?: number;
  confirmedStockOriginMovement?: number;
  confirmedImageTarget?: 'PARENT' | 'DERIVATIVE' | 'NONE';
  allowReplaceExistingMapping?: boolean;
  confirmationPhrase?: string;
}

interface CameCandidateMappingRecord {
  id: string;
  key: string;
  status: string;
  metadata: unknown;
  createdAt: Date;
  updatedAt: Date;
  completedAt: Date | null;
}

export interface CameProductRealControlledInput {
  confirmedDerivativeCode?: string;
  confirmDerivativeCode?: boolean;
  confirmCategoryMapping?: boolean;
  confirmBrandMapping?: boolean;
  includeImages?: boolean;
  includePrice?: boolean;
  confirmationPhrase?: string;
}

export interface CameCatalogPlanInput {
  confirmedParentProductCode?: string;
  confirmedDerivativeProductCode?: string;
  confirmCodes?: boolean;
  confirmedStoreId?: string | number | null;
  confirmStore?: boolean;
  confirmedOriginFiscal?: number | null;
  confirmOriginFiscal?: boolean;
  confirmedType?: number | null;
  confirmedCategoryId?: string | number | null;
  confirmedBrandId?: string | number | null;
  confirmedSizeDerivationId?: string | number | null;
  confirmedColorDerivationId?: string | number | null;
  confirmedSizeDerivationItemId?: string | number | null;
  confirmedColorDerivationItemId?: string | number | null;
  confirmDerivations?: boolean;
  confirmedSizeValue?: string | null;
  confirmedColorValue?: string | null;
  includePrice?: boolean;
  includeImages?: boolean;
  includeStock?: boolean;
  confirmationPhrase?: string;
}

export interface CameCategoryMappingInput {
  sourceBlingCategoryId: string;
  sourceBlingCategoryName?: string;
  targetMagazordCategoryId?: string;
  targetMagazordCategoryName?: string;
  confirmationPhrase?: string;
}

export interface CameBrandMappingInput {
  sourceBlingBrandId?: string;
  sourceBlingBrandName?: string;
  brandPolicy?: string;
  targetMagazordBrandId?: string;
  targetMagazordBrandName?: string;
  confirmationPhrase?: string;
}

export interface ProductPayloadValidationIssue {
  field: string;
  code: string;
  message: string;
  severity: 'BLOCKER' | 'WARNING';
}

export interface CanonicalMappingDiagnostics {
  attempted: boolean;
  usedFallback: boolean;
  failureCode?: string;
  failureMessage?: string;
  sourceRawKeys: string[];
  missingFields: string[];
  invalidFields: ProductPayloadValidationIssue[];
  normalizedFields: string[];
  fallbackReason?: string;
  recoverable: boolean;
}

interface ProductCreateProviderErrorSummary {
  code: string;
  message?: string;
  providerStatusCode?: number;
  providerErrorCode?: string;
  providerErrorMessage?: string;
  providerPath?: string;
  method?: string;
  requestId?: string;
  durationMs?: number;
  sanitizedProviderBody?: unknown;
}

@Injectable()
export class CameCatalogPrepService {
  private readonly blingMapper = new BlingProductToCanonicalMapper();
  private readonly blingImageMapper = new BlingImageToCanonicalMapper();
  private readonly magazordMapper = new CanonicalProductToMagazordSimpleProductMapper();

  constructor(
    private readonly database: DatabaseService,
    private readonly config: AppConfigService,
    private readonly magazordAuth: MagazordAuthService,
    private readonly catalogResolver: CatalogResolverService,
    private readonly categories: CategoryMappingService,
    private readonly brands: BrandMappingService,
    private readonly blingProducts: BlingProductsReadClient,
    private readonly depositDiscovery: MagazordDepositDiscoveryService,
    private readonly stockMovementPrep: CameStockMovementPrepService,
    private readonly magazordStocks: MagazordProductStocksClient,
    private readonly magazordPrices: MagazordProductPricesClient,
    private readonly magazordProducts: MagazordProductsClient,
  ) {}

  async getStatus() {
    const account = await this.findCameAccount();
    const magazordReadiness = account
      ? await this.magazordAuth.validateMagazordReadiness(account.id)
      : null;
    const blockers = [
      ...(!account ? ['CAME_BLING_ACCOUNT_NOT_FOUND'] : []),
      ...(account && !account.active ? ['CAME_BLING_ACCOUNT_INACTIVE'] : []),
      ...(!magazordReadiness?.readyForMagazordApi ? ['MAGAZORD_AUTH_NOT_READY'] : []),
      'MAGAZORD_REAL_WRITE_DISABLED',
      'CAME_CATALOG_REAL_WRITE_NOT_ENABLED',
      'MAGAZORD_DEPOSIT_MAPPING_NOT_CONFIRMED',
    ];
    const warnings = [
      'CAME_CATALOG_PILOT_FLAGS_NOT_ENABLED_BY_DEFAULT',
      'MAGAZORD_PRODUCT_DEPOSIT_FIELD_UNKNOWN',
    ];

    return {
      accountId: account?.id ?? CAME_ACCOUNT_ID,
      accountSlug: account?.slug ?? CAME_ACCOUNT_SLUG,
      targetDepositId: CAME_TARGET_DEPOSIT_ID,
      blingOAuthReady: Boolean(
        account?.active && account.blingAccessTokenEncrypted && account.blingRefreshTokenEncrypted,
      ),
      magazordAuthReady: magazordReadiness?.readyForMagazordApi ?? false,
      productReadEnabled: this.config.blingRealReadEnabled,
      magazordWriteEnabled: false,
      productSyncRealEnabled: false,
      flags: {
        cameCatalogPilotEnabled: false,
        cameCatalogAllowBlingRead: false,
        cameCatalogAllowMagazordWrite: false,
        magazordRealSyncEnabled: this.config.magazordRealSyncEnabled,
        realControlledBlockCatalogRealSyncByDefault:
          this.config.realControlledBlockCatalogRealSyncByDefault,
      },
      checks: [
        check('BLING_OAUTH_READY', Boolean(account?.blingRefreshTokenEncrypted)),
        check('MAGAZORD_AUTH_READY', magazordReadiness?.readyForMagazordApi ?? false),
        check('MAGAZORD_REAL_WRITE_DISABLED', !this.config.magazordRealSyncEnabled),
        check('PRODUCT_SYNC_REAL_DISABLED', true),
        check('DEPOSIT_251_MAPPING_CONFIRMED', false, 'MAGAZORD_DEPOSIT_MAPPING_NOT_CONFIRMED'),
      ],
      blockers: Array.from(new Set(blockers)),
      warnings: Array.from(new Set(warnings)),
      writesPerformed: false,
    };
  }

  getStockMovementAllowlistStatus() {
    const allowedDerivativeCodes = this.config.cameStockMovementAllowedDerivativeCodes;
    const allowedDepositIds = this.config.cameStockMovementAllowedDepositIds;
    const allowedOriginMovements = this.config.cameStockMovementAllowedOriginMovements;
    const derivativeCodeAllowed = allowedDerivativeCodes.includes(CAME_PILOT_DERIVATIVE_CODE);
    const depositAllowed = allowedDepositIds.includes(CAME_TARGET_DEPOSIT_ID);
    const originMovementAllowed = allowedOriginMovements.includes(
      CAME_PILOT_ORIGIN_MOVEMENT_CANDIDATE,
    );
    const blockers = [
      ...(!this.config.cameStockMovementRealEnabled ? ['CAME_STOCK_MOVEMENT_REAL_DISABLED'] : []),
      ...(!derivativeCodeAllowed ? ['CAME_STOCK_MOVEMENT_DERIVATIVE_CODE_NOT_ALLOWED'] : []),
      ...(!depositAllowed ? ['CAME_STOCK_MOVEMENT_DEPOSIT_NOT_ALLOWED'] : []),
      ...(!originMovementAllowed ? ['MAGAZORD_STOCK_MOVEMENT_ORIGIN_NOT_ALLOWED_BY_CONFIG'] : []),
    ];
    const warnings = [
      ...(originMovementAllowed
        ? [
            'MAGAZORD_STOCK_MOVEMENT_ORIGIN_ALLOWED_BY_LOCAL_CONFIG_BUT_REQUIRES_PROVIDER_CONFIRMATION',
          ]
        : []),
    ];

    return {
      cameStockMovementRealEnabled: this.config.cameStockMovementRealEnabled,
      allowedDerivativeCodes,
      allowedDepositIds,
      allowedOriginMovements,
      targetPilot: {
        blingProductId: CAME_PILOT_BLING_PRODUCT_ID,
        derivativeCode: CAME_PILOT_DERIVATIVE_CODE,
        targetDepositId: Number(CAME_TARGET_DEPOSIT_ID),
        originMovementCandidate: Number(CAME_PILOT_ORIGIN_MOVEMENT_CANDIDATE),
      },
      pilotAllowlistStatus: {
        derivativeCodeAllowed,
        depositAllowed,
        originMovementAllowed,
        readyForRealStockWrite: false,
        executionAllowed: false,
      },
      blockers: Array.from(new Set(blockers)),
      warnings,
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  getProductRealAllowlistStatus() {
    const allowedBlingProductIds = this.config.cameProductAllowedBlingProductIds;
    const allowedDerivativeCodes = this.config.cameProductAllowedDerivativeCodes;
    const allowedCategoryIds = this.config.cameProductAllowedCategoryIds;
    const allowedBrandIds = this.config.cameProductAllowedBrandIds;
    const blingProductAllowed = allowedBlingProductIds.includes(CAME_PILOT_BLING_PRODUCT_ID);
    const derivativeCodeAllowed = allowedDerivativeCodes.includes(CAME_PILOT_DERIVATIVE_CODE);
    const categoryAllowed = allowedCategoryIds.includes(CAME_PILOT_CATEGORY_ID);
    const brandAllowed = allowedBrandIds.includes(CAME_PILOT_BRAND_ID);
    const blockers = buildProductAllowlistBlockers({
      realEnabled: this.config.cameProductRealEnabled,
      blingProductAllowed,
      derivativeCodeAllowed,
      categoryAllowed,
      brandAllowed,
    });

    return {
      cameProductRealEnabled: this.config.cameProductRealEnabled,
      allowedBlingProductIds,
      allowedDerivativeCodes,
      allowedCategoryIds,
      allowedBrandIds,
      targetPilot: {
        blingProductId: CAME_PILOT_BLING_PRODUCT_ID,
        derivativeCode: CAME_PILOT_DERIVATIVE_CODE,
        categoryId: CAME_PILOT_CATEGORY_ID,
        brandId: CAME_PILOT_BRAND_ID,
      },
      pilotAllowlistStatus: {
        blingProductAllowed,
        derivativeCodeAllowed,
        categoryAllowed,
        brandAllowed,
        readyForRealProductWrite: false,
        executionAllowed: false,
      },
      blockers,
      warnings: [],
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  getRequirementsStatus() {
    const configured = getCameCatalogRequirementConfig(this.config);
    const blockers = buildCameCatalogRequirementBlockers({
      ...configured,
      originFiscalConfirmed: false,
    });

    return {
      targetPilot: {
        blingProductId: CAME_PILOT_BLING_PRODUCT_ID,
        parentProductCode: CAME_PILOT_PARENT_PRODUCT_CODE,
        derivativeProductCode: CAME_PILOT_DERIVATIVE_PRODUCT_CODE,
        categoryId: Number(CAME_PILOT_CATEGORY_ID),
        brandId: Number(CAME_PILOT_BRAND_ID),
        sizeValue: '04',
        colorValue: 'Cinza',
        originFiscalCandidate: 0,
        originFiscalMeaning: 'Nacional, exceto as indicadas nos códigos 3 a 5',
      },
      configured,
      requirements: [
        requirement('CAME_MAGAZORD_STORE_ID', Boolean(configured.storeId)),
        requirement('CAME_MAGAZORD_SIZE_DERIVATION_ID', Boolean(configured.sizeDerivationId)),
        requirement('CAME_MAGAZORD_COLOR_DERIVATION_ID', Boolean(configured.colorDerivationId)),
        requirement(
          'CAME_MAGAZORD_SIZE_DERIVATION_ITEM_ID',
          Boolean(configured.sizeDerivationItemId),
        ),
        requirement(
          'CAME_MAGAZORD_COLOR_DERIVATION_ITEM_ID',
          Boolean(configured.colorDerivationItemId),
        ),
        requirement('MAGAZORD_PRODUCT_ORIGEM_FISCAL_CONFIRMED', false),
      ],
      readyForParentProductDryRun: Boolean(
        configured.storeId && configured.sizeDerivationId && configured.colorDerivationId,
      ),
      readyForProductDerivativeDryRun: Boolean(
        configured.storeId &&
        configured.sizeDerivationId &&
        configured.colorDerivationId &&
        configured.sizeDerivationItemId &&
        configured.colorDerivationItemId,
      ),
      readyForAnyRealWrite: false,
      blockers,
      warnings: ['CAME_CATALOG_REQUIREMENTS_READ_ONLY_STATUS'],
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  async listCandidates(limitInput?: number) {
    const account = await this.requireCameAccount();
    const limit = Math.min(Math.max(limitInput ?? 5, 1), MAX_CANDIDATE_LIMIT);
    const products = await this.blingProducts.listProducts(account.id, { limit, page: 1 });

    return {
      sourceBlingAccountId: account.id,
      sourceBlingAccountSlug: account.slug,
      limit,
      count: products.length,
      candidates: products.slice(0, limit).map((product) => this.toCandidate(product)),
      writesPerformed: false,
    };
  }

  async prepareMagazordPayload(blingProductId: string) {
    const account = await this.requireCameAccount();
    const rawProduct = await this.blingProducts.getProductById(account.id, blingProductId);
    const pavaniReferenceEvidence = await this.safePavaniReferenceSummary(account.id);
    const pavaniProductReferenceEvidence = await this.safePavaniProductReferenceEvidence(
      account.id,
    );
    const productDepositMappingHypothesis = readRecordField(
      pavaniProductReferenceEvidence,
      'depositMappingHypothesis',
    );
    const {
      product,
      warnings: mapperWarnings,
      blockers: mapperBlockers,
      canonicalMappingDiagnostics,
    } = this.mapBlingProductForDryRun(account.id, rawProduct);
    const stockMovementPreview = this.stockMovementPrep.prepare({
      magazordDerivativeCode: product.sku,
      quantity: product.stock ?? 1,
      targetDepositId: Number(CAME_TARGET_DEPOSIT_ID),
      tipo: 1,
      tipoOperacao: null,
      origemMovimento: null,
      observacao: 'Dry-run CAME KIDS deposito 251 - sem escrita real',
    });
    const depositBlockers = readArrayField(
      productDepositMappingHypothesis,
      'recommendedBlockers',
    ) ?? ['MAGAZORD_DEPOSIT_MAPPING_NOT_CONFIRMED', 'MAGAZORD_PRODUCT_DEPOSIT_FIELD_UNKNOWN'];
    const categoryReference = extractCategoryReference(rawProduct, product);
    const brandReference = extractBrandReference(rawProduct, product);
    const [categoryResult, initialBrandResult] = await Promise.all([
      this.catalogResolver.resolveCategoryForProduct(account.id, categoryReference),
      this.catalogResolver.resolveBrandForProduct(account.id, brandReference),
    ]);
    const fallbackBrandMapping = initialBrandResult.resolved
      ? undefined
      : await this.findCameEmptyBrandMapping(account.id, brandReference);
    const brandResult = fallbackBrandMapping
      ? { resolved: true, mapping: fallbackBrandMapping, warnings: [] as string[] }
      : initialBrandResult;
    const mapped = this.magazordMapper.map(
      product,
      this.syntheticProductMapping(account.id, product, rawProduct),
      categoryResult.mapping,
      brandResult.mapping,
      { allowMissingBrand: true },
    );
    const packageMissingRequirements = Array.from(
      new Set([
        ...mapped.missingRequirements,
        ...(!brandResult.resolved ? ['BRAND_MAPPING_MISSING'] : []),
      ]),
    );
    const categoryMappingDiagnostics = buildCategoryMappingDiagnostics(
      categoryReference,
      categoryResult,
    );
    const brandMappingDiagnostics = buildBrandMappingDiagnostics(brandReference, brandResult);
    const productPayloadValidation = buildProductPayloadValidation({
      product,
      mappedPayload: mapped.payload,
      missingRequirements: packageMissingRequirements,
      mapperBlockers,
      mapperWarnings,
      canonicalMappingDiagnostics,
    });
    const providerContractChecks = this.providerContractChecks(
      product,
      packageMissingRequirements,
      productPayloadValidation,
      canonicalMappingDiagnostics,
    );
    const blockers = [...packageMissingRequirements, ...depositBlockers, ...mapperBlockers];
    const warnings = sanitizeWarningCodes([
      ...mapperWarnings,
      ...mapped.warnings,
      ...categoryResult.warnings,
      ...brandResult.warnings,
      'MAGAZORD_WRITE_BLOCKED_BY_STAGE_54',
    ]);

    return {
      sourceBlingAccountId: account.id,
      sourceBlingAccountSlug: account.slug,
      targetMagazordAccountId: account.id,
      blingProductId: product.externalId,
      sku: product.sku,
      name: product.name,
      targetDepositId: CAME_TARGET_DEPOSIT_ID,
      variations: product.variations.map((variation) => ({
        blingVariationId: variation.externalId,
        sku: variation.sku,
        name: variation.name,
        price: variation.price,
        stock: variation.stock,
      })),
      prices: {
        productPrice: product.price,
        promotionalPrice: product.promotionalPrice,
        currency: 'BRL',
      },
      stock: {
        quantity: product.stock ?? extractRawStockQuantity(rawProduct),
        targetDepositId: CAME_TARGET_DEPOSIT_ID,
        depositMappingConfirmed: false,
      },
      images: product.images.map((url, index) => ({ url, position: index })),
      categoryMappingStatus: categoryResult.resolved ? 'RESOLVED' : 'MISSING',
      brandMappingStatus: brandResult.resolved ? 'RESOLVED' : 'MISSING_OR_OPTIONAL',
      magazordPayloadPreview: mapped.payload,
      variationPayloadPreview: product.variations.map((variation) => ({
        sku: variation.sku,
        targetDepositId: CAME_TARGET_DEPOSIT_ID,
        blocked: true,
        blocker: 'MAGAZORD_DEPOSIT_MAPPING_NOT_CONFIRMED',
      })),
      pricePayloadPreview: {
        sku: product.sku,
        preco: product.price,
        targetDepositId: CAME_TARGET_DEPOSIT_ID,
        blocked: true,
      },
      stockPayloadPreview: {
        sku: product.sku,
        estoque: product.stock,
        targetDepositId: CAME_TARGET_DEPOSIT_ID,
        blocked: true,
      },
      stockMovementPreview: {
        targetDepositId: CAME_TARGET_DEPOSIT_ID,
        requiresDerivativeCode: true,
        derivativeCodeSource: product.sku ? 'fromBlingSku' : 'pendingAfterProductCreation',
        stockMovementPayloadPreview: stockMovementPreview.payloadPreview,
        requestPreview: stockMovementPreview.requestPreview,
        blockers: Array.from(
          new Set([
            ...stockMovementPreview.readiness.blockers,
            'MAGAZORD_DEPOSIT_MAPPING_NOT_CONFIRMED',
          ]),
        ),
        warnings: stockMovementPreview.readiness.warnings,
        readyForRealMagazordStockWrite: false,
        writesPerformed: false,
        providerWritesPerformed: false,
      },
      providerContractChecks,
      productPayloadValidation,
      canonicalMappingDiagnostics,
      categoryMappingDiagnostics,
      brandMappingDiagnostics,
      discoveredDepositFieldCandidates:
        readArrayField(pavaniReferenceEvidence, 'discoveredDepositFieldCandidates') ?? [],
      pavaniReferenceEvidence,
      pavaniProductReferenceEvidence,
      depositDiscoveryDiagnostics: {
        pathsAttempted: readRecordField(pavaniProductReferenceEvidence, 'pathsAttempted'),
        pathBlockers: readArrayField(pavaniProductReferenceEvidence, 'pathBlockers') ?? [],
        confidence: readStringField(pavaniProductReferenceEvidence, 'confidence') ?? 'UNKNOWN',
      },
      depositPathProbeSummary: {
        status:
          readStringField(
            readRecordField(pavaniProductReferenceEvidence, 'conclusion'),
            'status',
          ) ?? 'NO_READ_PATH_FOUND',
        recommended:
          readBooleanField(pavaniProductReferenceEvidence, 'pathProbeRecommended') ?? false,
        nextDiagnosticEndpoint: readStringField(
          pavaniProductReferenceEvidence,
          'nextDiagnosticEndpoint',
        ),
        recommendedProbeCommand: readStringField(
          pavaniProductReferenceEvidence,
          'recommendedProbeCommand',
        ),
      },
      productReadDiagnostics: readRecordField(pavaniProductReferenceEvidence, 'productRead'),
      variationReadDiagnostics: readRecordField(pavaniProductReferenceEvidence, 'variationRead'),
      stockReadDiagnostics:
        readRecordField(pavaniProductReferenceEvidence, 'stockByProductRead') ??
        readRecordField(pavaniProductReferenceEvidence, 'stockRead'),
      stockByVariationReadDiagnostics: readRecordField(
        pavaniProductReferenceEvidence,
        'stockByVariationRead',
      ),
      productDepositMappingHypothesis,
      depositWritePathCandidate: 'STOCK_MOVEMENT',
      likelyWritePath: 'STOCK_MOVEMENT',
      confidence: 'DOCS_SUPPORT_STOCK_DEPOSIT_FIELD',
      nextRecommendedAction:
        readStringField(productDepositMappingHypothesis, 'recommendedNextAction') ??
        'Confirmar no painel/API Magazord onde produto, variacao ou estoque recebem o deposito/lojista antes de liberar escrita real.',
      readyForDryRun: blockers.length === 0,
      readyForRealMagazordWrite: false,
      blockers: Array.from(new Set(blockers)),
      warnings,
      writesPerformed: false,
    };
  }

  async getCameCandidateReadiness(blingProductId: string) {
    const account = await this.requireCameAccount();
    const rawProduct = await this.blingProducts.getProductById(account.id, blingProductId);
    const candidate = this.toCandidate(rawProduct);
    const sourceSku = nonEmpty(candidate.sku) ?? '';
    const normalizedSlug = normalizeMagazordCode(sourceSku || (candidate.nome ?? ''));
    const codePlan = buildCameCatalogCodePlan({ originalSku: sourceSku || normalizedSlug });
    const rawImages = extractRawImages(rawProduct);
    const imagePlan = this.buildCameImagePlan(rawProduct, rawImages, this.config.cameImageMaxImages, {
      parentProductCode: codePlan.parentProductCodeCandidate,
      derivativeProductCode: codePlan.derivativeProductCodeCandidate,
    });
    const confirmedLocalMapping = await this.findConfirmedCameCandidateMapping(
      account.id,
      blingProductId,
    );
    if (confirmedLocalMapping) {
      return this.buildCameCandidateReadinessFromConfirmedMapping({
        account,
        blingProductId,
        rawProduct,
        candidate,
        rawImages,
        imagePlan,
        mappingRecord: confirmedLocalMapping,
      });
    }
    const rawCategory = readUnknownField(rawProduct, 'categoria');
    const rawBrand = readUnknownField(rawProduct, 'marca');
    const categoryId = readNumberField(rawCategory, 'id') ?? readStringField(rawCategory, 'id');
    const categoryName =
      readStringField(rawCategory, 'descricao') ?? readStringField(rawCategory, 'nome');
    const brandId = readNumberField(rawBrand, 'id') ?? readStringField(rawBrand, 'id');
    const brandName = readStringField(rawBrand, 'nome') ?? readStringField(rawBrand, 'descricao');
    const variationCount = countArrayLike(readUnknownField(rawProduct, 'variacoes'));
    const missingRequiredFields = Array.from(
      new Set([
        ...(!sourceSku ? ['CAME_CANDIDATE_SKU_MISSING'] : []),
        ...(!candidate.nome ? ['CAME_CANDIDATE_NAME_MISSING'] : []),
        'CAME_CANDIDATE_PARENT_CODE_REQUIRES_OPERATOR_CONFIRMATION',
        'CAME_CANDIDATE_DERIVATIVE_CODE_REQUIRES_OPERATOR_CONFIRMATION',
        'CAME_CANDIDATE_CATEGORY_MAPPING_REQUIRES_OPERATOR_CONFIRMATION',
        'CAME_CANDIDATE_BRAND_MAPPING_REQUIRES_OPERATOR_CONFIRMATION',
        'CAME_CANDIDATE_STORE_REQUIRES_OPERATOR_CONFIRMATION',
        'CAME_CANDIDATE_DERIVATION_IDS_REQUIRE_OPERATOR_CONFIRMATION',
        'CAME_CANDIDATE_DERIVATION_ITEM_IDS_REQUIRE_OPERATOR_CONFIRMATION',
        'CAME_CANDIDATE_PRICE_TABLE_REQUIRES_OPERATOR_CONFIRMATION',
        'CAME_CANDIDATE_STOCK_DEPOSIT_AND_ORIGIN_REQUIRE_OPERATOR_CONFIRMATION',
        ...(rawImages.length === 0 ? ['CAME_CANDIDATE_IMAGE_SOURCE_NOT_FOUND'] : []),
      ]),
    );
    const hardcodedPilotFields = buildCamePilotHardcodedFieldReport();
    const blockers = Array.from(
      new Set(['CAME_CANDIDATE_MAPPING_NOT_GENERALIZED', ...missingRequiredFields]),
    );
    const warnings = Array.from(
      new Set([
        'CAME_CANDIDATE_READINESS_READ_ONLY',
        ...(blingProductId === CAME_PILOT_BLING_PRODUCT_ID
          ? ['CAME_CANDIDATE_ID_MATCHES_COMPLETED_PILOT_PRODUCT']
          : []),
        ...codePlan.warnings,
        ...(variationCount > 0 ? ['CAME_CANDIDATE_HAS_VARIATIONS_REQUIRES_MAPPING_REVIEW'] : []),
        ...imagePlan.warnings,
      ]),
    );

    return {
      readinessType: 'CAME_CANDIDATE_READINESS',
      blingProductId,
      sourceBlingAccountId: account.id,
      sourceBlingAccountSlug: account.slug,
      candidateStatus: blockers.length === 0 ? 'READY_FOR_PARENT_PREFLIGHT' : 'BLOCKED_BY_MAPPING',
      blingProduct: {
        id: rawProduct.id,
        nome: candidate.nome,
        sku: candidate.sku,
        price: candidate.price,
        stock: candidate.stock,
        situation: candidate.situation,
        active: candidate.active,
        variationCount,
        rawKeys: rawKeys(rawProduct),
        category: {
          id: categoryId ?? null,
          name: categoryName ?? null,
          rawKeys: rawKeys(rawCategory),
        },
        brand: {
          id: brandId ?? null,
          name: brandName ?? null,
          rawKeys: rawKeys(rawBrand),
        },
        images: {
          rawCount: rawImages.length,
          candidates: rawImages.map((rawImage, index) =>
            summarizeRawBlingImageCandidate(rawImage, index),
          ),
          selectedCount: imagePlan.selectedImages.length,
          ignoredCount: imagePlan.ignoredImages.length,
        },
      },
      camePlanPreview: {
        sourceSku,
        normalizedSlug,
        proposedParentProductCode: codePlan.parentProductCodeCandidate,
        proposedDerivativeProductCode: codePlan.derivativeProductCodeCandidate,
        proposedName: candidate.nome ?? null,
        brandId: null,
        categoryId: null,
        storeId: null,
        derivationIds: [],
        derivationItemIds: [],
        sizeValue: null,
        colorValue: null,
        priceCandidate: candidate.price ?? null,
        stockCandidate: candidate.stock ?? null,
        imageCandidates: {
          rawCount: rawImages.length,
          selectedPreview: imagePlan.selectedImages,
          ignoredPreview: imagePlan.ignoredImages,
        },
        codeDiagnostics: codePlan,
        missingRequiredFields,
        confidence: 'LOW_REQUIRES_OPERATOR_MAPPING',
        warnings,
      },
      steps: {
        parentProduct: {
          status: 'BLOCKED_BY_MAPPING',
          requestPreview: {
            method: 'POST',
            providerPath: CAME_PARENT_PRODUCT_CREATE_PROVIDER_PATH,
            retryEnabled: false,
          },
          payloadPreview: null,
          executionBlocked: true,
          blockers: [
            'CAME_PARENT_PRODUCT_REAL_DISABLED',
            'CAME_CANDIDATE_PARENT_MAPPING_NOT_CONFIRMED',
          ],
          writesPerformed: false,
          providerWritesPerformed: false,
        },
        productDerivative: {
          status: 'BLOCKED_BY_MAPPING',
          requestPreview: {
            method: 'POST',
            providerPath: `/api/v2/site/produto/${codePlan.parentProductCodeCandidate}/derivacao`,
            retryEnabled: false,
          },
          payloadPreview: null,
          executionBlocked: true,
          blockers: [
            'CAME_PRODUCT_DERIVATIVE_REAL_DISABLED',
            'CAME_CANDIDATE_DERIVATIVE_MAPPING_NOT_CONFIRMED',
          ],
          writesPerformed: false,
          providerWritesPerformed: false,
        },
        price: {
          status: 'BLOCKED_BY_MAPPING',
          requestPreview: {
            method: 'POST',
            providerPath: CAME_PRICE_CREATE_PROVIDER_PATH,
            retryEnabled: false,
          },
          payloadPreview: candidate.price
            ? [
                {
                  produto: codePlan.derivativeProductCodeCandidate,
                  tabelaPreco: null,
                  precoVenda: candidate.price,
                },
              ]
            : null,
          executionBlocked: true,
          blockers: ['CAME_PRICE_REAL_DISABLED', 'CAME_PRICE_TABLE_NOT_CONFIRMED'],
          writesPerformed: false,
          providerWritesPerformed: false,
        },
        stock: {
          status: 'BLOCKED_BY_MAPPING',
          requestPreview: {
            method: 'POST',
            providerPath: CAME_STOCK_MOVEMENT_CREATE_PROVIDER_PATH,
            retryEnabled: false,
          },
          payloadPreview: {
            produto: codePlan.derivativeProductCodeCandidate,
            deposito: Number(CAME_TARGET_DEPOSIT_ID),
            quantidade: candidate.stock && candidate.stock > 0 ? 1 : null,
            tipo: 1,
            tipoOperacao: 1,
            origemMovimento: null,
          },
          executionBlocked: true,
          blockers: [
            'CAME_STOCK_MOVEMENT_REAL_DISABLED',
            'CAME_STOCK_MOVEMENT_ORIGIN_NOT_CONFIRMED',
          ],
          writesPerformed: false,
          providerWritesPerformed: false,
        },
        image: {
          status: imagePlan.selectedImages.length > 0 ? 'BLOCKED_BY_MAPPING' : 'BLOCKED_NO_IMAGE',
          requestPreview: {
            upload: {
              method: 'POST',
              providerPath: CAME_IMAGE_MEDIA_UPLOAD_PROVIDER_PATH,
              retryEnabled: false,
            },
            relation: {
              method: 'POST',
              providerPath: CAME_IMAGE_DERIVATIVE_MEDIA_PROVIDER_PATH.replace(
                '{codigoProduto}',
                codePlan.parentProductCodeCandidate,
              ).replace('{codigo}', codePlan.derivativeProductCodeCandidate),
              retryEnabled: false,
            },
          },
          payloadPreview: null,
          executionBlocked: true,
          blockers: [
            'CAME_IMAGE_REAL_DISABLED',
            ...(imagePlan.selectedImages.length > 0 ? [] : ['CAME_IMAGE_NO_SOURCE_IMAGES_FOUND']),
            'CAME_IMAGE_TARGET_SCOPE_CONFIRMATION_REQUIRED',
          ],
          writesPerformed: false,
          providerWritesPerformed: false,
        },
      },
      idempotencyPreview: {
        parentProduct: `CAME_PARENT_PRODUCT_CREATE:${account.id}:${blingProductId}:${codePlan.parentProductCodeCandidate}:<brandId>:<categoryId>:<storeId>`,
        productDerivative: `CAME_PRODUCT_DERIVATIVE_CREATE:${account.id}:${blingProductId}:${codePlan.parentProductCodeCandidate}:${codePlan.derivativeProductCodeCandidate}:<storeId>`,
        price: `CAME_PRICE_UPDATE:${account.id}:${blingProductId}:${codePlan.derivativeProductCodeCandidate}:<tabelaPreco>:<precoVenda>`,
        stock: `CAME_STOCK_MOVEMENT:${account.id}:${blingProductId}:${codePlan.derivativeProductCodeCandidate}:<deposito>:<quantidade>:<tipoOperacao>:<origemMovimento>`,
        image: `CAME_IMAGE_UPLOAD_DERIVATIVE:${account.id}:${blingProductId}:${codePlan.parentProductCodeCandidate}:${codePlan.derivativeProductCodeCandidate}:<imageHashOrCanonicalKey>`,
        reusesPilotKeys: false,
      },
      generalizationAudit: hardcodedPilotFields,
      flags: this.getCameCatalogRealFlagsSnapshot(),
      blockers,
      warnings,
      nextRecommendedAction:
        'Confirmar mapeamentos do novo produto antes de qualquer janela real: codigos, marca, categoria, loja, derivacoes, tabela de preco, deposito/origem e imagem.',
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  async validateCameCandidateMapping(blingProductId: string, input: CameCandidateMappingInput) {
    return this.buildCameCandidateMappingValidation(
      blingProductId,
      input,
      CAME_CANDIDATE_MAPPING_VALIDATE_CONFIRMATION,
      false,
    );
  }

  async confirmCameCandidateMappingLocal(blingProductId: string, input: CameCandidateMappingInput) {
    const validation = await this.buildCameCandidateMappingValidation(
      blingProductId,
      input,
      CAME_CANDIDATE_MAPPING_CONFIRM_LOCAL_PHRASE,
      true,
    );
    if (validation.blockers.length > 0 || !validation.mappingKey) {
      return {
        ...validation,
        confirmationType: 'CAME_CANDIDATE_MAPPING_CONFIRM_LOCAL',
        localWriteAttempted: false,
        writesPerformed: false,
        providerWritesPerformed: false,
      };
    }

    const existing = await this.findConfirmedCameCandidateMapping(
      validation.sourceBlingAccountId,
      blingProductId,
    );
    if (existing && input.allowReplaceExistingMapping !== true) {
      return {
        ...validation,
        confirmationType: 'CAME_CANDIDATE_MAPPING_CONFIRM_LOCAL',
        mappingStatus: 'CONFIRMED_LOCAL',
        mappingId: existing.id,
        localWriteAttempted: false,
        blockers: ['CAME_CANDIDATE_MAPPING_ALREADY_CONFIRMED_LOCAL'],
        warnings: Array.from(new Set([...validation.warnings, 'CAME_CANDIDATE_MAPPING_REUSED'])),
        writesPerformed: false,
        providerWritesPerformed: false,
      };
    }

    const now = new Date();
    const saved = await this.database.idempotencyKey.upsert({
      where: {
        accountId_scope_key: {
          accountId: validation.sourceBlingAccountId,
          scope: CAME_CANDIDATE_MAPPING_SCOPE,
          key: validation.mappingKey,
        },
      },
      update: {
        status: 'COMPLETED',
        completedAt: now,
        metadata: toOptionalPrismaJson({
          mappingStatus: 'CONFIRMED_LOCAL',
          confirmedAt: now.toISOString(),
          confirmedBy: 'OPERATOR_CONFIRMED_ADMIN_ENDPOINT',
          blingProductId,
          mapping: validation.confirmedMapping,
          camePlanPreview: validation.camePlanPreview,
          idempotencyPreview: validation.idempotencyPreview,
        }),
      },
      create: {
        accountId: validation.sourceBlingAccountId,
        scope: CAME_CANDIDATE_MAPPING_SCOPE,
        key: validation.mappingKey,
        entity: CAME_CANDIDATE_MAPPING_SCOPE,
        entityId: blingProductId,
        status: 'COMPLETED',
        completedAt: now,
        metadata: toOptionalPrismaJson({
          mappingStatus: 'CONFIRMED_LOCAL',
          confirmedAt: now.toISOString(),
          confirmedBy: 'OPERATOR_CONFIRMED_ADMIN_ENDPOINT',
          blingProductId,
          mapping: validation.confirmedMapping,
          camePlanPreview: validation.camePlanPreview,
          idempotencyPreview: validation.idempotencyPreview,
        }),
      },
    });

    return {
      ...validation,
      confirmationType: 'CAME_CANDIDATE_MAPPING_CONFIRM_LOCAL',
      mappingId: saved.id,
      mappingStatus: 'CONFIRMED_LOCAL',
      localWriteAttempted: true,
      writesPerformed: true,
      providerWritesPerformed: false,
    };
  }

  async prepareFullPilotPackage(blingProductId: string, input: CameFullPilotPackageInput = {}) {
    const prepared = await this.prepareMagazordPayload(blingProductId);
    const targetDepositId = input.targetDepositId ?? Number(CAME_TARGET_DEPOSIT_ID);
    const includeStockMovement = input.includeStockMovement ?? true;
    const includePrice = input.includePrice ?? true;
    const includeImages = input.includeImages ?? false;
    const existingProductMapping = await this.database.productMapping.findUnique({
      where: { accountId_sku: { accountId: prepared.sourceBlingAccountId, sku: prepared.sku } },
    });
    const primaryVariationSku = firstVariationSku(prepared.variations) ?? prepared.sku;
    const existingVariationMapping =
      primaryVariationSku.length > 0
        ? await this.database.productVariationMapping.findUnique({
            where: {
              accountId_variationSku: {
                accountId: prepared.sourceBlingAccountId,
                variationSku: primaryVariationSku,
              },
            },
          })
        : null;
    const derivativeDecision = buildDerivativeCodeDecision({
      productSku: prepared.sku,
      variationSku: primaryVariationSku,
      variationMapping: existingVariationMapping,
    });
    const skuSanitization = buildDerivativeCodeSanitization({
      originalSku: prepared.sku,
      productName: prepared.name,
      variationSku: primaryVariationSku,
      existingMappingCode: existingVariationMapping?.magazordVariationId,
      overrideCode: input.magazordDerivativeCodeOverride,
    });
    const stockPolicy = buildStockPolicy({
      blingStockRaw: prepared.stock.quantity,
      quantityForStockDryRun: input.quantityForStockDryRun,
    });
    const stockMovementPreview = includeStockMovement
      ? this.stockMovementPrep.prepare({
          magazordDerivativeCode: skuSanitization.derivativeCodeCandidate,
          quantity: stockPolicy.quantityForStockDryRun,
          targetDepositId,
          tipo: input.tipo ?? 1,
          tipoOperacao: input.tipoOperacao ?? null,
          origemMovimento: input.origemMovimento ?? null,
          dataHoraMovimento: input.dataHoraMovimento ?? null,
          observacao: 'Dry-run pacote piloto CAME KIDS deposito 251 - sem escrita real',
        })
      : null;
    const packageBlockers = [
      ...prepared.blockers,
      'CAME_PRODUCT_REAL_WRITE_DISABLED',
      ...(!includePrice ? [] : []),
      ...(!derivativeDecision.confirmed ? ['MAGAZORD_DERIVATIVE_CODE_NOT_CONFIRMED'] : []),
      ...skuSanitization.blockers,
      ...stockPolicy.blockers,
      ...(stockMovementPreview?.readiness.blockers ?? []),
    ];
    const packageWarnings = [
      ...prepared.warnings,
      ...derivativeDecision.warnings,
      ...skuSanitization.warnings,
      ...stockPolicy.warnings,
      ...(stockMovementPreview?.readiness.warnings ?? []),
      ...(!includeImages ? ['CAME_PRODUCT_IMAGES_EXCLUDED_FROM_DRY_RUN_PACKAGE'] : []),
    ];
    const readinessBlockers = Array.from(new Set(packageBlockers));
    const readinessWarnings = Array.from(new Set(packageWarnings));

    return {
      sourceBlingAccountSlug: prepared.sourceBlingAccountSlug,
      sourceBlingAccountId: prepared.sourceBlingAccountId,
      targetMagazordAccountId: prepared.targetMagazordAccountId,
      targetDepositId,
      selectedBlingProduct: {
        id: prepared.blingProductId,
        sku: prepared.sku,
        codigo: prepared.sku,
        nome: prepared.name,
        variations: prepared.variations,
        price: prepared.prices.productPrice,
        stock: prepared.stock.quantity,
      },
      productPayloadPreview: prepared.magazordPayloadPreview,
      variationPayloadPreview: prepared.variationPayloadPreview,
      pricePayloadPreview: includePrice ? prepared.pricePayloadPreview : null,
      stockMovementPreview:
        stockMovementPreview === null
          ? null
          : {
              providerPath: stockMovementPreview.requestPreview.providerPath,
              payloadPreview: stockMovementPreview.payloadPreview,
              requestPreview: stockMovementPreview.requestPreview,
              readiness: stockMovementPreview.readiness,
            },
      mappingPreview: {
        derivativeCodeCandidate: skuSanitization.derivativeCodeCandidate,
        derivativeCodeSource: skuSanitization.derivativeCodeSource,
        wouldCreateProductMapping: existingProductMapping === null,
        wouldCreateVariationMapping: existingVariationMapping === null,
        existingMappings: {
          productMapping: existingProductMapping
            ? {
                id: existingProductMapping.id,
                sku: existingProductMapping.sku,
                magazordProductId: existingProductMapping.magazordProductId,
                syncStatus: existingProductMapping.syncStatus,
              }
            : null,
          variationMapping: existingVariationMapping
            ? {
                id: existingVariationMapping.id,
                variationSku: existingVariationMapping.variationSku,
                magazordVariationId: existingVariationMapping.magazordVariationId,
                syncStatus: existingVariationMapping.syncStatus,
              }
            : null,
        },
      },
      skuSanitization,
      stockPolicy,
      pilotProductReadiness: this.buildPilotProductReadiness({
        prepared,
        skuSanitization,
        stockPolicy,
        categoryReady: prepared.categoryMappingStatus === 'RESOLVED',
        brandReady: prepared.brandMappingStatus === 'RESOLVED',
        stockMovementReady: stockMovementPreview?.readiness.readyForDryRun ?? false,
      }),
      depositDiscoveryDiagnostics: prepared.depositDiscoveryDiagnostics,
      depositPathProbeSummary: prepared.depositPathProbeSummary,
      productReadDiagnostics: prepared.productReadDiagnostics,
      stockReadDiagnostics: prepared.stockReadDiagnostics,
      productPayloadValidation: prepared.productPayloadValidation,
      canonicalMappingDiagnostics: prepared.canonicalMappingDiagnostics,
      categoryMappingDiagnostics: prepared.categoryMappingDiagnostics,
      brandMappingDiagnostics: prepared.brandMappingDiagnostics,
      operatorActionChecklist: buildOperatorActionChecklist({
        derivativeCode: skuSanitization.derivativeCodeCandidate,
        quantity: stockPolicy.quantityForStockDryRun,
        targetDepositId,
        categoryReady: prepared.categoryMappingStatus === 'RESOLVED',
        brandReady: prepared.brandMappingStatus === 'RESOLVED',
        originConfirmed: input.origemMovimento !== null && input.origemMovimento !== undefined,
      }),
      readiness: {
        readyForDryRun: true,
        readyForRealMagazordProductWrite: false,
        readyForRealMagazordStockWrite: false,
        executionAllowed: false,
        blockers: readinessBlockers,
        warnings: readinessWarnings,
      },
      nextRecommendedAction:
        'Preparar/confirmar mapping de categoria e marca, confirmar codigo final da derivacao, quantidade inicial, origemMovimento e deposito 251 antes de qualquer escrita real.',
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  async finalPreflight(blingProductId: string, input: CameFinalPreflightInput = {}) {
    const packageInput: CameFullPilotPackageInput = {
      ...input,
      quantityForStockDryRun:
        input.confirmedInitialStockQuantity !== undefined && input.confirmedInitialStockQuantity > 0
          ? input.confirmedInitialStockQuantity
          : (input.quantityForStockDryRun ?? 1),
      magazordDerivativeCodeOverride: input.magazordDerivativeCodeOverride,
    };
    const preparedPackage = await this.prepareFullPilotPackage(blingProductId, packageInput);
    const derivativeConfirmation = buildDerivativeConfirmation(
      input,
      preparedPackage.skuSanitization.derivativeCodeCandidate,
    );
    const quantityConfirmation = buildInitialStockQuantityConfirmation(input);
    const originMovementDiagnostics = buildOriginMovementDiagnostics(
      input.origemMovimento,
      this.config.cameStockMovementAllowedOriginMovements,
      input.confirmStockMovementOrigin,
    );
    const depositConfirmation = buildDepositHypothesisConfirmation(
      input.confirmDepositStockMovementHypothesis,
      preparedPackage.targetDepositId,
    );
    const packageReadinessBlockers = preparedPackage.readiness.blockers.filter(
      (blocker): blocker is string => typeof blocker === 'string',
    );
    const packageReadinessWarnings = preparedPackage.readiness.warnings.filter(
      (warning): warning is string => typeof warning === 'string',
    );
    const finalBlockers = applyFinalPreflightConfirmations(packageReadinessBlockers, {
      derivativeConfirmation,
      quantityConfirmation,
      originMovementDiagnostics,
      depositConfirmation,
    });
    const finalWarnings = Array.from(
      new Set([
        ...packageReadinessWarnings,
        ...derivativeConfirmation.warnings,
        ...quantityConfirmation.warnings,
        ...originMovementDiagnostics.warnings,
        ...depositConfirmation.warnings,
      ]),
    );
    const confirmations = [
      derivativeConfirmation.confirmation,
      quantityConfirmation.confirmation,
      originMovementDiagnostics.confirmation,
      depositConfirmation.confirmation,
    ];
    const stage = determineFinalPreflightStage({
      productPayloadValid: preparedPackage.productPayloadValidation.valid,
      categoryReady: preparedPackage.categoryMappingDiagnostics.existingCategoryMappingFound,
      brandReady: preparedPackage.brandMappingDiagnostics.existingBrandMappingFound,
      derivativeConfirmed: derivativeConfirmation.confirmed,
      quantityConfirmed: quantityConfirmation.confirmed,
      originAllowed: originMovementDiagnostics.confirmation.confirmed,
      depositHypothesisConfirmed: depositConfirmation.confirmed,
      blockers: finalBlockers,
    });
    const readyForFutureControlledExecution = stage === 'READY_FOR_FUTURE_REAL_CONTROLLED_PROMPT';

    return {
      selectedBlingProduct: preparedPackage.selectedBlingProduct,
      productPayloadPreview: preparedPackage.productPayloadPreview,
      variationPayloadPreview: preparedPackage.variationPayloadPreview,
      pricePayloadPreview: preparedPackage.pricePayloadPreview,
      stockMovementPreview: preparedPackage.stockMovementPreview,
      mappingSummary: {
        categoryReady: preparedPackage.categoryMappingDiagnostics.existingCategoryMappingFound,
        brandReady: preparedPackage.brandMappingDiagnostics.existingBrandMappingFound,
        categoryMapping: preparedPackage.categoryMappingDiagnostics.mapping,
        brandMapping: preparedPackage.brandMappingDiagnostics.mapping,
        derivativeCodeCandidate: preparedPackage.skuSanitization.derivativeCodeCandidate,
        targetDepositId: preparedPackage.targetDepositId,
      },
      canonicalMappingDiagnostics: preparedPackage.canonicalMappingDiagnostics,
      categoryMappingDiagnostics: preparedPackage.categoryMappingDiagnostics,
      brandMappingDiagnostics: preparedPackage.brandMappingDiagnostics,
      productPayloadValidation: preparedPackage.productPayloadValidation,
      skuSanitization: preparedPackage.skuSanitization,
      stockPolicy: preparedPackage.stockPolicy,
      originMovementDiagnostics,
      finalPreflight: {
        stage,
        readyForRealProductWrite: false,
        readyForRealStockWrite: false,
        readyForFutureControlledExecution,
        executionAllowed: false,
        blockers: finalBlockers,
        warnings: finalWarnings,
        confirmations,
        operatorActionChecklist: buildFinalPreflightChecklist({
          baseChecklist: preparedPackage.operatorActionChecklist,
          derivativeConfirmation,
          quantityConfirmation,
          originMovementDiagnostics,
          depositConfirmation,
        }),
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  async stockMovementRealContractPreview(
    blingProductId: string,
    input: CameFinalPreflightInput = {},
  ) {
    const preflight = await this.finalPreflight(blingProductId, {
      ...input,
      includeStockMovement: true,
    });
    const derivativeCode =
      nonEmpty(preflight.skuSanitization.derivativeCodeCandidate) ??
      nonEmpty(input.confirmedDerivativeCode) ??
      '';
    const originValue = preflight.originMovementDiagnostics.value;
    const requiredFutureFlags = {
      cameStockMovementRealEnabled: {
        env: 'CAME_STOCK_MOVEMENT_REAL_ENABLED',
        requiredValue: 'true',
        currentlyEnabled: this.config.cameStockMovementRealEnabled,
      },
      allowedDerivativeCodes: {
        env: 'CAME_STOCK_MOVEMENT_ALLOWED_DERIVATIVE_CODES',
        mustInclude: derivativeCode,
        configuredValues: this.config.cameStockMovementAllowedDerivativeCodes,
      },
      allowedDepositIds: {
        env: 'CAME_STOCK_MOVEMENT_ALLOWED_DEPOSIT_IDS',
        mustInclude: String(preflight.mappingSummary.targetDepositId),
        configuredValues: this.config.cameStockMovementAllowedDepositIds,
      },
      allowedOriginMovements: {
        env: 'CAME_STOCK_MOVEMENT_ALLOWED_ORIGIN_MOVEMENTS',
        mustInclude: originValue === null ? null : String(originValue),
        configuredValues: this.config.cameStockMovementAllowedOriginMovements,
      },
    };
    const blockers = Array.from(
      new Set([
        ...preflight.finalPreflight.blockers,
        'CAME_STOCK_MOVEMENT_REAL_DISABLED',
        ...(!this.config.cameStockMovementAllowedDerivativeCodes.includes(derivativeCode)
          ? ['CAME_STOCK_MOVEMENT_DERIVATIVE_CODE_NOT_ALLOWED']
          : []),
        ...(!this.config.cameStockMovementAllowedDepositIds.includes(
          String(preflight.mappingSummary.targetDepositId),
        )
          ? ['CAME_STOCK_MOVEMENT_DEPOSIT_NOT_ALLOWED']
          : []),
        ...(originValue === null ||
        !this.config.cameStockMovementAllowedOriginMovements.includes(String(originValue))
          ? ['MAGAZORD_STOCK_MOVEMENT_ORIGIN_NOT_ALLOWED_BY_CONFIG']
          : []),
      ]),
    );

    return {
      providerPath: '/v1/estoque',
      method: 'POST',
      payloadPreview: preflight.stockMovementPreview?.payloadPreview ?? null,
      requestPreview: preflight.stockMovementPreview?.requestPreview ?? {
        method: 'POST',
        providerPath: '/v1/estoque',
        wouldSendBody: true,
      },
      finalPreflight: preflight.finalPreflight,
      originMovementDiagnostics: preflight.originMovementDiagnostics,
      antiAccidentalWrite: {
        providerWritesPerformed: false,
        writesPerformed: false,
        realEndpointAvailable: false,
        realExecutionImplemented: false,
      },
      requiredFutureFlags,
      requiredConfirmationPhrase: this.config.cameStockMovementConfirmationPhrase,
      blockers,
      warnings: preflight.finalPreflight.warnings,
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  async cameCatalogPlan(blingProductId: string, input: CameCatalogPlanInput = {}) {
    const account = await this.requireCameAccount();
    const rawProduct = await this.blingProducts.getProductById(account.id, blingProductId);
    const preparedPackage = await this.prepareFullPilotPackage(blingProductId, {
      includeImages: input.includeImages ?? false,
      includePrice: input.includePrice ?? true,
      includeStockMovement: false,
    });
    const sku = preparedPackage.selectedBlingProduct.sku;
    const codePlan = buildCameCatalogCodePlan({
      originalSku: sku,
      confirmedParentProductCode: input.confirmedParentProductCode,
      confirmedDerivativeProductCode: input.confirmedDerivativeProductCode,
      confirmCodes: input.confirmCodes,
    });
    const categoryId = String(input.confirmedCategoryId ?? CAME_PILOT_CATEGORY_ID);
    const brandId = String(input.confirmedBrandId ?? CAME_PILOT_BRAND_ID);
    const storeId = optionalString(input.confirmedStoreId ?? this.config.cameMagazordStoreId);
    const type = input.confirmedType ?? 1;
    const originFiscal = input.confirmedOriginFiscal ?? null;
    const originFiscalConfirmed = input.confirmOriginFiscal === true && originFiscal === 0;
    const sizeValue = nonEmpty(input.confirmedSizeValue ?? '') ?? '04';
    const colorValue = nonEmpty(input.confirmedColorValue ?? '') ?? 'Cinza';
    const sizeDerivationId = optionalString(
      input.confirmedSizeDerivationId ?? this.config.cameMagazordSizeDerivationId,
    );
    const colorDerivationId = optionalString(
      input.confirmedColorDerivationId ?? this.config.cameMagazordColorDerivationId,
    );
    const sizeDerivationItemId =
      optionalString(
        input.confirmedSizeDerivationItemId ?? this.config.cameMagazordSizeDerivationItemId,
      ) ?? null;
    const colorDerivationItemId =
      optionalString(
        input.confirmedColorDerivationItemId ?? this.config.cameMagazordColorDerivationItemId,
      ) ?? null;
    const parentDerivations = [sizeDerivationId, colorDerivationId].filter(Boolean);
    const parentProductPayloadPreview = {
      codigo: codePlan.parentProductCodeCandidate,
      nome: preparedPackage.selectedBlingProduct.nome,
      marca: Number(brandId),
      tipo: type,
      origemFiscal: originFiscal,
      ativo: true,
      categorias: [Number(categoryId)],
      derivacoes: parentDerivations.map(Number),
      produtoLoja: storeId ? [{ loja: Number(storeId) }] : [],
    };
    const productDerivativePayloadPreview = {
      endpoint: `/api/v2/site/produto/${codePlan.parentProductCodeCandidate}/derivacao`,
      codigo: codePlan.derivativeProductCodeCandidate,
      nome: `${preparedPackage.selectedBlingProduct.nome} - ${colorValue} - ${sizeValue}`,
      ativo: true,
      derivacoes: [
        {
          derivacao: sizeDerivationId ? Number(sizeDerivationId) : null,
          derivacaoItemId: sizeDerivationItemId ? Number(sizeDerivationItemId) : null,
          valor: sizeValue,
        },
        {
          derivacao: colorDerivationId ? Number(colorDerivationId) : null,
          derivacaoItemId: colorDerivationItemId ? Number(colorDerivationItemId) : null,
          valor: colorValue,
        },
      ],
      lojas: storeId ? [Number(storeId)] : [],
    };
    const blockers = Array.from(
      new Set([
        ...codePlan.blockers,
        ...(!storeId ? ['CAME_MAGAZORD_STORE_ID_NOT_CONFIRMED'] : []),
        ...(!originFiscalConfirmed ? ['MAGAZORD_PRODUCT_ORIGEM_FISCAL_NOT_CONFIRMED'] : []),
        ...(!sizeDerivationId ? ['MAGAZORD_SIZE_DERIVATION_ID_NOT_CONFIRMED'] : []),
        ...(!colorDerivationId ? ['MAGAZORD_COLOR_DERIVATION_ID_NOT_CONFIRMED'] : []),
        ...(!sizeDerivationItemId ? ['MAGAZORD_SIZE_DERIVATION_ITEM_NOT_CONFIRMED'] : []),
        ...(!colorDerivationItemId ? ['MAGAZORD_COLOR_DERIVATION_ITEM_NOT_CONFIRMED'] : []),
        'CAME_PARENT_PRODUCT_REAL_DISABLED',
        'CAME_PRODUCT_DERIVATIVE_REAL_DISABLED',
      ]),
    );

    return {
      blingProductId,
      sourceBlingAccountId: account.id,
      selectedBlingProduct: preparedPackage.selectedBlingProduct,
      parentProduct: {
        codigoPaiCandidate: codePlan.parentProductCodeCandidate,
        nome: preparedPackage.selectedBlingProduct.nome,
        marca: Number(brandId),
        tipo: type,
        origemFiscal: originFiscal,
        originFiscalMeaning: 'Nacional, exceto as indicadas nos códigos 3 a 5',
        originFiscalSource: originFiscalConfirmed ? 'OPERATOR_CONFIRMED' : 'NOT_CONFIRMED',
        categorias: [Number(categoryId)],
        produtoLoja: parentProductPayloadPreview.produtoLoja,
        derivacoes: parentProductPayloadPreview.derivacoes,
      },
      productDerivative: {
        endpoint: productDerivativePayloadPreview.endpoint,
        codigoProdutoPath: codePlan.parentProductCodeCandidate,
        codigoDerivacaoCandidate: codePlan.derivativeProductCodeCandidate,
        nome: productDerivativePayloadPreview.nome,
        derivacoes: productDerivativePayloadPreview.derivacoes,
        lojas: productDerivativePayloadPreview.lojas,
      },
      parentProductPayloadPreview,
      productDerivativePayloadPreview,
      pricePlan: {
        includePrice: input.includePrice ?? true,
        price:
          preparedPackage.pricePayloadPreview?.preco ?? preparedPackage.selectedBlingProduct.price,
        blockedUntilProductDerivativeExists: true,
      },
      stockPlan: {
        includeStock: input.includeStock === true,
        targetDepositId: Number(CAME_TARGET_DEPOSIT_ID),
        blockedByPreviousUncertainStockAttempt: true,
      },
      codeDiagnostics: codePlan,
      derivativeAttributesCandidate: {
        size: sizeValue,
        color: colorValue,
      },
      requiredMagazordDerivationIds: {
        sizeDerivationId,
        colorDerivationId,
        sizeDerivationItemId,
        colorDerivationItemId,
      },
      originFiscalDiagnostics: {
        originFiscalCandidate: 0,
        value: originFiscal,
        meaning: 'Nacional, exceto as indicadas nos códigos 3 a 5',
        source: originFiscalConfirmed ? 'OPERATOR_CONFIRMED' : 'NOT_CONFIRMED',
        confirmed: originFiscalConfirmed,
      },
      lojaIdCandidate: {
        value: storeId ?? null,
        source: storeId ? (input.confirmedStoreId ? 'OPERATOR_PROVIDED' : 'CONFIG') : 'MISSING',
        confidence: storeId ? 'OPERATOR_OR_CONFIG' : 'NOT_CONFIRMED',
      },
      requiredOperatorInputs: [
        'CAME_MAGAZORD_STORE_ID',
        'CAME_MAGAZORD_SIZE_DERIVATION_ID',
        'CAME_MAGAZORD_COLOR_DERIVATION_ID',
        'CAME_MAGAZORD_SIZE_DERIVATION_ITEM_ID',
        'CAME_MAGAZORD_COLOR_DERIVATION_ITEM_ID',
        'origemFiscal',
      ],
      blockers,
      warnings: Array.from(
        new Set([
          ...codePlan.warnings,
          'CAME_CATALOG_PARENT_DERIVATIVE_PLAN_DRY_RUN_ONLY',
          'CAME_OLD_PRODUCT_CREATE_PAYLOAD_DEPRECATED',
        ]),
      ),
      writesPerformed: false,
      providerWritesPerformed: false,
      rawProductDiagnostics: {
        rawKeys: rawKeys(rawProduct),
      },
    };
  }

  async productRealContractPreview(
    blingProductId: string,
    input: CameProductRealControlledInput = {},
  ) {
    const plan = await this.cameCatalogPlan(blingProductId, {
      confirmedParentProductCode: 'vgatinho-fluflu',
      confirmedDerivativeProductCode: input.confirmedDerivativeCode ?? 'vgatinho-fluflu-04',
      confirmCodes: input.confirmDerivativeCode,
      includeImages: input.includeImages,
      includePrice: input.includePrice,
      includeStock: false,
    });
    return {
      selectedBlingProduct: plan.selectedBlingProduct,
      contractStatus: 'DEPRECATED_OLD_PRODUCT_PAYLOAD_INVALID',
      deprecation: {
        oldEndpoint:
          '/admin/came-catalog/bling-products/:blingProductId/product-real-contract-preview',
        replacementEndpoint: '/admin/came-catalog/bling-products/:blingProductId/came-catalog-plan',
        blocker: 'CAME_PRODUCT_OLD_PAYLOAD_CONTRACT_INVALID',
      },
      cameCatalogPlan: plan,
      parentProductPayloadPreview: plan.parentProductPayloadPreview,
      productDerivativePayloadPreview: plan.productDerivativePayloadPreview,
      providerContractPreview: {
        method: 'POST',
        providerPath: CAME_PARENT_PRODUCT_CREATE_PROVIDER_PATH,
        payloadPreview: plan.parentProductPayloadPreview,
        bodyTopLevelKeys: Object.keys(plan.parentProductPayloadPreview),
        bodyByteLength: Buffer.byteLength(JSON.stringify(plan.parentProductPayloadPreview)),
        createsBaseProduct: true,
        createsDerivative: false,
        requiresSeparateVariationEndpoint: true,
        confidence: 'MAGAZORD_PARENT_PRODUCT_CONTRACT_DOC_BASED_DRY_RUN',
      },
      blockers: Array.from(
        new Set(['CAME_PRODUCT_OLD_PAYLOAD_CONTRACT_INVALID', ...plan.blockers]),
      ),
      warnings: Array.from(
        new Set(['USE_CAME_CATALOG_PLAN_FOR_PARENT_AND_DERIVATIVE_FLOW', ...plan.warnings]),
      ),
      antiAccidentalWrite: {
        providerWritesPerformed: false,
        writesPerformed: false,
        realEndpointAvailable: false,
        realExecutionImplemented: false,
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    };
    /*
    const preparedPackage = await this.prepareFullPilotPackage(blingProductId, {
      magazordDerivativeCodeOverride: input.confirmedDerivativeCode,
      includeImages: input.includeImages ?? false,
      includePrice: input.includePrice ?? true,
      includeStockMovement: false,
    });
    const productPayload: Record<string, unknown> = isRecord(preparedPackage.productPayloadPreview)
      ? preparedPackage.productPayloadPreview
      : {};
    const derivativeCode =
      nonEmpty(input.confirmedDerivativeCode) ??
      nonEmpty(preparedPackage.skuSanitization.derivativeCodeCandidate) ??
      '';
    const productPayloadForReal: Record<string, unknown> = {
      ...productPayload,
      codigo: derivativeCode,
    };
    const payloadCode = readNonEmptyPayloadString(productPayloadForReal.codigo) ?? '';
    const payloadCodeMatchesDerivativeCode = payloadCode === derivativeCode;
    const categoryId =
      readNonEmptyPayloadString(productPayloadForReal.categoriaId) ??
      preparedPackage.categoryMappingDiagnostics.mapping?.magazordCategoryId ??
      '';
    const brandId =
      readNonEmptyPayloadString(productPayloadForReal.marcaId) ??
      preparedPackage.brandMappingDiagnostics.mapping?.magazordBrandId ??
      '';
    const allowlist = buildProductAllowlistDecision({
      config: {
        realEnabled: this.config.cameProductRealEnabled,
        stockRealEnabled: this.config.cameStockMovementRealEnabled,
        allowedBlingProductIds: this.config.cameProductAllowedBlingProductIds,
        allowedDerivativeCodes: this.config.cameProductAllowedDerivativeCodes,
        allowedCategoryIds: this.config.cameProductAllowedCategoryIds,
        allowedBrandIds: this.config.cameProductAllowedBrandIds,
      },
      blingProductId,
      derivativeCode,
      categoryId,
      brandId,
    });
    const payloadValidation = preparedPackage.productPayloadValidation;
    const payloadBlockers = [
      ...(!payloadValidation.valid ? ['PRODUCT_PAYLOAD_INVALID'] : []),
      ...(!preparedPackage.categoryMappingDiagnostics.existingCategoryMappingFound
        ? ['CATEGORY_MAPPING_MISSING']
        : []),
      ...(!preparedPackage.brandMappingDiagnostics.existingBrandMappingFound
        ? ['BRAND_MAPPING_MISSING']
        : []),
      ...(!readNonEmptyPayloadString(productPayloadForReal.codigo)
        ? ['PRODUCT_PAYLOAD_CODIGO_MISSING']
        : []),
      ...(!readNonEmptyPayloadString(productPayloadForReal.nome)
        ? ['PRODUCT_PAYLOAD_NOME_MISSING']
        : []),
      ...(!readNonEmptyPayloadString(productPayloadForReal.categoriaId)
        ? ['PRODUCT_PAYLOAD_CATEGORIA_ID_MISSING']
        : []),
      ...(!readNonEmptyPayloadString(productPayloadForReal.marcaId)
        ? ['PRODUCT_PAYLOAD_MARCA_ID_MISSING']
        : []),
      ...(!readNumberishPayload(productPayloadForReal.preco)
        ? ['PRODUCT_PAYLOAD_PRECO_MISSING']
        : []),
      ...(typeof productPayloadForReal.ativo !== 'boolean'
        ? ['PRODUCT_PAYLOAD_ATIVO_MISSING']
        : []),
      ...(!payloadCodeMatchesDerivativeCode ? ['CAME_PRODUCT_PAYLOAD_CODE_MISMATCH'] : []),
      ...(input.includeImages ? ['CAME_PRODUCT_IMAGES_NOT_SUPPORTED_FOR_REAL_PILOT'] : []),
    ];
    const confirmationBlockers = [
      ...(input.confirmDerivativeCode !== true || derivativeCode !== CAME_PILOT_DERIVATIVE_CODE
        ? ['MAGAZORD_DERIVATIVE_CODE_REQUIRES_OPERATOR_CONFIRMATION']
        : []),
      ...(input.confirmCategoryMapping !== true
        ? ['CAME_PRODUCT_CATEGORY_MAPPING_CONFIRMATION_REQUIRED']
        : []),
      ...(input.confirmBrandMapping !== true
        ? ['CAME_PRODUCT_BRAND_MAPPING_CONFIRMATION_REQUIRED']
        : []),
    ];
    const blockers = Array.from(
      new Set([...allowlist.blockers, ...payloadBlockers, ...confirmationBlockers]),
    );

    return {
      selectedBlingProduct: preparedPackage.selectedBlingProduct,
      productPayloadPreview: productPayloadForReal,
      variationPayloadPreview: preparedPackage.variationPayloadPreview,
      pricePayloadPreview: preparedPackage.pricePayloadPreview,
      productPayloadCodeDiagnostics: {
        originalSku: preparedPackage.selectedBlingProduct.sku,
        confirmedDerivativeCode: derivativeCode,
        productPayloadCode: payloadCode,
        productPayloadCodeSource: 'CONFIRMED_DERIVATIVE_CODE',
        codeNormalizationApplied: preparedPackage.selectedBlingProduct.sku !== derivativeCode,
        safeForRealPayload: payloadCodeMatchesDerivativeCode,
      },
      mappingSummary: {
        categoryReady: preparedPackage.categoryMappingDiagnostics.existingCategoryMappingFound,
        brandReady: preparedPackage.brandMappingDiagnostics.existingBrandMappingFound,
        categoryMapping: preparedPackage.categoryMappingDiagnostics.mapping,
        brandMapping: preparedPackage.brandMappingDiagnostics.mapping,
        derivativeCodeCandidate: derivativeCode,
        categoryId,
        brandId,
      },
      productPayloadValidation: payloadValidation,
      canonicalMappingDiagnostics: preparedPackage.canonicalMappingDiagnostics,
      categoryMappingDiagnostics: preparedPackage.categoryMappingDiagnostics,
      brandMappingDiagnostics: preparedPackage.brandMappingDiagnostics,
      providerContractPreview: {
        method: 'POST',
        providerPath: this.config.magazordProductsPath,
        payloadPreview: productPayloadForReal,
        bodyTopLevelKeys: Object.keys(productPayloadForReal),
        bodyByteLength: Buffer.byteLength(JSON.stringify(productPayloadForReal)),
        createsBaseProduct: true,
        createsDerivative: 'UNKNOWN',
        requiresSeparateVariationEndpoint: 'UNKNOWN',
        confidence: 'MAGAZORD_PRODUCT_CREATE_CONTRACT_REQUIRES_PROVIDER_CONFIRMATION',
      },
      requiredFutureFlags: {
        cameProductRealEnabled: {
          env: 'CAME_PRODUCT_REAL_ENABLED',
          requiredValue: 'true',
          currentlyEnabled: this.config.cameProductRealEnabled,
        },
        allowedBlingProductIds: {
          env: 'CAME_PRODUCT_ALLOWED_BLING_PRODUCT_IDS',
          mustInclude: blingProductId,
          configuredValues: this.config.cameProductAllowedBlingProductIds,
        },
        allowedDerivativeCodes: {
          env: 'CAME_PRODUCT_ALLOWED_DERIVATIVE_CODES',
          mustInclude: derivativeCode,
          configuredValues: this.config.cameProductAllowedDerivativeCodes,
        },
        allowedCategoryIds: {
          env: 'CAME_PRODUCT_ALLOWED_CATEGORY_IDS',
          mustInclude: categoryId,
          configuredValues: this.config.cameProductAllowedCategoryIds,
        },
        allowedBrandIds: {
          env: 'CAME_PRODUCT_ALLOWED_BRAND_IDS',
          mustInclude: brandId,
          configuredValues: this.config.cameProductAllowedBrandIds,
        },
      },
      requiredConfirmationPhrase: this.config.cameProductConfirmationPhrase,
      blockers,
      warnings: Array.from(
        new Set([
          ...preparedPackage.readiness.warnings,
          'MAGAZORD_PRODUCT_CREATE_CONTRACT_REQUIRES_PROVIDER_CONFIRMATION',
          ...(!this.config.cameProductRealEnabled ? ['CAME_PRODUCT_REAL_DISABLED_BY_DEFAULT'] : []),
        ]),
      ),
      antiAccidentalWrite: {
        providerWritesPerformed: false,
        writesPerformed: false,
        realEndpointAvailable: false,
        realExecutionImplemented: false,
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    };
    */
  }

  async executeProductRealControlled(
    blingProductId: string,
    input: CameProductRealControlledInput = {},
  ) {
    const idempotencyKey = buildCameProductCreateIdempotencyKey({
      accountId: CAME_ACCOUNT_ID,
      blingProductId,
      derivativeCode: CAME_PILOT_DERIVATIVE_CODE,
      categoryId: CAME_PILOT_CATEGORY_ID,
      brandId: CAME_PILOT_BRAND_ID,
    });
    const blockingAttempt = await this.findBlockingProductCreateAttempt(idempotencyKey);
    const plan = await this.cameCatalogPlan(blingProductId, {
      confirmedParentProductCode: 'vgatinho-fluflu',
      confirmedDerivativeProductCode: 'vgatinho-fluflu-04',
      includePrice: input.includePrice,
      includeImages: input.includeImages,
    });
    const blockers = Array.from(
      new Set([
        'CAME_PRODUCT_CREATE_FLOW_REQUIRES_PARENT_AND_DERIVATIVE_PLAN',
        ...(blockingAttempt.previousUncertainAttemptFound
          ? ['CAME_PRODUCT_PREVIOUS_UNCERTAIN_RESULT_REQUIRES_MANUAL_VERIFICATION']
          : []),
      ]),
    );
    return {
      executionBlocked: true,
      blockers,
      cameCatalogPlan: plan,
      idempotencyPreview: {
        key: idempotencyKey,
        legacyFlowKey: true,
        previousUncertainAttemptFound: blockingAttempt.previousUncertainAttemptFound,
        safeToExecuteOnceInFuture: false,
      },
      previousAttemptSummary: blockingAttempt.previousAttemptSummary,
      antiAccidentalWrite: {
        providerWritesPerformed: false,
        writesPerformed: false,
        blockedBeforeProviderCall: true,
        realEnabled: this.config.cameProductRealEnabled,
      },
      nextRecommendedAction:
        'Usar came-catalog-plan e os futuros endpoints separados de Produto Pai e Produto Derivacao; nao repetir POST /produtos pelo fluxo antigo.',
      writesPerformed: false,
      providerWritesPerformed: false,
    };
    /*
    const preview = await this.productRealContractPreview(blingProductId, input);
    const derivativeCode = preview.mappingSummary.derivativeCodeCandidate;
    const categoryId = preview.mappingSummary.categoryId;
    const brandId = preview.mappingSummary.brandId;
    const idempotencyKey = buildCameProductCreateIdempotencyKey({
      accountId: CAME_ACCOUNT_ID,
      blingProductId,
      derivativeCode,
      categoryId,
      brandId,
    });
    const existingExecution = await this.findExistingProductCreateExecution(idempotencyKey);
    const blockingAttempt = await this.findBlockingProductCreateAttempt(idempotencyKey);
    const guardBlockers = buildProductExecutionGuardBlockers({
      blingProductId,
      expectedBlingProductId: CAME_PILOT_BLING_PRODUCT_ID,
      derivativeCode,
      expectedDerivativeCode: CAME_PILOT_DERIVATIVE_CODE,
      categoryId,
      brandId,
      confirmationPhrase: input.confirmationPhrase,
      expectedConfirmationPhrase: this.config.cameProductConfirmationPhrase,
      productPayloadValid: preview.productPayloadValidation.valid,
      productPayloadCodeMatchesDerivativeCode:
        preview.productPayloadCodeDiagnostics.safeForRealPayload,
      categoryReady: preview.mappingSummary.categoryReady,
      brandReady: preview.mappingSummary.brandReady,
      includeImages: input.includeImages === true,
      config: {
        realEnabled: this.config.cameProductRealEnabled,
        stockRealEnabled: this.config.cameStockMovementRealEnabled,
        allowedBlingProductIds: this.config.cameProductAllowedBlingProductIds,
        allowedDerivativeCodes: this.config.cameProductAllowedDerivativeCodes,
        allowedCategoryIds: this.config.cameProductAllowedCategoryIds,
        allowedBrandIds: this.config.cameProductAllowedBrandIds,
      },
      existingExecutionFound: existingExecution !== null || blockingAttempt.alreadyExecuted,
    });
    const retryBlockers = blockingAttempt.previousUncertainAttemptFound
      ? ['CAME_PRODUCT_PREVIOUS_UNCERTAIN_RESULT_REQUIRES_MANUAL_VERIFICATION']
      : [];
    const payloadParse = MagazordSimpleProductPayloadSchema.safeParse(
      preview.productPayloadPreview,
    );
    const payloadBlockers = payloadParse.success ? [] : ['PRODUCT_PAYLOAD_INVALID'];
    const blockers = Array.from(
      new Set([...guardBlockers, ...retryBlockers, ...preview.blockers, ...payloadBlockers]),
    );
    const executionBlocked = blockers.length > 0;
    const baseResponse = {
      executionBlocked,
      blockers,
      warnings: preview.warnings,
      payloadPreview: preview.productPayloadPreview,
      providerContractPreview: preview.providerContractPreview,
      requestPreview: {
        method: 'POST',
        providerPath: this.config.magazordProductsPath,
        wouldSendBody: true,
      },
      productRealContractPreview: preview,
      idempotencyPreview: {
        key: idempotencyKey,
        wouldUseForRealExecution: true,
        existingExecutionFound:
          existingExecution !== null ||
          blockingAttempt.idempotencyKey !== null ||
          blockingAttempt.syncLog !== null,
        previousUncertainAttemptFound: blockingAttempt.previousUncertainAttemptFound,
        executionAlreadyPerformed: existingExecution !== null || blockingAttempt.alreadyExecuted,
        safeToExecuteOnceInFuture:
          existingExecution === null &&
          !blockingAttempt.previousUncertainAttemptFound &&
          !blockers.some((blocker) => blocker !== 'CAME_PRODUCT_REAL_DISABLED'),
      },
      previousAttemptSummary: blockingAttempt.previousAttemptSummary,
      antiAccidentalWrite: {
        providerWritesPerformed: false,
        writesPerformed: false,
        blockedBeforeProviderCall: true,
        realEnabled: this.config.cameProductRealEnabled,
      },
      requiredFutureAction: {
        setEnv: ['CAME_PRODUCT_REAL_ENABLED=true'],
        keepAllowlists: [
          `CAME_PRODUCT_ALLOWED_BLING_PRODUCT_IDS includes ${blingProductId}`,
          `CAME_PRODUCT_ALLOWED_DERIVATIVE_CODES includes ${derivativeCode}`,
          `CAME_PRODUCT_ALLOWED_CATEGORY_IDS includes ${categoryId}`,
          `CAME_PRODUCT_ALLOWED_BRAND_IDS includes ${brandId}`,
        ],
        confirmationPhrase: this.config.cameProductConfirmationPhrase,
      },
      nextRecommendedAction:
        'Manter bloqueado ate Prompt futuro autorizar criacao real unica de produto/derivacao CAME; nao repetir estoque enquanto a tentativa incerta estiver pendente.',
      writesPerformed: false,
      providerWritesPerformed: false,
    };

    if (executionBlocked || !payloadParse.success) {
      return baseResponse;
    }

    await this.persistProductCreateLock(idempotencyKey, payloadParse.data);

    try {
      const providerResponse = await this.magazordProducts.createSimpleProduct(
        CAME_ACCOUNT_ID,
        payloadParse.data,
        { retryEnabled: false },
      );
      await this.persistCompletedProductCreateIdempotency(idempotencyKey, payloadParse.data, {
        providerResponse,
      });
      await this.database.syncLog.create({
        data: {
          accountId: CAME_ACCOUNT_ID,
          entity: 'CAME_PRODUCT_CREATE',
          entityId: idempotencyKey,
          action: 'EXECUTE_REAL_CONTROLLED',
          direction: 'BLING_TO_MAGAZORD',
          status: 'SUCCESS',
          message: 'CAME product creation accepted by provider via controlled endpoint',
          requestPayload: toOptionalPrismaJson(payloadParse.data),
          responsePayload: toOptionalPrismaJson(sanitizeProviderResponseSummary(providerResponse)),
        },
      });

      return {
        ...baseResponse,
        executionBlocked: false,
        blockers: [],
        productCreationStatus: 'CREATED_OR_ACCEPTED_BY_PROVIDER',
        providerResponseSummary: sanitizeProviderResponseSummary(providerResponse),
        antiAccidentalWrite: {
          providerWritesPerformed: true,
          writesPerformed: true,
          blockedBeforeProviderCall: false,
          realEnabled: this.config.cameProductRealEnabled,
        },
        nextRecommendedAction:
          'Desligar CAME_PRODUCT_REAL_ENABLED=false e verificar produto/derivacao no painel Magazord.',
        writesPerformed: true,
        providerWritesPerformed: true,
      };
    } catch (error) {
      const providerError = classifyProductCreateProviderError(error);
      if (providerError.code === 'MAGAZORD_PRODUCT_CREATE_PROVIDER_UNCERTAIN_RESULT') {
        await this.persistUncertainProductCreateIdempotency({
          idempotencyKey,
          payload: payloadParse.data,
          providerError,
        });
      }
      await this.database.syncLog.create({
        data: {
          accountId: CAME_ACCOUNT_ID,
          entity: 'CAME_PRODUCT_CREATE',
          entityId: idempotencyKey,
          action: 'EXECUTE_REAL_CONTROLLED',
          direction: 'BLING_TO_MAGAZORD',
          status: 'ERROR',
          message: providerError.message,
          requestPayload: toOptionalPrismaJson(payloadParse.data),
          responsePayload: toOptionalPrismaJson(providerError),
          errorCode: providerError.code,
          retryable: providerError.retryable,
        },
      });

      return {
        ...baseResponse,
        executionBlocked: false,
        blockers: [providerError.code],
        providerError,
        antiAccidentalWrite: {
          providerWritesPerformed: true,
          writesPerformed: true,
          blockedBeforeProviderCall: false,
          realEnabled: this.config.cameProductRealEnabled,
        },
        nextRecommendedAction: providerError.nextRecommendedAction,
        writesPerformed: true,
        providerWritesPerformed: true,
      };
    }
    */
  }

  async executeStockMovementRealControlled(
    blingProductId: string,
    input: CameStockMovementExecuteRealControlledInput = {},
  ) {
    const preflight = await this.finalPreflight(blingProductId, {
      ...input,
      includeStockMovement: true,
    });
    const payloadPreview = preflight.stockMovementPreview?.payloadPreview ?? null;
    const requestPreview = preflight.stockMovementPreview?.requestPreview ?? {
      method: 'POST',
      providerPath: '/v1/estoque',
      wouldSendBody: true,
    };
    const derivativeCode =
      nonEmpty(input.confirmedDerivativeCode) ??
      nonEmpty(preflight.skuSanitization.derivativeCodeCandidate) ??
      '';
    const quantity = input.confirmedInitialStockQuantity ?? null;
    const depositId = input.targetDepositId ?? preflight.mappingSummary.targetDepositId;
    const tipo = input.tipo ?? payloadPreview?.tipo ?? null;
    const tipoOperacao = input.tipoOperacao ?? payloadPreview?.tipoOperacao ?? null;
    const origemMovimento = input.origemMovimento ?? payloadPreview?.origemMovimento ?? null;
    const idempotencyKey = buildCameStockMovementIdempotencyKey({
      accountId: CAME_ACCOUNT_ID,
      blingProductId,
      derivativeCode,
      depositId,
      tipoOperacao,
      origemMovimento,
      quantity,
    });
    const existingExecution = await this.findExistingStockMovementExecution(idempotencyKey);
    const blockingAttempt = await this.findBlockingStockMovementAttempt(idempotencyKey);
    const guardBlockers = buildStockMovementExecutionGuardBlockers({
      blingProductId,
      expectedBlingProductId: CAME_PILOT_BLING_PRODUCT_ID,
      derivativeCode,
      expectedDerivativeCode: preflight.skuSanitization.derivativeCodeCandidate,
      quantity,
      depositId,
      tipo,
      tipoOperacao,
      origemMovimento,
      confirmationPhrase: input.confirmationPhrase,
      expectedConfirmationPhrase: this.config.cameStockMovementConfirmationPhrase,
      finalPreflightStage: preflight.finalPreflight.stage,
      config: {
        realEnabled: this.config.cameStockMovementRealEnabled,
        allowedDerivativeCodes: this.config.cameStockMovementAllowedDerivativeCodes,
        allowedDepositIds: this.config.cameStockMovementAllowedDepositIds,
        allowedOriginMovements: this.config.cameStockMovementAllowedOriginMovements,
      },
      existingExecutionFound: existingExecution !== null || blockingAttempt.alreadyExecuted,
    });
    const retryBlockers = blockingAttempt.previousUncertainAttemptFound
      ? ['CAME_STOCK_MOVEMENT_PREVIOUS_UNCERTAIN_RESULT_REQUIRES_MANUAL_VERIFICATION']
      : [];
    const payloadParse = MagazordStockMovementPayloadSchema.safeParse(payloadPreview);
    const payloadBlockers =
      payloadPreview !== null && !payloadParse.success ? ['STOCK_MOVEMENT_PAYLOAD_INVALID'] : [];
    const blockers = Array.from(new Set([...guardBlockers, ...retryBlockers, ...payloadBlockers]));
    const executionBlocked = blockers.length > 0;
    const baseResponse = {
      executionBlocked,
      blockers,
      warnings: preflight.finalPreflight.warnings,
      payloadPreview,
      requestPreview,
      finalPreflight: preflight.finalPreflight,
      idempotencyPreview: {
        key: idempotencyKey,
        wouldUseForRealExecution: true,
        existingExecutionFound:
          existingExecution !== null ||
          blockingAttempt.idempotencyKey !== null ||
          blockingAttempt.syncLog !== null,
        executionAlreadyPerformed: existingExecution !== null || blockingAttempt.alreadyExecuted,
        previousUncertainAttemptFound: blockingAttempt.previousUncertainAttemptFound,
        safeToExecuteOnceInFuture:
          existingExecution === null &&
          !blockingAttempt.previousUncertainAttemptFound &&
          !guardBlockers.some((blocker) => blocker !== 'CAME_STOCK_MOVEMENT_REAL_DISABLED'),
      },
      previousAttemptSummary: blockingAttempt.previousAttemptSummary,
      antiAccidentalWrite: {
        providerWritesPerformed: false,
        writesPerformed: false,
        blockedBeforeProviderCall: true,
        realEnabled: this.config.cameStockMovementRealEnabled,
      },
      requiredFutureAction: {
        setEnv: ['CAME_STOCK_MOVEMENT_REAL_ENABLED=true'],
        keepAllowlists: [
          `CAME_STOCK_MOVEMENT_ALLOWED_DERIVATIVE_CODES includes ${derivativeCode}`,
          `CAME_STOCK_MOVEMENT_ALLOWED_DEPOSIT_IDS includes ${String(depositId)}`,
          `CAME_STOCK_MOVEMENT_ALLOWED_ORIGIN_MOVEMENTS includes ${
            origemMovimento === null ? 'NO_ORIGEM_MOVIMENTO' : String(origemMovimento)
          }`,
        ],
        confirmationPhrase: this.config.cameStockMovementConfirmationPhrase,
      },
      nextRecommendedAction:
        'Manter bloqueado ate Prompt futuro autorizar uma unica chamada real de POST /v1/estoque com allowlists, phrase e idempotencia revisadas.',
      writesPerformed: false,
      providerWritesPerformed: false,
    };

    if (executionBlocked || payloadPreview === null || !payloadParse.success) {
      return baseResponse;
    }

    try {
      const providerResponse = await this.magazordStocks.moveStock(
        CAME_ACCOUNT_ID,
        payloadParse.data,
        idempotencyKey,
      );
      await this.database.syncLog.create({
        data: {
          accountId: CAME_ACCOUNT_ID,
          entity: 'CAME_STOCK_MOVEMENT',
          entityId: idempotencyKey,
          action: 'EXECUTE_REAL_CONTROLLED',
          direction: 'BLING_TO_MAGAZORD',
          status: 'SUCCESS',
          message: 'CAME stock movement executed once via controlled endpoint',
          requestPayload: toOptionalPrismaJson(payloadParse.data),
          responsePayload: toOptionalPrismaJson(sanitizeProviderResponseSummary(providerResponse)),
        },
      });

      return {
        ...baseResponse,
        executionBlocked: false,
        blockers: [],
        providerResponseSummary: sanitizeProviderResponseSummary(providerResponse),
        antiAccidentalWrite: {
          providerWritesPerformed: true,
          writesPerformed: true,
          blockedBeforeProviderCall: false,
          realEnabled: this.config.cameStockMovementRealEnabled,
        },
        nextRecommendedAction:
          'Nao repetir a chamada. Verificar manualmente no painel Magazord o movimento no deposito 251 e desligar CAME_STOCK_MOVEMENT_REAL_ENABLED.',
        writesPerformed: true,
        providerWritesPerformed: true,
      };
    } catch (error) {
      const providerError = classifyStockMovementProviderError(error);
      if (providerError.code === 'MAGAZORD_STOCK_MOVEMENT_PROVIDER_UNCERTAIN_RESULT') {
        await this.persistUncertainStockMovementIdempotency({
          idempotencyKey,
          payload: payloadParse.data,
          providerError,
        });
      }
      await this.database.syncLog.create({
        data: {
          accountId: CAME_ACCOUNT_ID,
          entity: 'CAME_STOCK_MOVEMENT',
          entityId: idempotencyKey,
          action: 'EXECUTE_REAL_CONTROLLED',
          direction: 'BLING_TO_MAGAZORD',
          status: 'ERROR',
          message: providerError.message,
          requestPayload: toOptionalPrismaJson(payloadParse.data),
          responsePayload: toOptionalPrismaJson(providerError),
          errorCode: providerError.code,
          retryable: providerError.retryable,
        },
      });

      return {
        ...baseResponse,
        executionBlocked: false,
        blockers: [providerError.code],
        providerError,
        antiAccidentalWrite: {
          providerWritesPerformed: true,
          writesPerformed: true,
          blockedBeforeProviderCall: false,
          realEnabled: this.config.cameStockMovementRealEnabled,
        },
        nextRecommendedAction: providerError.nextRecommendedAction,
        writesPerformed: true,
        providerWritesPerformed: true,
      };
    }
  }

  async executeParentProductRealControlled(
    blingProductId: string,
    input: CameCatalogPlanInput = {},
  ) {
    const plan = await this.cameCatalogPlan(blingProductId, input);
    const storeId = plan.lojaIdCandidate.value ?? '';
    const account = await this.requireCameAccount();
    const idempotencyKey = buildCameParentProductCreateIdempotencyKey({
      accountId: CAME_ACCOUNT_ID,
      blingProductId,
      parentProductCode: plan.parentProduct.codigoPaiCandidate,
      brandId: CAME_PILOT_BRAND_ID,
      categoryId: CAME_PILOT_CATEGORY_ID,
      storeId,
    });
    const parentPayload = plan.parentProductPayloadPreview;
    const existingExecution = await this.findExistingParentProductCreateExecution(idempotencyKey);
    const blockingAttempt = await this.findBlockingParentProductCreateAttempt(idempotencyKey);
    const legacyAttempt = await this.findBlockingProductCreateAttempt(
      buildCameProductCreateIdempotencyKey({
        accountId: CAME_ACCOUNT_ID,
        blingProductId,
        derivativeCode: CAME_PILOT_DERIVATIVE_CODE,
        categoryId: CAME_PILOT_CATEGORY_ID,
        brandId: CAME_PILOT_BRAND_ID,
      }),
    );
    const preflight = await this.preflightParentProductRead(plan.parentProduct.codigoPaiCandidate);
    const payloadIntegrity = validateParentProductPayloadForReal(parentPayload);
    const guardBlockers = buildParentProductExecutionGuardBlockers({
      blingProductId,
      parentProductCode: plan.parentProduct.codigoPaiCandidate,
      derivativeProductCode: plan.productDerivative.codigoDerivacaoCandidate,
      storeId,
      categoryId: String(plan.parentProduct.categorias[0] ?? ''),
      brandId: String(plan.parentProduct.marca),
      tipo: plan.parentProduct.tipo,
      origemFiscal: plan.parentProduct.origemFiscal,
      confirmationPhrase: input.confirmationPhrase,
      confirmCodes: input.confirmCodes,
      confirmStore: input.confirmStore,
      confirmOriginFiscal: input.confirmOriginFiscal,
      confirmDerivations: input.confirmDerivations,
      includeImages: input.includeImages,
      includeStock: input.includeStock,
      payload: parentPayload,
      payloadIntegrity,
      preflight,
      existingExecutionFound: existingExecution !== null || blockingAttempt.alreadyExecuted,
      previousUncertainAttemptFound: blockingAttempt.previousUncertainAttemptFound,
      previousFailedAttemptFound: blockingAttempt.previousFailedAttemptFound,
      config: {
        parentRealEnabled: this.config.cameParentProductRealEnabled,
        derivativeRealEnabled: this.config.cameProductDerivativeRealEnabled,
        stockRealEnabled: this.config.cameStockMovementRealEnabled,
        oldProductRealEnabled: this.config.cameProductRealEnabled,
        allowedParentCodes: this.config.cameParentProductAllowedCodes,
        configuredStoreId: this.config.cameMagazordStoreId,
      },
    });
    const blockers = Array.from(
      new Set([
        ...guardBlockers,
        ...payloadIntegrity.blockers,
        ...(preflight.blocker ? [preflight.blocker] : []),
      ]),
    );
    const executionBlocked = blockers.length > 0;
    const requestPreview = {
      method: 'POST',
      providerPath: CAME_PARENT_PRODUCT_CREATE_PROVIDER_PATH,
      resolvedProviderUrlPreview: buildResolvedProviderUrlPreview(
        account.magazordBaseUrl,
        CAME_PARENT_PRODUCT_CREATE_PROVIDER_PATH,
      ),
      wouldSendBody: true,
      bodyTopLevelKeys: Object.keys(parentPayload),
      bodyByteLength: Buffer.byteLength(JSON.stringify(parentPayload)),
      retryEnabled: false,
    };
    const baseResponse = {
      executionBlocked,
      blockers,
      warnings: plan.warnings,
      cameCatalogPlan: plan,
      payloadPreview: parentPayload,
      preflightRead: preflight,
      requestPreview,
      historicalLegacyWarning:
        legacyAttempt.previousUncertainAttemptFound || legacyAttempt.alreadyExecuted
          ? {
              code: 'CAME_LEGACY_PRODUCT_CREATE_ATTEMPT_EXISTS_BUT_NOT_BLOCKING_PARENT_FLOW',
              previousAttemptSummary: legacyAttempt.previousAttemptSummary,
            }
          : null,
      historicalParentPathWarning: blockingAttempt.previousLegacyPathFailedAttemptFound
        ? {
            code: 'CAME_PARENT_PRODUCT_PREVIOUS_FAILED_OLD_PATH_NOT_BLOCKING_CORRECTED_PATH',
            previousProviderPath: blockingAttempt.previousLegacyProviderPath,
            currentProviderPath: CAME_PARENT_PRODUCT_CREATE_PROVIDER_PATH,
            previousAttemptSummary: blockingAttempt.previousLegacyPathAttemptSummary,
          }
        : null,
      idempotencyPreview: {
        key: idempotencyKey,
        scope: CAME_PARENT_PRODUCT_CREATE_SCOPE,
        wouldUseForRealExecution: true,
        existingExecutionFound:
          existingExecution !== null ||
          blockingAttempt.idempotencyKey !== null ||
          blockingAttempt.syncLog !== null,
        previousUncertainAttemptFound: blockingAttempt.previousUncertainAttemptFound,
        executionAlreadyPerformed: existingExecution !== null || blockingAttempt.alreadyExecuted,
        safeToExecuteOnceInFuture:
          existingExecution === null &&
          !blockingAttempt.previousUncertainAttemptFound &&
          !blockingAttempt.previousFailedAttemptFound &&
          !blockers.some((blocker) => blocker !== 'CAME_PARENT_PRODUCT_REAL_DISABLED'),
      },
      previousAttemptSummary: blockingAttempt.previousAttemptSummary,
      requiredFutureFlags: {
        CAME_PARENT_PRODUCT_REAL_ENABLED: true,
        CAME_PARENT_PRODUCT_ALLOWED_CODES: plan.parentProduct.codigoPaiCandidate,
        CAME_MAGAZORD_STORE_ID: storeId,
      },
      requiredConfirmationPhrase: CAME_PARENT_PRODUCT_CONFIRMATION_PHRASE,
      antiAccidentalWrite: {
        providerWritesPerformed: false,
        writesPerformed: false,
        blockedBeforeProviderCall: true,
        realEnabled: this.config.cameParentProductRealEnabled,
      },
      nextRecommendedAction:
        'Manter bloqueado ate a janela operacional. Quando autorizado, ligar apenas CAME_PARENT_PRODUCT_REAL_ENABLED, executar uma vez e desligar a flag antes de qualquer derivacao ou estoque.',
      writesPerformed: false,
      providerWritesPerformed: false,
    };

    if (executionBlocked) {
      return baseResponse;
    }

    await this.persistParentProductCreateLock(idempotencyKey, parentPayload);

    try {
      const providerResponse = await this.magazordProducts.createParentProduct(
        CAME_ACCOUNT_ID,
        parentPayload as Parameters<MagazordProductsClient['createParentProduct']>[1],
        { retryEnabled: false },
      );
      await this.persistCompletedParentProductCreateIdempotency(idempotencyKey, parentPayload, {
        providerResponse,
      });
      await this.database.syncLog.create({
        data: {
          accountId: CAME_ACCOUNT_ID,
          entity: CAME_PARENT_PRODUCT_CREATE_SCOPE,
          entityId: idempotencyKey,
          action: 'EXECUTE_REAL_CONTROLLED',
          direction: 'BLING_TO_MAGAZORD',
          status: 'SUCCESS',
          message: 'CAME parent product creation accepted by provider via controlled endpoint',
          requestPayload: toOptionalPrismaJson(parentPayload),
          responsePayload: toOptionalPrismaJson(sanitizeProviderResponseSummary(providerResponse)),
        },
      });

      return {
        ...baseResponse,
        executionBlocked: false,
        blockers: [],
        productParentCreationStatus: 'CREATED_OR_ACCEPTED_BY_PROVIDER',
        providerResponseSummary: sanitizeProviderResponseSummary(providerResponse),
        antiAccidentalWrite: {
          providerWritesPerformed: true,
          writesPerformed: true,
          blockedBeforeProviderCall: false,
          realEnabled: this.config.cameParentProductRealEnabled,
        },
        nextRecommendedAction:
          'Desligar CAME_PARENT_PRODUCT_REAL_ENABLED=false e verificar Produto Pai por GET/painel antes de criar derivacao.',
        writesPerformed: true,
        providerWritesPerformed: true,
      };
    } catch (error) {
      const providerError = classifyParentProductCreateProviderError(error);
      await this.persistFailedParentProductCreateIdempotency({
        idempotencyKey,
        payload: parentPayload,
        providerError,
        uncertain:
          providerError.code === 'MAGAZORD_PARENT_PRODUCT_CREATE_PROVIDER_UNCERTAIN_RESULT',
      });
      await this.database.syncLog.create({
        data: {
          accountId: CAME_ACCOUNT_ID,
          entity: CAME_PARENT_PRODUCT_CREATE_SCOPE,
          entityId: idempotencyKey,
          action: 'EXECUTE_REAL_CONTROLLED',
          direction: 'BLING_TO_MAGAZORD',
          status: 'ERROR',
          message: providerError.message,
          requestPayload: toOptionalPrismaJson(parentPayload),
          responsePayload: toOptionalPrismaJson(providerError),
          errorCode: providerError.code,
          retryable: providerError.retryable,
        },
      });

      return {
        ...baseResponse,
        executionBlocked: false,
        blockers: [providerError.code],
        providerError,
        antiAccidentalWrite: {
          providerWritesPerformed: true,
          writesPerformed: true,
          blockedBeforeProviderCall: false,
          realEnabled: this.config.cameParentProductRealEnabled,
        },
        nextRecommendedAction: providerError.nextRecommendedAction,
        writesPerformed: true,
        providerWritesPerformed: true,
      };
    }
  }

  async executeProductDerivativeRealControlled(
    blingProductId: string,
    input: CameCatalogPlanInput = {},
  ) {
    const readiness = await this.getProductDerivativeReadiness(blingProductId, input);
    const plan = readiness.cameCatalogPlan;
    const storeId = plan.lojaIdCandidate.value ?? '';
    const account = await this.requireCameAccount();
    const idempotencyKey = readiness.idempotencyPreview.key;
    const derivativePayload = stripEndpointFromPayload(plan.productDerivativePayloadPreview);
    const derivativeRecord = await this.findProductDerivativeCreateIdempotencyKey(idempotencyKey);
    const derivativeSuccess =
      await this.findExistingProductDerivativeCreateExecution(idempotencyKey);
    const derivativeUncertain =
      await this.findUncertainProductDerivativeCreateSyncLog(idempotencyKey);
    const confirmedLocalMapping =
      blingProductId === CAME_PILOT_BLING_PRODUCT_ID
        ? null
        : await this.findConfirmedCameCandidateMapping(account.id, blingProductId);
    const confirmedMappingMetadata = isRecord(confirmedLocalMapping?.metadata)
      ? confirmedLocalMapping.metadata
      : {};
    const confirmedMapping = readRecordField(confirmedMappingMetadata, 'mapping') ?? {};
    const mappedParentProductCode = readStringField(confirmedMapping, 'parentProductCode');
    const mappedDerivativeProductCode = readStringField(confirmedMapping, 'derivativeProductCode');
    const isPilotDerivativeExecution =
      blingProductId === CAME_PILOT_BLING_PRODUCT_ID &&
      plan.parentProduct.codigoPaiCandidate === CAME_PILOT_PARENT_PRODUCT_CODE &&
      plan.productDerivative.codigoDerivacaoCandidate === CAME_PILOT_DERIVATIVE_PRODUCT_CODE;
    const isConfirmedMappedDerivativeExecution =
      confirmedLocalMapping !== null &&
      mappedParentProductCode === plan.parentProduct.codigoPaiCandidate &&
      mappedDerivativeProductCode === plan.productDerivative.codigoDerivacaoCandidate;
    const payloadIntegrity = validateProductDerivativePayloadForReal(derivativePayload, {
      expectedDerivativeCode: plan.productDerivative.codigoDerivacaoCandidate,
      expectedDerivacoes: isRecord(derivativePayload) ? derivativePayload.derivacoes : undefined,
      expectedLojas: isRecord(derivativePayload) ? derivativePayload.lojas : undefined,
    });
    const guardBlockers = [
      ...readiness.blockers,
      ...(!this.config.cameProductDerivativeRealEnabled
        ? ['CAME_PRODUCT_DERIVATIVE_REAL_DISABLED']
        : []),
      ...(this.config.cameParentProductRealEnabled
        ? ['CAME_PARENT_PRODUCT_REAL_MUST_BE_DISABLED']
        : []),
      ...(this.config.cameStockMovementRealEnabled
        ? ['CAME_STOCK_MOVEMENT_REAL_MUST_BE_DISABLED']
        : []),
      ...(this.config.cameProductRealEnabled ? ['CAME_PRODUCT_REAL_MUST_BE_DISABLED'] : []),
      ...(!input.confirmationPhrase ? ['CONFIRMATION_PHRASE_REQUIRED'] : []),
      ...(input.confirmationPhrase &&
      input.confirmationPhrase !== CAME_PRODUCT_DERIVATIVE_CONFIRMATION_PHRASE
        ? ['CONFIRMATION_PHRASE_INVALID']
        : []),
      ...(!isPilotDerivativeExecution && !isConfirmedMappedDerivativeExecution
        ? ['CAME_PRODUCT_DERIVATIVE_MAPPING_NOT_CONFIRMED_FOR_REAL_EXECUTION']
        : []),
      ...(!this.config.cameProductDerivativeAllowedCodes.includes(
        plan.productDerivative.codigoDerivacaoCandidate,
      )
        ? ['CAME_PRODUCT_DERIVATIVE_CODE_NOT_ALLOWED']
        : []),
      ...(storeId !== '1' || this.config.cameMagazordStoreId !== '1'
        ? ['CAME_PRODUCT_DERIVATIVE_STORE_MISMATCH']
        : []),
      ...(input.confirmCodes !== true ? ['CAME_CATALOG_CODES_REQUIRE_OPERATOR_CONFIRMATION'] : []),
      ...(input.confirmStore !== true ? ['CAME_MAGAZORD_STORE_ID_NOT_CONFIRMED'] : []),
      ...(input.confirmDerivations !== true
        ? ['MAGAZORD_DERIVATIONS_REQUIRE_OPERATOR_CONFIRMATION']
        : []),
      ...(input.includeImages === true ? ['CAME_PRODUCT_DERIVATIVE_IMAGES_NOT_ALLOWED'] : []),
      ...(input.includePrice === true ? ['CAME_PRODUCT_DERIVATIVE_PRICE_NOT_ALLOWED'] : []),
      ...(input.includeStock === true ? ['CAME_PRODUCT_DERIVATIVE_STOCK_NOT_ALLOWED'] : []),
      ...(derivativeSuccess !== null || derivativeRecord?.status === 'COMPLETED'
        ? ['CAME_PRODUCT_DERIVATIVE_ALREADY_CREATED_OR_LINKED']
        : []),
      ...(derivativeRecord?.status === 'FAILED' && hasUncertainResultMetadata(derivativeRecord)
        ? ['CAME_PRODUCT_DERIVATIVE_PREVIOUS_UNCERTAIN_RESULT_REQUIRES_MANUAL_VERIFICATION']
        : []),
      ...(derivativeUncertain
        ? ['CAME_PRODUCT_DERIVATIVE_PREVIOUS_UNCERTAIN_RESULT_REQUIRES_MANUAL_VERIFICATION']
        : []),
      ...payloadIntegrity.blockers,
    ];
    const blockers = Array.from(new Set(guardBlockers));
    const executionBlocked = blockers.length > 0;
    const requestPreview = {
      ...readiness.requestPreview,
      resolvedProviderUrlPreview: buildResolvedProviderUrlPreview(
        account.magazordBaseUrl,
        readiness.requestPreview.providerPath,
      ),
    };
    const baseResponse = {
      executionBlocked,
      blockers,
      cameCatalogPlan: plan,
      parentVerification: readiness.parentVerification,
      derivativeVerification: readiness.derivativeVerification,
      payloadPreview: derivativePayload,
      requestPreview,
      idempotencyPreview: {
        key: idempotencyKey,
        scope: CAME_PRODUCT_DERIVATIVE_CREATE_SCOPE,
        wouldUseForRealExecution: true,
        existingExecutionFound:
          derivativeRecord !== null || derivativeSuccess !== null || derivativeUncertain !== null,
        previousUncertainAttemptFound:
          (derivativeRecord?.status === 'FAILED' && hasUncertainResultMetadata(derivativeRecord)) ||
          derivativeUncertain !== null,
        executionAlreadyPerformed:
          derivativeSuccess !== null || derivativeRecord?.status === 'COMPLETED',
        safeToExecuteOnceInFuture:
          !executionBlocked &&
          derivativeRecord === null &&
          derivativeSuccess === null &&
          derivativeUncertain === null,
      },
      previousAttemptSummary:
        derivativeRecord || derivativeSuccess || derivativeUncertain
          ? {
              idempotencyStatus: derivativeRecord?.status ?? null,
              syncLogId:
                readStringField(derivativeSuccess, 'id') ??
                readStringField(derivativeUncertain, 'id') ??
                null,
              status:
                readStringField(derivativeSuccess, 'status') ??
                readStringField(derivativeUncertain, 'status') ??
                derivativeRecord?.status ??
                null,
              errorCode: readStringField(derivativeUncertain, 'errorCode'),
              providerWritesPerformed:
                derivativeRecord?.status === 'COMPLETED' ||
                Boolean(derivativeSuccess) ||
                metadataBoolean(derivativeRecord?.metadata, 'providerWritesPerformed'),
              manualVerificationRequired: metadataBoolean(
                derivativeRecord?.metadata,
                'manualVerificationRequired',
              ),
            }
          : null,
      requiredFutureFlags: {
        CAME_PRODUCT_DERIVATIVE_REAL_ENABLED: true,
        CAME_PRODUCT_DERIVATIVE_ALLOWED_CODES: plan.productDerivative.codigoDerivacaoCandidate,
        CAME_MAGAZORD_STORE_ID: storeId,
      },
      requiredConfirmationPhrase: CAME_PRODUCT_DERIVATIVE_CONFIRMATION_PHRASE,
      antiAccidentalWrite: {
        providerWritesPerformed: false,
        writesPerformed: false,
        blockedBeforeProviderCall: true,
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    };

    if (executionBlocked) {
      return baseResponse;
    }

    await this.persistProductDerivativeCreateLock(
      idempotencyKey,
      derivativePayload,
      requestPreview.providerPath,
    );

    try {
      const providerResponse = await this.magazordProducts.createProductDerivative(
        CAME_ACCOUNT_ID,
        plan.parentProduct.codigoPaiCandidate,
        derivativePayload as Parameters<MagazordProductsClient['createProductDerivative']>[2],
        { retryEnabled: false },
      );
      await this.persistCompletedProductDerivativeCreateIdempotency(
        idempotencyKey,
        derivativePayload,
        requestPreview.providerPath,
        { providerResponse },
      );
      const syncLog = await this.database.syncLog.create({
        data: {
          accountId: CAME_ACCOUNT_ID,
          entity: CAME_PRODUCT_DERIVATIVE_CREATE_SCOPE,
          entityId: idempotencyKey,
          action: 'EXECUTE_REAL_CONTROLLED',
          direction: 'BLING_TO_MAGAZORD',
          status: 'SUCCESS',
          message: 'CAME product derivative creation accepted by provider via controlled endpoint',
          requestPayload: toOptionalPrismaJson(derivativePayload),
          responsePayload: toOptionalPrismaJson(sanitizeProviderResponseSummary(providerResponse)),
        },
      });

      return {
        ...baseResponse,
        executionBlocked: false,
        blockers: [],
        productDerivativeCreationStatus: 'CREATED_OR_ACCEPTED_BY_PROVIDER',
        providerResponseSummary: sanitizeProviderResponseSummary(providerResponse),
        syncLogSummary: {
          id: syncLog.id,
          status: 'SUCCESS',
        },
        antiAccidentalWrite: {
          providerWritesPerformed: true,
          writesPerformed: true,
          blockedBeforeProviderCall: false,
        },
        nextRecommendedAction:
          'Desligar CAME_PRODUCT_DERIVATIVE_REAL_ENABLED=false e verificar Produto Derivacao por GET/painel antes de qualquer preco ou estoque.',
        writesPerformed: true,
        providerWritesPerformed: true,
      };
    } catch (error) {
      const providerError = classifyProductDerivativeCreateProviderError(
        error,
        requestPreview.providerPath,
      );
      await this.persistFailedProductDerivativeCreateIdempotency({
        idempotencyKey,
        payload: derivativePayload,
        providerPath: requestPreview.providerPath,
        providerError,
        uncertain:
          providerError.code === 'MAGAZORD_PRODUCT_DERIVATIVE_CREATE_PROVIDER_UNCERTAIN_RESULT',
      });
      const syncLog = await this.database.syncLog.create({
        data: {
          accountId: CAME_ACCOUNT_ID,
          entity: CAME_PRODUCT_DERIVATIVE_CREATE_SCOPE,
          entityId: idempotencyKey,
          action: 'EXECUTE_REAL_CONTROLLED',
          direction: 'BLING_TO_MAGAZORD',
          status: 'ERROR',
          message: providerError.message,
          requestPayload: toOptionalPrismaJson(derivativePayload),
          responsePayload: toOptionalPrismaJson(providerError),
          errorCode: providerError.code,
          retryable: providerError.retryable,
        },
      });

      return {
        ...baseResponse,
        executionBlocked: false,
        blockers: [providerError.code],
        providerError,
        syncLogSummary: {
          id: syncLog.id,
          status: 'ERROR',
          errorCode: providerError.code,
        },
        antiAccidentalWrite: {
          providerWritesPerformed: true,
          writesPerformed: true,
          blockedBeforeProviderCall: false,
        },
        nextRecommendedAction: providerError.nextRecommendedAction,
        writesPerformed: true,
        providerWritesPerformed: true,
      };
    }
  }

  async getProductDerivativeReadiness(blingProductId: string, input: CameCatalogPlanInput = {}) {
    const plan = await this.cameCatalogPlan(
      blingProductId,
      Object.keys(input).length === 0 ? this.buildDefaultProductDerivativePlanInput() : input,
    );
    const storeId = plan.lojaIdCandidate.value ?? '';
    const idempotencyKey = buildCameProductDerivativeCreateIdempotencyKey({
      accountId: CAME_ACCOUNT_ID,
      blingProductId,
      parentProductCode: plan.parentProduct.codigoPaiCandidate,
      derivativeProductCode: plan.productDerivative.codigoDerivacaoCandidate,
      storeId,
    });
    const parentIdempotencyKey = buildCameParentProductCreateIdempotencyKey({
      accountId: CAME_ACCOUNT_ID,
      blingProductId,
      parentProductCode: plan.parentProduct.codigoPaiCandidate,
      brandId: CAME_PILOT_BRAND_ID,
      categoryId: CAME_PILOT_CATEGORY_ID,
      storeId,
    });
    const [parentVerification, derivativeVerification, parentRecord, derivativeRecord] =
      await Promise.all([
        this.preflightParentProductRead(plan.parentProduct.codigoPaiCandidate),
        this.readProductDerivativeVerification(
          plan.parentProduct.codigoPaiCandidate,
          plan.productDerivative.codigoDerivacaoCandidate,
        ),
        this.findParentProductCreateIdempotencyKey(parentIdempotencyKey),
        this.findProductDerivativeCreateIdempotencyKey(idempotencyKey),
      ]);
    const parentConfirmed = parentVerification.found || parentRecord?.status === 'COMPLETED';
    const derivativeContextPlan = {
      ...plan,
      blockers: plan.blockers.filter(
        (blocker) =>
          blocker !== 'CAME_PARENT_PRODUCT_REAL_DISABLED' &&
          blocker !== 'CAME_PRODUCT_DERIVATIVE_REAL_DISABLED',
      ),
    };
    const blockers = Array.from(
      new Set([
        ...(!parentConfirmed ? ['CAME_PARENT_PRODUCT_NOT_FOUND_FOR_DERIVATIVE_CREATE'] : []),
        ...(derivativeVerification.found ? ['CAME_PRODUCT_DERIVATIVE_ALREADY_EXISTS'] : []),
        ...(!this.config.cameProductDerivativeAllowedCodes.includes(
          plan.productDerivative.codigoDerivacaoCandidate,
        )
          ? ['CAME_PRODUCT_DERIVATIVE_CODE_NOT_ALLOWED']
          : []),
        ...plan.blockers.filter(
          (blocker) =>
            blocker !== 'CAME_PARENT_PRODUCT_REAL_DISABLED' &&
            blocker !== 'CAME_PRODUCT_DERIVATIVE_REAL_DISABLED',
        ),
      ]),
    );
    return {
      blingProductId,
      parentProductCode: plan.parentProduct.codigoPaiCandidate,
      derivativeProductCode: plan.productDerivative.codigoDerivacaoCandidate,
      cameCatalogPlan: derivativeContextPlan,
      parentVerification,
      derivativeVerification,
      payloadPreview: plan.productDerivativePayloadPreview,
      requestPreview: {
        method: 'POST',
        providerPath: `/api/v2/site/produto/${plan.parentProduct.codigoPaiCandidate}/derivacao`,
        resolvedProviderUrlPreview: buildResolvedProviderUrlPreview(
          (await this.requireCameAccount()).magazordBaseUrl,
          `/api/v2/site/produto/${plan.parentProduct.codigoPaiCandidate}/derivacao`,
        ),
        wouldSendBody: true,
        bodyTopLevelKeys: Object.keys(plan.productDerivativePayloadPreview).filter(
          (key) => key !== 'endpoint',
        ),
        bodyByteLength: Buffer.byteLength(
          JSON.stringify(stripEndpointFromPayload(plan.productDerivativePayloadPreview)),
        ),
        retryEnabled: false,
      },
      parentIdempotencySummary: parentRecord
        ? {
            status: parentRecord.status,
            metadata: sanitizeJsonForDiagnostics(parentRecord.metadata),
          }
        : null,
      idempotencyPreview: {
        key: idempotencyKey,
        scope: CAME_PRODUCT_DERIVATIVE_CREATE_SCOPE,
        wouldUseForRealExecution: true,
        existingExecutionFound: derivativeRecord !== null,
        executionAlreadyPerformed: derivativeRecord?.status === 'COMPLETED',
        safeToExecuteOnceInFuture:
          blockers.length === 0 &&
          derivativeRecord === null &&
          !this.config.cameProductDerivativeRealEnabled,
      },
      blockers,
      warnings: plan.warnings,
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  private async readProductDerivativeVerification(
    parentProductCode: string,
    derivativeProductCode: string,
  ) {
    const providerPath = `/api/v2/site/produto/${encodeURIComponent(
      parentProductCode,
    )}/derivacao/${encodeURIComponent(derivativeProductCode)}`;
    const startedAt = Date.now();
    try {
      const lookup = await this.magazordProducts.findProductDerivativeByCode(
        CAME_ACCOUNT_ID,
        parentProductCode,
        derivativeProductCode,
        { retryEnabled: false },
      );
      return {
        found: lookup.found,
        providerPath: lookup.providerPath || providerPath,
        method: 'GET',
        statusCode: lookup.statusCode ?? (lookup.found ? 200 : 404),
        durationMs: lookup.durationMs ?? Date.now() - startedAt,
        responseSummary: lookup.found ? sanitizeProviderResponseSummary(lookup.response) : null,
        rawKeys: rawKeys(lookup.response),
        errorCode: null,
        errorMessage: null,
      };
    } catch (error) {
      const diagnostic = buildProductProviderLookupErrorDiagnostic(error);
      return {
        found: false,
        providerPath,
        method: 'GET',
        statusCode: diagnostic.statusCode,
        durationMs: Date.now() - startedAt,
        responseSummary: null,
        rawKeys: diagnostic.rawKeys,
        errorCode: diagnostic.errorCode,
        errorMessage: diagnostic.errorMessage,
      };
    }
  }

  async getProductDerivativeVerification(blingProductId: string) {
    const plan = await this.safePostDerivativePlan(blingProductId);
    const storeId = plan.lojaIdCandidate.value ?? '';
    const idempotencyKey = buildCameProductDerivativeCreateIdempotencyKey({
      accountId: CAME_ACCOUNT_ID,
      blingProductId,
      parentProductCode: plan.parentProduct.codigoPaiCandidate,
      derivativeProductCode: plan.productDerivative.codigoDerivacaoCandidate,
      storeId,
    });
    const [verification, idempotencyRecord] = await Promise.all([
      this.readProductDerivativeVerification(
        plan.parentProduct.codigoPaiCandidate,
        plan.productDerivative.codigoDerivacaoCandidate,
      ),
      this.findProductDerivativeCreateIdempotencyKey(idempotencyKey),
    ]);
    return {
      blingProductId,
      parentProductCode: plan.parentProduct.codigoPaiCandidate,
      derivativeProductCode: plan.productDerivative.codigoDerivacaoCandidate,
      verificationMethod: 'PROVIDER_READ_ONLY',
      ...verification,
      idempotencyKey,
      idempotencySummary: idempotencyRecord
        ? {
            status: idempotencyRecord.status,
            metadata: sanitizeJsonForDiagnostics(idempotencyRecord.metadata),
          }
        : null,
      suggestedNextAction: verification.found
        ? 'Produto Derivacao encontrado. Nao repetir criacao; preparar preco/estoque em etapas separadas.'
        : 'Produto Derivacao nao encontrado. Proxima etapa: janela real-controlada separada para criar somente a derivacao.',
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  async getPostDerivativeReadiness(blingProductId: string) {
    const storeId = this.config.cameMagazordStoreId || '1';
    const parentIdempotencyKey = buildCameParentProductCreateIdempotencyKey({
      accountId: CAME_ACCOUNT_ID,
      blingProductId,
      parentProductCode: CAME_PILOT_PARENT_PRODUCT_CODE,
      brandId: CAME_PILOT_BRAND_ID,
      categoryId: CAME_PILOT_CATEGORY_ID,
      storeId,
    });
    const derivativeIdempotencyKey = buildCameProductDerivativeCreateIdempotencyKey({
      accountId: CAME_ACCOUNT_ID,
      blingProductId,
      parentProductCode: CAME_PILOT_PARENT_PRODUCT_CODE,
      derivativeProductCode: CAME_PILOT_DERIVATIVE_PRODUCT_CODE,
      storeId,
    });
    const [
      parentVerification,
      derivativeVerification,
      parentRecord,
      derivativeRecord,
      priceReadiness,
      stockReadiness,
    ] = await Promise.all([
      this.preflightParentProductRead(CAME_PILOT_PARENT_PRODUCT_CODE),
      this.readProductDerivativeVerification(
        CAME_PILOT_PARENT_PRODUCT_CODE,
        CAME_PILOT_DERIVATIVE_PRODUCT_CODE,
      ),
      this.findParentProductCreateIdempotencyKey(parentIdempotencyKey),
      this.findProductDerivativeCreateIdempotencyKey(derivativeIdempotencyKey),
      this.getCamePriceReadiness(blingProductId),
      this.getCameStockReadiness(blingProductId),
    ]);
    const blockers = Array.from(
      new Set([
        ...(!parentVerification.found ? ['CAME_PARENT_PRODUCT_NOT_FOUND'] : []),
        ...(!derivativeVerification.found ? ['CAME_PRODUCT_DERIVATIVE_NOT_FOUND'] : []),
        ...priceReadiness.blockers.map((blocker: string) => `PRICE:${blocker}`),
        ...stockReadiness.blockers.map((blocker: string) => `STOCK:${blocker}`),
      ]),
    );

    return {
      blingProductId,
      parentProduct: {
        code: CAME_PILOT_PARENT_PRODUCT_CODE,
        found: parentVerification.found,
        idempotencySummary: parentRecord
          ? {
              status: parentRecord.status,
              metadata: sanitizeJsonForDiagnostics(parentRecord.metadata),
            }
          : null,
      },
      productDerivative: {
        code: CAME_PILOT_DERIVATIVE_PRODUCT_CODE,
        found: derivativeVerification.found,
        idempotencySummary: derivativeRecord
          ? {
              status: derivativeRecord.status,
              metadata: sanitizeJsonForDiagnostics(derivativeRecord.metadata),
            }
          : null,
      },
      realFlags: this.getCameCatalogRealFlagsSnapshot(),
      priceReadiness,
      stockReadiness,
      blockers,
      nextRecommendedAction:
        'Preparar preco em uma etapa separada; depois preparar estoque em outra etapa separada. Nenhum readiness executa escrita real.',
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  async getFinalPilotReport(blingProductId: string) {
    const storeId = this.config.cameMagazordStoreId || '1';
    const priceTableId = this.config.camePriceTableId || '1';
    const targetPrice = 26.05;
    const stockQuantity = 1;
    const stockType = 1;
    const stockOperationType = 1;
    const stockOriginMovement = 1;
    const parentIdempotencyKey = buildCameParentProductCreateIdempotencyKey({
      accountId: CAME_ACCOUNT_ID,
      blingProductId,
      parentProductCode: CAME_PILOT_PARENT_PRODUCT_CODE,
      brandId: CAME_PILOT_BRAND_ID,
      categoryId: CAME_PILOT_CATEGORY_ID,
      storeId,
    });
    const derivativeIdempotencyKey = buildCameProductDerivativeCreateIdempotencyKey({
      accountId: CAME_ACCOUNT_ID,
      blingProductId,
      parentProductCode: CAME_PILOT_PARENT_PRODUCT_CODE,
      derivativeProductCode: CAME_PILOT_DERIVATIVE_PRODUCT_CODE,
      storeId,
    });
    const priceIdempotencyKey = `CAME_PRICE_UPDATE:${CAME_ACCOUNT_ID}:${blingProductId}:${CAME_PILOT_DERIVATIVE_PRODUCT_CODE}:${priceTableId}:${String(
      targetPrice,
    )}`;
    const stockIdempotencyKey = buildCameStockMovementIdempotencyKey({
      accountId: CAME_ACCOUNT_ID,
      blingProductId,
      derivativeCode: CAME_PILOT_DERIVATIVE_PRODUCT_CODE,
      depositId: Number(CAME_TARGET_DEPOSIT_ID),
      tipoOperacao: stockOperationType,
      origemMovimento: stockOriginMovement,
      quantity: stockQuantity,
    });
    const legacyStockIdempotencyKey = buildCameStockMovementIdempotencyKey({
      accountId: CAME_ACCOUNT_ID,
      blingProductId,
      derivativeCode: CAME_PILOT_DERIVATIVE_CODE,
      depositId: Number(CAME_TARGET_DEPOSIT_ID),
      tipoOperacao: stockOperationType,
      origemMovimento: stockOriginMovement,
      quantity: stockQuantity,
    });

    const [
      parentVerification,
      derivativeVerification,
      priceRead,
      stockRead,
      stockMovementsRead,
      parentIdempotency,
      derivativeIdempotency,
      priceIdempotency,
      stockIdempotency,
      legacyStockIdempotency,
      parentSyncLog,
      derivativeSyncLog,
      priceSyncLog,
      stockSyncLog,
      legacyStockSyncLog,
    ] = await Promise.all([
      this.preflightParentProductRead(CAME_PILOT_PARENT_PRODUCT_CODE),
      this.readProductDerivativeVerification(
        CAME_PILOT_PARENT_PRODUCT_CODE,
        CAME_PILOT_DERIVATIVE_PRODUCT_CODE,
      ),
      this.safeReadCurrentCamePrice(CAME_PILOT_DERIVATIVE_PRODUCT_CODE, priceTableId),
      this.safeReadCurrentCameStock(CAME_PILOT_DERIVATIVE_PRODUCT_CODE),
      this.safeReadRecentCameStockMovements(CAME_PILOT_DERIVATIVE_PRODUCT_CODE),
      this.findParentProductCreateIdempotencyKey(parentIdempotencyKey),
      this.findProductDerivativeCreateIdempotencyKey(derivativeIdempotencyKey),
      this.findCamePriceUpdateIdempotencyKey(priceIdempotencyKey),
      this.findStockMovementIdempotencyKey(stockIdempotencyKey),
      this.findStockMovementIdempotencyKey(legacyStockIdempotencyKey),
      this.findLatestCameExecutionSyncLog(CAME_PARENT_PRODUCT_CREATE_SCOPE, parentIdempotencyKey),
      this.findLatestCameExecutionSyncLog(
        CAME_PRODUCT_DERIVATIVE_CREATE_SCOPE,
        derivativeIdempotencyKey,
      ),
      this.findLatestCameExecutionSyncLog(CAME_PRICE_UPDATE_SCOPE, priceIdempotencyKey),
      this.findLatestCameExecutionSyncLog(CAME_STOCK_MOVEMENT_SCOPE, stockIdempotencyKey),
      this.findLatestCameExecutionSyncLog(CAME_STOCK_MOVEMENT_SCOPE, legacyStockIdempotencyKey),
    ]);

    const legacyResolution = buildLegacyStockResolutionSummary(legacyStockIdempotency?.metadata);
    const warningCodes = Array.from(
      new Set([
        ...(parentVerification.errorCode ? ['CAME_FINAL_PARENT_VERIFICATION_DIAGNOSTIC'] : []),
        ...(derivativeVerification.errorCode
          ? ['CAME_FINAL_DERIVATIVE_VERIFICATION_DIAGNOSTIC']
          : []),
        ...(priceRead.diagnostic ? ['CAME_FINAL_PRICE_READ_DIAGNOSTIC'] : []),
        ...(stockRead.diagnostic ? ['CAME_FINAL_STOCK_READ_DIAGNOSTIC'] : []),
        ...(stockMovementsRead.diagnostic ? ['CAME_FINAL_STOCK_MOVEMENTS_READ_DIAGNOSTIC'] : []),
        ...(legacyResolution
          ? ['CAME_STOCK_PREVIOUS_UNCERTAIN_ATTEMPT_RESOLVED_AS_LEGACY_CODE']
          : []),
      ]),
    );
    const imageVerification = await this.getCameImageVerification(blingProductId);
    const imageIdempotencyKey = imageVerification.idempotencyKey;
    const [imageIdempotency, imageSyncLog] = await Promise.all([
      imageIdempotencyKey ? this.findCameImageUploadIdempotencyKey(imageIdempotencyKey) : null,
      imageIdempotencyKey
        ? this.findLatestCameExecutionSyncLog(CAME_IMAGE_UPLOAD_SCOPE, imageIdempotencyKey)
        : null,
    ]);

    return {
      reportType: 'CAME_FINAL_PILOT_REPORT',
      generatedAt: new Date().toISOString(),
      source: 'READ_ONLY_PROVIDER_GETS_AND_LOCAL_AUDIT',
      blingProduct: {
        id: blingProductId,
        originalSku: 'vestido-gatinho fluflu cinza-04',
        name: 'Vestido Infantil Blogueira Gatinhos Verão Confortável Bonito',
      },
      parentProduct: {
        code: CAME_PILOT_PARENT_PRODUCT_CODE,
        createProviderPath: CAME_PARENT_PRODUCT_CREATE_PROVIDER_PATH,
        verification: {
          found: parentVerification.found,
          providerPath: parentVerification.providerPath,
          statusCode: parentVerification.statusCode,
          responseSummary: parentVerification.responseSummary,
          rawKeys: parentVerification.rawKeys,
          errorCode: parentVerification.errorCode,
          errorMessage: parentVerification.errorMessage,
        },
        idempotencyKey: parentIdempotencyKey,
        idempotencySummary: summarizeCameLocalIdempotency(parentIdempotency),
        syncLogSummary: summarizeCameLocalSyncLog(parentSyncLog),
        completionEvidence: buildCamePilotCompletionEvidence(
          parentVerification.found,
          parentIdempotency,
          parentSyncLog,
        ),
      },
      productDerivative: {
        parentProductCode: CAME_PILOT_PARENT_PRODUCT_CODE,
        code: CAME_PILOT_DERIVATIVE_PRODUCT_CODE,
        createProviderPath: `/api/v2/site/produto/${CAME_PILOT_PARENT_PRODUCT_CODE}/derivacao`,
        verification: {
          found: derivativeVerification.found,
          providerPath: derivativeVerification.providerPath,
          statusCode: derivativeVerification.statusCode,
          responseSummary: derivativeVerification.responseSummary,
          rawKeys: derivativeVerification.rawKeys,
          errorCode: derivativeVerification.errorCode,
          errorMessage: derivativeVerification.errorMessage,
        },
        idempotencyKey: derivativeIdempotencyKey,
        idempotencySummary: summarizeCameLocalIdempotency(derivativeIdempotency),
        syncLogSummary: summarizeCameLocalSyncLog(derivativeSyncLog),
        completionEvidence: buildCamePilotCompletionEvidence(
          derivativeVerification.found,
          derivativeIdempotency,
          derivativeSyncLog,
        ),
      },
      price: {
        derivativeProductCode: CAME_PILOT_DERIVATIVE_PRODUCT_CODE,
        expected: {
          tabelaPreco: Number(priceTableId),
          tabelaNome: 'Mmoda',
          precoVenda: targetPrice,
        },
        readProviderPath: priceRead.providerPath,
        readStatusCode: priceRead.statusCode,
        readSummary: priceRead.responseSummary,
        readResponse: priceRead.response,
        readDiagnostic: priceRead.diagnostic,
        idempotencyKey: priceIdempotencyKey,
        idempotencySummary: summarizeCameLocalIdempotency(priceIdempotency),
        syncLogSummary: summarizeCameLocalSyncLog(priceSyncLog),
        completionEvidence: buildCamePilotCompletionEvidence(
          priceRead.found,
          priceIdempotency,
          priceSyncLog,
        ),
      },
      stock: {
        derivativeProductCode: CAME_PILOT_DERIVATIVE_PRODUCT_CODE,
        depositId: Number(CAME_TARGET_DEPOSIT_ID),
        expectedMovement: {
          quantidade: stockQuantity,
          tipo: stockType,
          tipoOperacao: stockOperationType,
          origemMovimento: stockOriginMovement,
          observacao: 'Piloto controlado CAME KIDS deposito 251',
        },
        stockRead: {
          providerPath: stockRead.providerPath,
          statusCode: stockRead.statusCode,
          responseSummary: stockRead.responseSummary,
          response: stockRead.response,
          diagnostic: stockRead.diagnostic,
        },
        movementsRead: {
          providerPath: stockMovementsRead.providerPath,
          statusCode: stockMovementsRead.statusCode,
          responseSummary: stockMovementsRead.responseSummary,
          response: stockMovementsRead.response,
          diagnostic: stockMovementsRead.diagnostic,
        },
        idempotencyKey: stockIdempotencyKey,
        idempotencySummary: summarizeCameLocalIdempotency(stockIdempotency),
        syncLogSummary: summarizeCameLocalSyncLog(stockSyncLog),
        completionEvidence: buildCamePilotCompletionEvidence(
          stockRead.found || stockMovementsRead.found,
          stockIdempotency,
          stockSyncLog,
        ),
      },
      legacyUncertainStockAttempt: {
        derivativeCode: CAME_PILOT_DERIVATIVE_CODE,
        idempotencyKey: legacyStockIdempotencyKey,
        idempotencySummary: summarizeCameLocalIdempotency(legacyStockIdempotency),
        syncLogSummary: summarizeCameLocalSyncLog(legacyStockSyncLog),
        localResolution: legacyResolution,
        warning: legacyResolution
          ? 'CAME_STOCK_PREVIOUS_UNCERTAIN_ATTEMPT_RESOLVED_AS_LEGACY_CODE'
          : null,
        preservedStatus: legacyStockIdempotency?.status ?? null,
      },
      image: {
        parentProductCode: CAME_PILOT_PARENT_PRODUCT_CODE,
        derivativeProductCode: CAME_PILOT_DERIVATIVE_PRODUCT_CODE,
        uploadProviderPath: CAME_IMAGE_MEDIA_UPLOAD_PROVIDER_PATH,
        relationProviderPath: CAME_IMAGE_DERIVATIVE_MEDIA_PROVIDER_PATH.replace(
          '{codigoProduto}',
          CAME_PILOT_PARENT_PRODUCT_CODE,
        ).replace('{codigo}', CAME_PILOT_DERIVATIVE_PRODUCT_CODE),
        verification: {
          found: imageVerification.found,
          linked: imageVerification.linked,
          providerPath: imageVerification.providerPath,
          statusCode: imageVerification.statusCode,
          responseSummary: imageVerification.responseSummary,
          rawKeys: imageVerification.rawKeys,
        },
        idempotencyKey: imageIdempotencyKey,
        idempotencySummary: summarizeCameLocalIdempotency(imageIdempotency),
        syncLogSummary: summarizeCameLocalSyncLog(imageSyncLog),
        completionEvidence: buildCamePilotCompletionEvidence(
          imageVerification.found,
          imageIdempotency,
          imageSyncLog,
        ),
      },
      finalFlags: this.getCameCatalogRealFlagsSnapshot(),
      guardStatus: {
        parentProductExecute: {
          executionBlocked: true,
          blockers: [
            'CAME_PARENT_PRODUCT_REAL_DISABLED',
            ...(parentIdempotency?.status === 'COMPLETED'
              ? ['CAME_PARENT_PRODUCT_ALREADY_EXISTS']
              : []),
          ],
          providerWritesPerformed: false,
          writesPerformed: false,
        },
        productDerivativeExecute: {
          executionBlocked: true,
          blockers: [
            'CAME_PRODUCT_DERIVATIVE_REAL_DISABLED',
            ...(derivativeIdempotency?.status === 'COMPLETED'
              ? ['CAME_PRODUCT_DERIVATIVE_ALREADY_EXISTS']
              : []),
          ],
          providerWritesPerformed: false,
          writesPerformed: false,
        },
        priceExecute: {
          executionBlocked: true,
          blockers: [
            'CAME_PRICE_REAL_DISABLED',
            ...(priceIdempotency?.status === 'COMPLETED' ? ['CAME_PRICE_ALREADY_UPDATED'] : []),
          ],
          providerWritesPerformed: false,
          writesPerformed: false,
        },
        stockExecute: {
          executionBlocked: true,
          blockers: [
            'CAME_STOCK_MOVEMENT_REAL_DISABLED',
            ...(stockIdempotency?.status === 'COMPLETED'
              ? ['CAME_STOCK_MOVEMENT_ALREADY_EXECUTED']
              : []),
          ],
          providerWritesPerformed: false,
          writesPerformed: false,
        },
      },
      negativeConfirmations: {
        imageUploaded: imageIdempotency?.status !== 'COMPLETED',
        massSyncExecuted: false,
        retriesExecutedInThisReport: false,
        providerWritesExecutedInThisReport: false,
      },
      warnings: warningCodes,
      recommendedNextActions: [
        'Manter todas as flags reais false.',
        'Nao repetir parent, derivacao, preco, estoque ou imagem para este piloto quando idempotencias estiverem concluidas.',
        'Usar este relatorio e as leituras read-only como evidencia operacional do piloto.',
        'Planejar sync em massa e generalizacao multi-produto em etapas separadas.',
      ],
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  async getCameLifecycleStatus(blingProductId: string) {
    if (blingProductId !== CAME_PILOT_BLING_PRODUCT_ID) {
      const candidateReadiness = await this.getCameCandidateReadiness(blingProductId);
      return {
        statusType: 'CAME_LIFECYCLE_STATUS',
        generatedAt: new Date().toISOString(),
        source: 'CANDIDATE_READINESS_READ_ONLY_BLING_GET_AND_LOCAL_DIAGNOSTIC',
        blingProductId,
        sourceBlingAccountId: CAME_ACCOUNT_ID,
        candidateStatus: candidateReadiness.candidateStatus,
        parentProduct: { status: 'NOT_STARTED', found: false, blockers: [] },
        productDerivative: { status: 'NOT_STARTED', found: false, blockers: [] },
        price: { status: 'NOT_STARTED', found: false, blockers: [] },
        stock: { status: 'NOT_STARTED', found: false, blockers: [] },
        image: { status: 'NOT_STARTED', found: false, blockers: [] },
        flags: this.getCameCatalogRealFlagsSnapshot(),
        allowlists: {
          cameParentProductAllowedCodes: this.config.cameParentProductAllowedCodes,
          cameProductDerivativeAllowedCodes: this.config.cameProductDerivativeAllowedCodes,
          camePriceAllowedDerivativeCodes: this.config.camePriceAllowedDerivativeCodes,
          cameStockMovementAllowedDerivativeCodes:
            this.config.cameStockMovementAllowedDerivativeCodes,
          cameStockMovementAllowedDepositIds: this.config.cameStockMovementAllowedDepositIds,
          cameStockMovementAllowedOriginMovements:
            this.config.cameStockMovementAllowedOriginMovements,
          cameImageAllowedDerivativeCodes: this.config.cameImageAllowedDerivativeCodes,
          cameImageAllowedParentCodes: this.config.cameImageAllowedParentCodes,
        },
        candidateReadiness,
        blockers: candidateReadiness.blockers,
        warnings: candidateReadiness.warnings,
        providerReadWarnings: [],
        overallStatus: [
          'READY_FOR_PARENT_PREFLIGHT',
          'MAPPING_CONFIRMED_READY_FOR_PREFLIGHT',
        ].includes(candidateReadiness.candidateStatus)
          ? 'READY_FOR_NEXT_STEP'
          : 'BLOCKED',
        nextRecommendedAction: candidateReadiness.nextRecommendedAction,
        writesPerformed: false,
        providerWritesPerformed: false,
      };
    }

    const report = await this.getFinalPilotReport(blingProductId);
    const priceItem = readFirstProviderDataItem(report.price.readResponse);
    const stockItem = readFirstProviderDataItem(report.stock.stockRead.response);
    const movementItem = readFirstProviderDataItem(report.stock.movementsRead.response);
    const imageItem = readFirstProviderDataItem(report.image.verification.responseSummary);
    const providerReadWarnings = report.warnings.filter((warning) =>
      warning.startsWith('CAME_FINAL_'),
    );
    const warnings = Array.from(
      new Set([
        ...report.warnings,
        ...providerReadWarnings.map((warning) => `${warning}_FALLBACK_LOCAL_EVIDENCE_USED`),
      ]),
    );
    const allRealFlagsDisabled = Object.values(report.finalFlags).every((flag) => !flag);
    const stageStatuses = {
      parentProduct: readLifecycleStageStatus(report.parentProduct.completionEvidence),
      productDerivative: readLifecycleStageStatus(report.productDerivative.completionEvidence),
      price: readLifecycleStageStatus(report.price.completionEvidence),
      stock: readLifecycleStageStatus(report.stock.completionEvidence),
      image: readLifecycleStageStatus(report.image.completionEvidence),
    };
    const completedStages = Object.values(stageStatuses).filter((status) =>
      status.startsWith('COMPLETED'),
    ).length;
    const overallStatus =
      completedStages === Object.keys(stageStatuses).length
        ? warnings.length > 0
          ? 'COMPLETED_WITH_WARNINGS'
          : 'COMPLETED'
        : completedStages > 0
          ? 'PARTIAL'
          : providerReadWarnings.length > 0
            ? 'UNKNOWN'
            : 'NOT_STARTED';

    return {
      statusType: 'CAME_LIFECYCLE_STATUS',
      generatedAt: report.generatedAt,
      source: 'FINAL_PILOT_REPORT_READ_ONLY_PROVIDER_GETS_AND_LOCAL_AUDIT',
      blingProductId,
      sourceBlingAccountId: CAME_ACCOUNT_ID,
      parentProduct: {
        code: report.parentProduct.code,
        status: stageStatuses.parentProduct,
        found: report.parentProduct.verification.found,
        providerPath: report.parentProduct.verification.providerPath,
        idempotencyKey: report.parentProduct.idempotencyKey,
        idempotencyStatus: report.parentProduct.idempotencySummary?.status ?? null,
        syncLogId: report.parentProduct.syncLogSummary?.id ?? null,
        syncLogStatus: report.parentProduct.syncLogSummary?.status ?? null,
        evidence: report.parentProduct.completionEvidence,
        blockers: [],
        warnings: report.parentProduct.verification.errorCode
          ? ['CAME_LIFECYCLE_PARENT_PROVIDER_READ_WARNING']
          : [],
      },
      productDerivative: {
        parentProductCode: report.productDerivative.parentProductCode,
        code: report.productDerivative.code,
        status: stageStatuses.productDerivative,
        found: report.productDerivative.verification.found,
        linked: report.productDerivative.verification.found,
        providerPath: report.productDerivative.verification.providerPath,
        idempotencyKey: report.productDerivative.idempotencyKey,
        idempotencyStatus: report.productDerivative.idempotencySummary?.status ?? null,
        syncLogId: report.productDerivative.syncLogSummary?.id ?? null,
        syncLogStatus: report.productDerivative.syncLogSummary?.status ?? null,
        evidence: report.productDerivative.completionEvidence,
        blockers: [],
        warnings: report.productDerivative.verification.errorCode
          ? ['CAME_LIFECYCLE_DERIVATIVE_PROVIDER_READ_WARNING']
          : [],
      },
      price: {
        productCode: report.price.derivativeProductCode,
        status: stageStatuses.price,
        tabelaPreco: report.price.expected.tabelaPreco,
        tabelaNome: report.price.expected.tabelaNome,
        expectedPrice: report.price.expected.precoVenda,
        observedPrice:
          readNumberField(priceItem, 'precoVenda') ??
          numberFromString(readStringField(priceItem, 'precoVenda')) ??
          null,
        found: report.price.completionEvidence.providerReadFound,
        providerPath: report.price.readProviderPath,
        readStatusCode: report.price.readStatusCode,
        readSummary: report.price.readSummary,
        idempotencyKey: report.price.idempotencyKey,
        idempotencyStatus: report.price.idempotencySummary?.status ?? null,
        syncLogId: report.price.syncLogSummary?.id ?? null,
        syncLogStatus: report.price.syncLogSummary?.status ?? null,
        evidence: report.price.completionEvidence,
        blockers: [],
        warnings: report.price.readDiagnostic ? ['CAME_LIFECYCLE_PRICE_READ_WARNING'] : [],
      },
      stock: {
        productCode: report.stock.derivativeProductCode,
        status: stageStatuses.stock,
        depositId: report.stock.depositId,
        expectedQuantity: report.stock.expectedMovement.quantidade,
        quantidadeFisica: readNumberField(stockItem, 'quantidadeFisica') ?? null,
        quantidadeDisponivelVenda: readNumberField(stockItem, 'quantidadeDisponivelVenda') ?? null,
        movementId:
          readNumberField(movementItem, 'id') ??
          readNumberField(movementItem, 'codigo') ??
          readStringField(movementItem, 'id') ??
          null,
        tipo: report.stock.expectedMovement.tipo,
        tipoOperacao: report.stock.expectedMovement.tipoOperacao,
        origemMovimento: report.stock.expectedMovement.origemMovimento,
        stockProviderPath: report.stock.stockRead.providerPath,
        movementProviderPath: report.stock.movementsRead.providerPath,
        stockReadSummary: report.stock.stockRead.responseSummary,
        movementReadSummary: report.stock.movementsRead.responseSummary,
        idempotencyKey: report.stock.idempotencyKey,
        idempotencyStatus: report.stock.idempotencySummary?.status ?? null,
        syncLogId: report.stock.syncLogSummary?.id ?? null,
        syncLogStatus: report.stock.syncLogSummary?.status ?? null,
        legacyUncertainAttempt: {
          idempotencyKey: report.legacyUncertainStockAttempt.idempotencyKey,
          status: report.legacyUncertainStockAttempt.preservedStatus,
          syncLogId: report.legacyUncertainStockAttempt.syncLogSummary?.id ?? null,
          syncLogStatus: report.legacyUncertainStockAttempt.syncLogSummary?.status ?? null,
          warning: report.legacyUncertainStockAttempt.warning,
          localResolution: report.legacyUncertainStockAttempt.localResolution,
        },
        evidence: report.stock.completionEvidence,
        blockers: [],
        warnings: [
          ...(report.stock.stockRead.diagnostic ? ['CAME_LIFECYCLE_STOCK_READ_WARNING'] : []),
          ...(report.stock.movementsRead.diagnostic
            ? ['CAME_LIFECYCLE_STOCK_MOVEMENTS_READ_WARNING']
            : []),
          ...(report.legacyUncertainStockAttempt.warning
            ? [report.legacyUncertainStockAttempt.warning]
            : []),
        ],
      },
      image: {
        target: 'DERIVATIVE',
        parentProductCode: report.image.parentProductCode,
        derivativeProductCode: report.image.derivativeProductCode,
        status: stageStatuses.image,
        found: report.image.verification.found,
        linked: report.image.verification.linked,
        midiaId:
          readNumberField(imageItem, 'midia') ??
          readNumberField(imageItem, 'midiaId') ??
          readStringField(imageItem, 'midia') ??
          null,
        arquivo:
          readStringField(imageItem, 'nome') ??
          readStringField(imageItem, 'arquivo') ??
          readStringField(imageItem, 'nomeArquivo') ??
          null,
        principal: readBooleanField(imageItem, 'principal') ?? null,
        uploadProviderPath: report.image.uploadProviderPath,
        relationProviderPath: report.image.relationProviderPath,
        verificationProviderPath: report.image.verification.providerPath,
        idempotencyKey: report.image.idempotencyKey,
        idempotencyStatus: report.image.idempotencySummary?.status ?? null,
        syncLogId: report.image.syncLogSummary?.id ?? null,
        syncLogStatus: report.image.syncLogSummary?.status ?? null,
        evidence: report.image.completionEvidence,
        blockers: [],
        warnings: [],
      },
      flags: report.finalFlags,
      allowlists: {
        cameParentProductAllowedCodes: this.config.cameParentProductAllowedCodes,
        cameProductDerivativeAllowedCodes: this.config.cameProductDerivativeAllowedCodes,
        camePriceAllowedDerivativeCodes: this.config.camePriceAllowedDerivativeCodes,
        cameStockMovementAllowedDerivativeCodes:
          this.config.cameStockMovementAllowedDerivativeCodes,
        cameStockMovementAllowedDepositIds: this.config.cameStockMovementAllowedDepositIds,
        cameStockMovementAllowedOriginMovements:
          this.config.cameStockMovementAllowedOriginMovements,
        cameImageAllowedDerivativeCodes: this.config.cameImageAllowedDerivativeCodes,
        cameImageAllowedParentCodes: this.config.cameImageAllowedParentCodes,
      },
      idempotency: {
        parentProduct: {
          key: report.parentProduct.idempotencyKey,
          status: report.parentProduct.idempotencySummary?.status ?? null,
        },
        productDerivative: {
          key: report.productDerivative.idempotencyKey,
          status: report.productDerivative.idempotencySummary?.status ?? null,
        },
        price: {
          key: report.price.idempotencyKey,
          status: report.price.idempotencySummary?.status ?? null,
        },
        stock: {
          key: report.stock.idempotencyKey,
          status: report.stock.idempotencySummary?.status ?? null,
        },
        image: {
          key: report.image.idempotencyKey,
          status: report.image.idempotencySummary?.status ?? null,
        },
        legacyStockAttempt: {
          key: report.legacyUncertainStockAttempt.idempotencyKey,
          status: report.legacyUncertainStockAttempt.preservedStatus,
        },
      },
      syncLogs: {
        parentProduct: report.parentProduct.syncLogSummary,
        productDerivative: report.productDerivative.syncLogSummary,
        price: report.price.syncLogSummary,
        stock: report.stock.syncLogSummary,
        image: report.image.syncLogSummary,
        legacyStockAttempt: report.legacyUncertainStockAttempt.syncLogSummary,
      },
      readiness: {
        parentProductCompleted: stageStatuses.parentProduct.startsWith('COMPLETED'),
        productDerivativeCompleted: stageStatuses.productDerivative.startsWith('COMPLETED'),
        priceCompleted: stageStatuses.price.startsWith('COMPLETED'),
        stockCompleted: stageStatuses.stock.startsWith('COMPLETED'),
        imageCompleted: stageStatuses.image.startsWith('COMPLETED'),
        allRealFlagsDisabled,
      },
      guardStatus: report.guardStatus,
      history: {
        legacyUncertainStockAttempt: report.legacyUncertainStockAttempt,
      },
      securityPosture: {
        readOnlyEndpoint: true,
        providerWritesExecutedByThisEndpoint: false,
        allRealFlagsDisabled,
        executeEndpointsExpectedToBlock: true,
        signedUrlsOmitted: true,
      },
      blockers: [],
      warnings,
      providerReadWarnings,
      overallStatus,
      nextRecommendedAction:
        'Piloto CAME concluido. Nao executar novamente para este produto. Proximo passo: selecionar novo produto ou preparar generalizacao controlada.',
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  async getCameImageReadiness(blingProductId: string, input: CameImagePreflightInput = {}) {
    const account = await this.findCameAccount();
    const targetScope = input.confirmedTargetScope ?? 'DERIVATIVE';
    const maxImages = clampPositiveInt(input.maxImages ?? this.config.cameImageMaxImages, 1, 5);
    const confirmedLocalMapping =
      blingProductId === CAME_PILOT_BLING_PRODUCT_ID
        ? null
        : await this.findConfirmedCameCandidateMapping(CAME_ACCOUNT_ID, blingProductId);
    const mappingMetadata = isRecord(confirmedLocalMapping?.metadata)
      ? confirmedLocalMapping.metadata
      : {};
    const confirmedMapping = readRecordField(mappingMetadata, 'mapping') ?? {};
    const parentProductCode =
      readStringField(confirmedMapping, 'parentProductCode') ?? CAME_PILOT_PARENT_PRODUCT_CODE;
    const derivativeProductCode =
      readStringField(confirmedMapping, 'derivativeProductCode') ??
      CAME_PILOT_DERIVATIVE_PRODUCT_CODE;
    const mediaRelationPath = CAME_IMAGE_DERIVATIVE_MEDIA_PROVIDER_PATH.replace(
      '{codigoProduto}',
      parentProductCode,
    ).replace('{codigo}', derivativeProductCode);
    const parentMediaPath = CAME_IMAGE_PARENT_MEDIA_PROVIDER_PATH.replace(
      '{codigoProduto}',
      parentProductCode,
    );

    const [parentVerification, derivativeVerification, rawProduct] = await Promise.all([
      this.preflightParentProductRead(parentProductCode),
      this.readProductDerivativeVerification(
        parentProductCode,
        derivativeProductCode,
      ),
      this.blingProducts.getProductById(CAME_ACCOUNT_ID, blingProductId),
    ]);

    const rawImages = extractRawImages(rawProduct);
    const imagePlan = this.buildCameImagePlan(rawProduct, rawImages, maxImages, {
      parentProductCode,
      derivativeProductCode,
    });
    const selectedImage = imagePlan.selectedImages.at(0);
    const derivativeAllowed = this.config.cameImageAllowedDerivativeCodes.includes(
      derivativeProductCode,
    );
    const parentAllowed = this.config.cameImageAllowedParentCodes.includes(parentProductCode);
    const targetAllowed = targetScope === 'DERIVATIVE' ? derivativeAllowed : parentAllowed;
    const targetConfirmed =
      (input.confirmTargetScope === true || input.confirmDerivativeProductCode === true) &&
      (input.confirmedTargetScope === undefined || input.confirmedTargetScope === targetScope) &&
      (targetScope === 'DERIVATIVE'
        ? input.confirmedDerivativeProductCode === derivativeProductCode
        : input.confirmedParentProductCode === parentProductCode);

    const selectedImageCanonicalKey = selectedImage?.canonicalKey ?? null;
    const idempotencyKey = selectedImageCanonicalKey
      ? `${CAME_IMAGE_UPLOAD_SCOPE}:${CAME_ACCOUNT_ID}:${blingProductId}:${parentProductCode}:${derivativeProductCode}:${selectedImageCanonicalKey}`
      : null;
    const existingImageIdempotency = idempotencyKey
      ? await this.database.idempotencyKey.findUnique({
          where: {
            accountId_scope_key: {
              accountId: CAME_ACCOUNT_ID,
              scope: CAME_IMAGE_UPLOAD_SCOPE,
              key: idempotencyKey,
            },
          },
        })
      : null;

    const blockers = Array.from(
      new Set([
        ...(parentVerification.found ? [] : ['CAME_IMAGE_PARENT_PRODUCT_NOT_FOUND']),
        ...(derivativeVerification.found ? [] : ['CAME_IMAGE_PRODUCT_DERIVATIVE_NOT_FOUND']),
        ...(rawImages.length === 0 ? ['CAME_IMAGE_NO_SOURCE_IMAGES_FOUND'] : []),
        ...(imagePlan.validImages.length === 0 ? ['CAME_IMAGE_NO_VALID_CANDIDATES'] : []),
        ...(targetScope === 'DERIVATIVE' ? [] : ['CAME_IMAGE_TARGET_SCOPE_NOT_CONFIRMED']),
        ...(!targetConfirmed ? ['CAME_IMAGE_TARGET_SCOPE_CONFIRMATION_REQUIRED'] : []),
        ...(!targetAllowed
          ? [
              targetScope === 'DERIVATIVE'
                ? 'CAME_IMAGE_DERIVATIVE_CODE_NOT_ALLOWED'
                : 'CAME_IMAGE_PARENT_CODE_NOT_ALLOWED',
            ]
          : []),
        ...(existingImageIdempotency?.status === 'COMPLETED'
          ? ['CAME_IMAGE_ALREADY_UPLOADED_OR_LINKED']
          : []),
      ]),
    );

    return {
      readinessType: 'CAME_IMAGE_READINESS',
      blingProductId,
      sourceBlingAccountId: CAME_ACCOUNT_ID,
      parentProduct: {
        code: parentProductCode,
        found: parentVerification.found,
        providerPath: parentVerification.providerPath,
      },
      productDerivative: {
        code: derivativeProductCode,
        found: derivativeVerification.found,
        providerPath: derivativeVerification.providerPath,
      },
      openApiContract: {
        confirmed: true,
        mediaListProviderPath: CAME_IMAGE_MEDIA_LIST_PROVIDER_PATH,
        mediaUploadProviderPath: CAME_IMAGE_MEDIA_UPLOAD_PROVIDER_PATH,
        derivativeMediaProviderPath: mediaRelationPath,
        parentMediaProviderPath: parentMediaPath,
        uploadFormat: 'IMAGE_UPLOAD_REQUIRES_BASE64_OR_MULTIPART',
        relationFormat: 'RELATE_UPLOADED_MEDIA_ID_TO_DERIVATIVE',
      },
      target: {
        recommendedScope: 'DERIVATIVE',
        selectedScope: targetScope,
        source: 'OPENAPI_DERIVATIVE_MEDIA_RELATION_DOCUMENTED',
        confirmed: targetConfirmed,
        allowlisted: targetAllowed,
      },
      sourceImages: {
        source: 'BLING_PRODUCT_READ_ONLY',
        rawCount: rawImages.length,
        rawProductKeys: rawKeys(rawProduct),
      },
      imagePlan,
      requestPreview: {
        upload: {
          method: 'POST',
          providerPath: CAME_IMAGE_MEDIA_UPLOAD_PROVIDER_PATH,
          resolvedProviderUrlPreview: buildResolvedProviderUrlPreview(
            account?.magazordBaseUrl,
            CAME_IMAGE_MEDIA_UPLOAD_PROVIDER_PATH,
          ),
          contentType: 'application/json or multipart/form-data',
          bodyTopLevelKeys: ['tipo', 'plataforma', 'tipoMidia', 'midiaFile', 'nomeArquivo'],
          binaryIncludedInPreview: false,
          retryEnabled: false,
        },
        relation: {
          method: 'POST',
          providerPath: mediaRelationPath,
          resolvedProviderUrlPreview: buildResolvedProviderUrlPreview(
            account?.magazordBaseUrl,
            mediaRelationPath,
          ),
          bodyTopLevelKeys: ['midiaId'],
          retryEnabled: false,
        },
      },
      payloadPreview:
        selectedImage && selectedImageCanonicalKey
          ? {
              upload: {
                tipo: 6,
                plataforma: 1,
                tipoMidia: 1,
                midiaFile: '[BINARY_OR_BASE64_OMITTED_IN_READINESS]',
                nomeArquivo: selectedImage.filename,
              },
              relation: {
                midiaId: ['[MEDIA_ID_RETURNED_BY_FUTURE_UPLOAD]'],
              },
            }
          : null,
      idempotencyPreview: {
        scope: CAME_IMAGE_UPLOAD_SCOPE,
        key: idempotencyKey,
        existingExecutionFound: Boolean(existingImageIdempotency),
        status: existingImageIdempotency?.status ?? null,
        wouldUseForFutureRealExecution: true,
      },
      flags: {
        cameImageRealEnabled: this.config.cameImageRealEnabled,
        cameImageAllowedDerivativeCodes: this.config.cameImageAllowedDerivativeCodes,
        cameImageAllowedParentCodes: this.config.cameImageAllowedParentCodes,
        cameImageMaxImages: this.config.cameImageMaxImages,
        cameImageValidateHeadEnabled: this.config.cameImageValidateHeadEnabled,
      },
      blockers,
      warnings: Array.from(
        new Set([
          'CAME_IMAGE_READINESS_READ_ONLY',
          'CAME_IMAGE_BINARY_NOT_FETCHED_READINESS_ONLY',
          ...(!this.config.cameImageValidateHeadEnabled
            ? ['CAME_IMAGE_HEAD_VALIDATION_SKIPPED_BY_CONFIG']
            : []),
          ...imagePlan.warnings,
        ]),
      ),
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  async getCameImageSourceDiagnostic(blingProductId: string) {
    const rawProduct = await this.blingProducts.getProductById(CAME_ACCOUNT_ID, blingProductId);
    const rawImages = extractRawImages(rawProduct);
    const imageRelatedKeys = collectImageRelatedKeys(rawProduct);
    return {
      diagnosticType: 'CAME_IMAGE_SOURCE_DIAGNOSTIC',
      blingProductId,
      source: 'BLING_PRODUCT_READ_ONLY',
      rawProductKeys: rawKeys(rawProduct),
      imageRelatedKeys,
      extractedRawImageCount: rawImages.length,
      extractedRawImagePreviews: rawImages.map((rawImage, index) =>
        summarizeRawBlingImageCandidate(rawImage, index),
      ),
      explanation:
        rawImages.length > 0
          ? 'Bling API usada pelo middleware ja expoe imagem(ns) candidata(s).'
          : 'Bling API usada pelo middleware ainda nao expoe imagens nos campos conhecidos; pode exigir refresh/cache/sync do Bling ou outro endpoint read-only.',
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  async getCameImageVerification(blingProductId: string) {
    const idempotencyKey = await this.resolveCurrentCameImageIdempotencyKey(blingProductId);
    const [read, idempotency, syncLog] = await Promise.all([
      this.safeReadCameDerivativeMedia(),
      idempotencyKey ? this.findCameImageUploadIdempotencyKey(idempotencyKey) : null,
      idempotencyKey
        ? this.findLatestCameExecutionSyncLog(CAME_IMAGE_UPLOAD_SCOPE, idempotencyKey)
        : null,
    ]);

    return {
      verificationType: 'CAME_IMAGE_VERIFICATION',
      blingProductId,
      parentProductCode: CAME_PILOT_PARENT_PRODUCT_CODE,
      derivativeProductCode: CAME_PILOT_DERIVATIVE_PRODUCT_CODE,
      verificationMethod: 'PROVIDER_READ_ONLY',
      found: read.found,
      linked: read.found,
      providerPath: read.providerPath,
      statusCode: read.statusCode,
      responseSummary: read.responseSummary,
      rawKeys: read.rawKeys,
      idempotencyKey,
      idempotencySummary: summarizeCameLocalIdempotency(idempotency),
      syncLogSummary: summarizeCameLocalSyncLog(syncLog),
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  async executeCameImageRealControlled(blingProductId: string, input: CameImagePreflightInput) {
    const preflight = await this.getCameImageReadiness(blingProductId, {
      ...input,
      maxImages: 1,
    });
    const parentProductCode = preflight.parentProduct.code;
    const derivativeProductCode = preflight.productDerivative.code;
    const idempotencyKey = preflight.idempotencyPreview.key;
    const existingIdempotency = idempotencyKey
      ? await this.findCameImageUploadIdempotencyKey(idempotencyKey)
      : null;
    const blockers = Array.from(
      new Set([
        ...preflight.blockers,
        ...(this.config.cameImageRealEnabled ? [] : ['CAME_IMAGE_REAL_DISABLED']),
        ...(input.confirmationPhrase === CAME_IMAGE_CONFIRMATION_PHRASE
          ? []
          : ['CAME_IMAGE_CONFIRMATION_PHRASE_REQUIRED']),
        ...(preflight.imagePlan.selectedImages.length === 1
          ? []
          : ['CAME_IMAGE_SELECTED_IMAGE_COUNT_NOT_ONE']),
        ...(existingIdempotency?.status === 'COMPLETED'
          ? ['CAME_IMAGE_ALREADY_UPLOADED_OR_LINKED']
          : []),
        ...(existingIdempotency?.status === 'FAILED' &&
        hasUncertainResultMetadata(existingIdempotency)
          ? ['CAME_IMAGE_PREVIOUS_UNCERTAIN_RESULT_REQUIRES_MANUAL_VERIFICATION']
          : []),
        ...(existingIdempotency?.status === 'FAILED' &&
        hasPartialImageUploadMetadata(existingIdempotency)
          ? ['CAME_IMAGE_UPLOAD_COMPLETED_RELATION_FAILED']
          : []),
      ]),
    );

    if (blockers.length > 0 || !idempotencyKey) {
      return {
        executionBlocked: true,
        blockers,
        warnings: preflight.warnings,
        preflight,
        idempotencyPreview: preflight.idempotencyPreview,
        requestPreview: preflight.requestPreview,
        payloadPreview: preflight.payloadPreview,
        antiAccidentalWrite: {
          providerWritesPerformed: false,
          writesPerformed: false,
          blockedBeforeProviderCall: true,
          realEnabled: this.config.cameImageRealEnabled,
        },
        writesPerformed: false,
        providerWritesPerformed: false,
      };
    }

    const idempotencyRecord = await this.database.idempotencyKey.upsert({
      where: {
        accountId_scope_key: {
          accountId: CAME_ACCOUNT_ID,
          scope: CAME_IMAGE_UPLOAD_SCOPE,
          key: idempotencyKey,
        },
      },
      update: {
        status: 'LOCKED',
        lockedAt: new Date(),
        metadata: toOptionalPrismaJson({
          overallStatus: 'LOCKED_BEFORE_IMAGE_UPLOAD',
          parentProductCode,
          derivativeProductCode,
          selectedImage: preflight.imagePlan.selectedImages.at(0),
        }),
      },
      create: {
        accountId: CAME_ACCOUNT_ID,
        scope: CAME_IMAGE_UPLOAD_SCOPE,
        key: idempotencyKey,
        entity: CAME_IMAGE_UPLOAD_SCOPE,
        entityId: idempotencyKey,
        status: 'LOCKED',
        lockedAt: new Date(),
        metadata: toOptionalPrismaJson({
          overallStatus: 'LOCKED_BEFORE_IMAGE_UPLOAD',
          parentProductCode,
          derivativeProductCode,
          selectedImage: preflight.imagePlan.selectedImages.at(0),
        }),
      },
    });

    let providerWritesPerformed = false;
    let uploadResult: Awaited<ReturnType<MagazordProductsClient['uploadMedia']>> | null = null;
    let relationResult: Awaited<
      ReturnType<MagazordProductsClient['relateDerivativeMedia']>
    > | null = null;
    let midiaId: number | string | null = null;

    try {
      const rawProduct = await this.blingProducts.getProductById(CAME_ACCOUNT_ID, blingProductId);
      const executionCandidate = this.buildCameImageExecutionCandidate(rawProduct, {
        parentProductCode,
        derivativeProductCode,
      });
      const downloaded = await downloadImageSourceForCame(executionCandidate.sourceUrl);
      const uploadPayload = {
        tipo: 6,
        plataforma: 1,
        tipoMidia: 1,
        midiaFile: downloaded.base64,
        nomeArquivo: executionCandidate.filename,
      };

      uploadResult = await this.magazordProducts.uploadMedia(CAME_ACCOUNT_ID, uploadPayload, {
        retryEnabled: false,
      });
      providerWritesPerformed = true;
      midiaId = extractProviderMediaId(uploadResult.response);

      await this.database.idempotencyKey.update({
        where: { id: idempotencyRecord.id },
        data: {
          metadata: toOptionalPrismaJson({
            overallStatus: 'UPLOAD_COMPLETED_RELATION_PENDING',
            upload: {
              status: 'SUCCESS',
              providerPath: uploadResult.providerPath,
              providerWritesPerformed: true,
              providerStatusCode: uploadResult.statusCode,
              requestId: uploadResult.requestId,
              durationMs: uploadResult.durationMs,
              midiaId,
              responseSummary: summarizeProviderMediaResponse(uploadResult.response),
            },
            relation: { status: 'PENDING' },
          }),
        },
      });

      if (!midiaId) {
        throw new ValidationDomainError('Magazord media upload did not return a media id', {
          code: 'CAME_IMAGE_UPLOAD_RESPONSE_WITHOUT_MEDIA_ID',
          responseSummary: summarizeProviderMediaResponse(uploadResult.response),
        });
      }

      relationResult = await this.magazordProducts.relateDerivativeMedia(
        CAME_ACCOUNT_ID,
        parentProductCode,
        derivativeProductCode,
        { midiaId: [normalizeProviderMediaIdForRelation(midiaId)] },
        { retryEnabled: false },
      );
      providerWritesPerformed = true;

      await this.database.idempotencyKey.update({
        where: { id: idempotencyRecord.id },
        data: {
          status: 'COMPLETED',
          completedAt: new Date(),
          metadata: toOptionalPrismaJson({
            overallStatus: 'COMPLETED',
            parentProductCode,
            derivativeProductCode,
            selectedImage: preflight.imagePlan.selectedImages.at(0),
            upload: {
              status: 'SUCCESS',
              providerPath: uploadResult.providerPath,
              providerWritesPerformed: true,
              providerStatusCode: uploadResult.statusCode,
              requestId: uploadResult.requestId,
              durationMs: uploadResult.durationMs,
              midiaId,
              responseSummary: summarizeProviderMediaResponse(uploadResult.response),
            },
            relation: {
              status: 'SUCCESS',
              providerPath: relationResult.providerPath,
              providerWritesPerformed: true,
              providerStatusCode: relationResult.statusCode,
              requestId: relationResult.requestId,
              durationMs: relationResult.durationMs,
              responseSummary: sanitizeJsonForDiagnostics(relationResult.response),
            },
            providerWritesPerformed: true,
            manualVerificationRequired: false,
          }),
        },
      });

      const syncLog = await this.database.syncLog.create({
        data: {
          accountId: CAME_ACCOUNT_ID,
          entity: CAME_IMAGE_UPLOAD_SCOPE,
          entityId: idempotencyKey,
          action: 'CAME_IMAGE_UPLOAD_AND_LINK_REAL_CONTROLLED',
          direction: 'BLING_TO_MAGAZORD',
          status: 'SUCCESS',
          message: 'CAME image uploaded and linked to product derivative',
          requestPayload: toOptionalPrismaJson({
            uploadProviderPath: uploadResult.providerPath,
            relationProviderPath: relationResult.providerPath,
            parentProductCode,
            derivativeProductCode,
            fileName: executionCandidate.filename,
          }),
          responsePayload: toOptionalPrismaJson({
            upload: summarizeProviderMediaResponse(uploadResult.response),
            relation: sanitizeJsonForDiagnostics(relationResult.response),
            midiaId,
          }),
          requestId: relationResult.requestId,
          retryable: false,
        },
      });

      return {
        executionBlocked: false,
        productImageCreationStatus: 'UPLOADED_AND_LINKED_BY_PROVIDER',
        uploadResult: {
          providerPath: uploadResult.providerPath,
          statusCode: uploadResult.statusCode,
          requestId: uploadResult.requestId,
          durationMs: uploadResult.durationMs,
          responseSummary: summarizeProviderMediaResponse(uploadResult.response),
        },
        relationResult: {
          providerPath: relationResult.providerPath,
          statusCode: relationResult.statusCode,
          requestId: relationResult.requestId,
          durationMs: relationResult.durationMs,
          responseSummary: sanitizeJsonForDiagnostics(relationResult.response),
        },
        midiaId,
        idempotencyKey,
        idempotencyStatus: 'COMPLETED',
        syncLogSummary: {
          id: syncLog.id,
          status: syncLog.status,
          action: syncLog.action,
          requestId: syncLog.requestId,
        },
        writesPerformed: true,
        providerWritesPerformed,
        providerWriteCount: 2,
        nextRecommendedAction:
          'Desligar CAME_IMAGE_REAL_ENABLED=false e verificar a midia vinculada por leitura.',
      };
    } catch (error) {
      const partialUploadCompleted = uploadResult !== null;
      const uncertain = isAmbiguousProviderError(error);
      const errorCode = partialUploadCompleted
        ? 'CAME_IMAGE_UPLOAD_COMPLETED_RELATION_FAILED'
        : uncertain
          ? 'CAME_IMAGE_UPLOAD_PROVIDER_UNCERTAIN_RESULT'
          : 'CAME_IMAGE_UPLOAD_OR_RELATION_PROVIDER_ERROR';

      await this.database.idempotencyKey.update({
        where: { id: idempotencyRecord.id },
        data: {
          status: 'FAILED',
          metadata: toOptionalPrismaJson({
            overallStatus: errorCode,
            parentProductCode,
            derivativeProductCode,
            upload: uploadResult
              ? {
                  status: 'SUCCESS',
                  providerPath: uploadResult.providerPath,
                  providerWritesPerformed: true,
                  providerStatusCode: uploadResult.statusCode,
                  requestId: uploadResult.requestId,
                  durationMs: uploadResult.durationMs,
                  midiaId,
                  responseSummary: summarizeProviderMediaResponse(uploadResult.response),
                }
              : {
                  status: uncertain ? 'UNCERTAIN' : 'FAILED',
                  providerPath: CAME_IMAGE_MEDIA_UPLOAD_PROVIDER_PATH,
                  providerWritesPerformed,
                },
            relation: relationResult
              ? {
                  status: 'SUCCESS',
                  providerPath: relationResult.providerPath,
                  providerWritesPerformed: true,
                  providerStatusCode: relationResult.statusCode,
                  requestId: relationResult.requestId,
                  durationMs: relationResult.durationMs,
                }
              : {
                  status: partialUploadCompleted ? (uncertain ? 'UNCERTAIN' : 'FAILED') : 'SKIPPED',
                  providerPath: CAME_IMAGE_DERIVATIVE_MEDIA_PROVIDER_PATH.replace(
                    '{codigoProduto}',
                    parentProductCode,
                  ).replace('{codigo}', derivativeProductCode),
                  providerWritesPerformed: partialUploadCompleted,
                },
            providerWritesPerformed,
            uncertainResult: uncertain,
            manualVerificationRequired: uncertain || partialUploadCompleted,
            errorCode,
            errorMessage: error instanceof Error ? error.message : 'Unknown image execution error',
            errorDetails:
              error instanceof ApplicationError
                ? sanitizeJsonForDiagnostics(error.details)
                : sanitizeJsonForDiagnostics(error),
          }),
        },
      });

      const syncLog = await this.database.syncLog.create({
        data: {
          accountId: CAME_ACCOUNT_ID,
          entity: CAME_IMAGE_UPLOAD_SCOPE,
          entityId: idempotencyKey,
          action: 'CAME_IMAGE_UPLOAD_AND_LINK_REAL_CONTROLLED',
          direction: 'BLING_TO_MAGAZORD',
          status: 'ERROR',
          message: error instanceof Error ? error.message : 'CAME image upload/link failed',
          requestPayload: toOptionalPrismaJson({
            uploadProviderPath: CAME_IMAGE_MEDIA_UPLOAD_PROVIDER_PATH,
            relationProviderPath: CAME_IMAGE_DERIVATIVE_MEDIA_PROVIDER_PATH.replace(
              '{codigoProduto}',
              parentProductCode,
            ).replace('{codigo}', derivativeProductCode),
            parentProductCode,
            derivativeProductCode,
          }),
          responsePayload: toOptionalPrismaJson({
            upload: uploadResult ? summarizeProviderMediaResponse(uploadResult.response) : null,
            relation: relationResult ? sanitizeJsonForDiagnostics(relationResult.response) : null,
            midiaId,
            manualVerificationRequired: uncertain || partialUploadCompleted,
          }),
          errorCode,
          errorStack: error instanceof Error ? error.stack : undefined,
          retryable: false,
        },
      });

      return {
        executionBlocked: false,
        productImageCreationStatus: errorCode,
        uploadResult: uploadResult
          ? {
              providerPath: uploadResult.providerPath,
              statusCode: uploadResult.statusCode,
              requestId: uploadResult.requestId,
              responseSummary: summarizeProviderMediaResponse(uploadResult.response),
            }
          : null,
        relationResult: relationResult
          ? {
              providerPath: relationResult.providerPath,
              statusCode: relationResult.statusCode,
              requestId: relationResult.requestId,
              responseSummary: sanitizeJsonForDiagnostics(relationResult.response),
            }
          : null,
        midiaId,
        idempotencyKey,
        idempotencyStatus: 'FAILED',
        syncLogSummary: {
          id: syncLog.id,
          status: syncLog.status,
          errorCode: syncLog.errorCode,
        },
        manualVerificationRequired: uncertain || partialUploadCompleted,
        writesPerformed: true,
        providerWritesPerformed,
        providerWriteCount: providerWritesPerformed ? (partialUploadCompleted ? 1 : 0) : 0,
      };
    }
  }

  private buildCameImagePlan(
    rawProduct: unknown,
    rawImages: unknown[],
    maxImages: number,
    target: {
      parentProductCode: string;
      derivativeProductCode: string;
    } = {
      parentProductCode: CAME_PILOT_PARENT_PRODUCT_CODE,
      derivativeProductCode: CAME_PILOT_DERIVATIVE_PRODUCT_CODE,
    },
  ) {
    const canonicalProduct = buildFallbackCanonicalProduct(CAME_ACCOUNT_ID, rawProduct);
    const mapped = rawImages.map((rawImage, index) => {
      try {
        const result = this.blingImageMapper.mapImage(
          CAME_ACCOUNT_ID,
          {
            parentExternalId: canonicalProduct.externalId,
            parentSku: canonicalProduct.sku,
            variationSku: target.derivativeProductCode,
          },
          rawImage,
          index,
        );
        const privateNetworkBlocker = isPrivateNetworkImageUrl(result.image.normalizedUrl)
          ? 'CAME_IMAGE_URL_PRIVATE_NETWORK_BLOCKED'
          : null;
        const contentTypeBlocker =
          result.image.mimeType &&
          !['image/jpeg', 'image/png', 'image/webp'].includes(result.image.mimeType)
            ? 'CAME_IMAGE_UNSUPPORTED_CONTENT_TYPE'
            : null;
        const blockers = [privateNetworkBlocker, contentTypeBlocker].filter(Boolean) as string[];
        const canonicalUrl = canonicalizeImageUrlForIdempotency(result.image.normalizedUrl);
        return {
          source: 'BLING',
          urlPreview: sanitizeImageUrlForLogs(result.image.normalizedUrl),
          canonicalUrlPreview: sanitizeImageUrlForLogs(canonicalUrl),
          filename: buildCameImageFilename(
            result.image.normalizedUrl,
            target.derivativeProductCode,
            result.image.fileExtension,
          ),
          mimeType: result.image.mimeType ?? null,
          width: result.image.width ?? null,
          height: result.image.height ?? null,
          order: result.image.position,
          isMain: result.image.isPrimary,
          canonicalKey: calculateImageSourceHash({
            target: 'DERIVATIVE',
            parentProductCode: target.parentProductCode,
            derivativeProductCode: target.derivativeProductCode,
            canonicalUrl,
            position: result.image.position,
          }).slice(0, 24),
          blockers,
          warnings: result.warnings,
        };
      } catch (error) {
        return {
          source: 'BLING',
          urlPreview: null,
          canonicalUrlPreview: null,
          filename: null,
          mimeType: null,
          width: null,
          height: null,
          order: index,
          isMain: false,
          canonicalKey: null,
          blockers: ['CAME_IMAGE_URL_INVALID'],
          warnings: [error instanceof Error ? error.message : 'Invalid image candidate'],
        };
      }
    });
    const seen = new Set<string>();
    const deduped = mapped.map((candidate) => {
      if (!candidate.canonicalUrlPreview) return candidate;
      if (seen.has(candidate.canonicalUrlPreview)) {
        return {
          ...candidate,
          blockers: [...candidate.blockers, 'CAME_IMAGE_DUPLICATE_SOURCE_URL'],
        };
      }
      seen.add(candidate.canonicalUrlPreview);
      return candidate;
    });
    const validImages = deduped
      .filter((candidate) => candidate.blockers.length === 0)
      .sort((a, b) => Number(b.isMain) - Number(a.isMain) || a.order - b.order);
    const selectedImages = validImages.slice(0, maxImages).map((candidate, index) => ({
      ...candidate,
      order: index,
      isMain: index === 0,
    }));
    return {
      maxImages,
      validImages,
      selectedImages,
      ignoredImages: deduped.filter((candidate) => candidate.blockers.length > 0),
      warnings: Array.from(new Set(deduped.flatMap((candidate) => candidate.warnings))),
    };
  }

  private buildCameImageExecutionCandidate(
    rawProduct: unknown,
    target: {
      parentProductCode: string;
      derivativeProductCode: string;
    } = {
      parentProductCode: CAME_PILOT_PARENT_PRODUCT_CODE,
      derivativeProductCode: CAME_PILOT_DERIVATIVE_PRODUCT_CODE,
    },
  ) {
    const rawImages = extractRawImages(rawProduct);
    const canonicalProduct = buildFallbackCanonicalProduct(CAME_ACCOUNT_ID, rawProduct);
    const candidates = rawImages
      .map((rawImage, index) => {
        const result = this.blingImageMapper.mapImage(
          CAME_ACCOUNT_ID,
          {
            parentExternalId: canonicalProduct.externalId,
            parentSku: canonicalProduct.sku,
            variationSku: target.derivativeProductCode,
          },
          rawImage,
          index,
        );
        const canonicalUrl = canonicalizeImageUrlForIdempotency(result.image.normalizedUrl);
        return {
          sourceUrl: result.image.normalizedUrl,
          canonicalUrl,
          filename: buildCameImageFilename(
            result.image.normalizedUrl,
            target.derivativeProductCode,
            result.image.fileExtension,
          ),
          position: result.image.position,
          isPrimary: result.image.isPrimary,
          privateNetwork: isPrivateNetworkImageUrl(result.image.normalizedUrl),
          unsupportedType:
            result.image.mimeType &&
            !['image/jpeg', 'image/png', 'image/webp'].includes(result.image.mimeType),
        };
      })
      .filter((candidate) => !candidate.privateNetwork && !candidate.unsupportedType)
      .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.position - b.position);

    const selected = candidates.at(0);
    if (!selected) {
      throw new ValidationDomainError('No valid CAME image candidate available for execution', {
        code: 'CAME_IMAGE_NO_VALID_CANDIDATES',
      });
    }
    return selected;
  }

  private async findCameImageUploadIdempotencyKey(idempotencyKey: string) {
    return await this.database.idempotencyKey.findUnique({
      where: {
        accountId_scope_key: {
          accountId: CAME_ACCOUNT_ID,
          scope: CAME_IMAGE_UPLOAD_SCOPE,
          key: idempotencyKey,
        },
      },
    });
  }

  private async resolveCurrentCameImageIdempotencyKey(blingProductId: string) {
    try {
      const readiness = await this.getCameImageReadiness(blingProductId, {
        confirmedDerivativeProductCode: CAME_PILOT_DERIVATIVE_PRODUCT_CODE,
        confirmDerivativeProductCode: true,
        maxImages: 1,
      });
      return readiness.idempotencyPreview.key;
    } catch {
      return null;
    }
  }

  private async safeReadCameDerivativeMedia() {
    const providerPath = CAME_IMAGE_DERIVATIVE_MEDIA_PROVIDER_PATH.replace(
      '{codigoProduto}',
      CAME_PILOT_PARENT_PRODUCT_CODE,
    ).replace('{codigo}', CAME_PILOT_DERIVATIVE_PRODUCT_CODE);
    try {
      const read = await this.magazordProducts.listDerivativeMedia(
        CAME_ACCOUNT_ID,
        CAME_PILOT_PARENT_PRODUCT_CODE,
        CAME_PILOT_DERIVATIVE_PRODUCT_CODE,
      );
      return {
        found: read.found,
        providerPath: read.providerPath,
        statusCode: read.statusCode,
        responseSummary: summarizeProviderMediaListResponse(read.response),
        response: sanitizeJsonForDiagnostics(read.response),
        rawKeys: rawKeys(read.response),
      };
    } catch (error) {
      return {
        found: false,
        providerPath,
        statusCode: error instanceof ApplicationError ? error.statusCode : undefined,
        responseSummary: null,
        response: null,
        rawKeys: [],
        errorCode: error instanceof ApplicationError ? error.code : 'CAME_IMAGE_MEDIA_READ_FAILED',
        errorMessage: error instanceof Error ? error.message : 'Image media read failed',
      };
    }
  }

  async getCamePriceTablesDiagnostic(blingProductId: string) {
    const plan = await this.safePostDerivativePlan(blingProductId);
    const derivativeCode = plan.productDerivative.codigoDerivacaoCandidate;
    const configuredTableId = this.config.camePriceTableId;
    const [tablesRead, tableItemsRead, currentPriceRead] = await Promise.all([
      this.safeReadCamePriceTables(),
      this.safeReadCamePriceTableItems(configuredTableId || undefined, derivativeCode),
      configuredTableId
        ? this.safeReadCurrentCamePrice(derivativeCode, configuredTableId)
        : Promise.resolve(null),
    ]);
    const candidates = extractPriceTableCandidates(
      tablesRead.response ?? tablesRead.responseSummary,
    );
    const recommendedPriceTableCandidate = pickRecommendedPriceTableCandidate(candidates);
    const blockers = Array.from(
      new Set([
        ...(candidates.length === 0 && !configuredTableId
          ? ['CAME_PRICE_TABLE_REQUIRES_OPERATOR_CONFIRMATION']
          : []),
        ...(tablesRead.diagnostic ? ['CAME_PRICE_TABLE_READ_DIAGNOSTIC'] : []),
      ]),
    );

    return {
      blingProductId,
      derivativeProductCode: derivativeCode,
      documentedEndpoints: {
        priceTables: {
          method: 'GET',
          providerPath: CAME_PRICE_TABLE_LIST_PROVIDER_PATH,
          openApiPath: '/v2/site/tabelaPreco',
        },
        priceTableItems: {
          method: 'GET',
          providerPath: CAME_PRICE_TABLE_ITEM_LIST_PROVIDER_PATH,
          openApiPath: '/v2/site/tabelaPrecoItem',
        },
        currentPrice: {
          method: 'GET',
          providerPath: CAME_PRICE_LIST_PROVIDER_PATH,
          openApiPath: '/v1/listPreco',
        },
      },
      configuredPriceTableId: configuredTableId || null,
      tablesRead,
      tableItemsRead,
      currentPriceRead,
      candidates,
      recommendedPriceTableCandidate,
      blockers,
      suggestedManualAction:
        blockers.length > 0
          ? 'Confirmar no painel Magazord qual tabelaPreco usar para vgatinho-fluflu-04.'
          : 'Validar a tabela candidata no painel antes de qualquer POST /api/v1/preco.',
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  async getCamePriceReadiness(blingProductId: string, input: CamePricePreflightInput = {}) {
    const plan = await this.safePostDerivativePlan(blingProductId);
    const account = await this.requireCameAccount();
    const derivativeCode = plan.productDerivative.codigoDerivacaoCandidate;
    const confirmedDerivativeCode = input.confirmedDerivativeProductCode;
    const confirmedPriceTableId =
      input.confirmPriceTable === true ? input.confirmedPriceTableId : null;
    const confirmedPrice =
      input.confirmPrice === true ? readNonNegativeNumber(input.confirmedPrice) : undefined;
    const targetPrice = confirmedPrice ?? readNonNegativeNumber(plan.selectedBlingProduct.price);
    const tabelaPreco = confirmedPriceTableId
      ? String(confirmedPriceTableId)
      : this.config.camePriceTableId;
    const [parentVerification, derivativeVerification, providerRead] = await Promise.all([
      this.preflightParentProductRead(plan.parentProduct.codigoPaiCandidate),
      this.readProductDerivativeVerification(
        plan.parentProduct.codigoPaiCandidate,
        plan.productDerivative.codigoDerivacaoCandidate,
      ),
      this.safeReadCurrentCamePrice(derivativeCode, tabelaPreco),
    ]);
    const priceAllowed = this.config.camePriceAllowedDerivativeCodes.includes(derivativeCode);
    const payloadPreview = [
      {
        produto: derivativeCode,
        tabelaPreco: tabelaPreco ? Number(tabelaPreco) : null,
        precoVenda: targetPrice ?? null,
      },
    ];
    const blockers = Array.from(
      new Set([
        ...(!parentVerification.found ? ['CAME_PARENT_PRODUCT_NOT_FOUND'] : []),
        ...(!derivativeVerification.found ? ['CAME_PRODUCT_DERIVATIVE_NOT_FOUND'] : []),
        ...(confirmedDerivativeCode && confirmedDerivativeCode !== derivativeCode
          ? ['CAME_PRICE_DERIVATIVE_CODE_MISMATCH']
          : []),
        ...(!tabelaPreco ? ['CAME_PRICE_TABLE_NOT_CONFIRMED'] : []),
        ...(input.confirmedPriceTableId && input.confirmPriceTable !== true
          ? ['CAME_PRICE_TABLE_CONFIRMATION_REQUIRED']
          : []),
        ...(input.confirmedPrice && input.confirmPrice !== true
          ? ['CAME_PRICE_CONFIRMATION_REQUIRED']
          : []),
        ...(targetPrice === undefined ? ['CAME_PRICE_TARGET_PRICE_INVALID'] : []),
        ...(!priceAllowed ? ['CAME_PRICE_DERIVATIVE_CODE_NOT_ALLOWED'] : []),
      ]),
    );

    return {
      blingProductId,
      parentProductCode: plan.parentProduct.codigoPaiCandidate,
      derivativeProductCode: derivativeCode,
      currentPrice: {
        bling: targetPrice ?? null,
        magazordRead: providerRead,
      },
      targetPriceCandidate: targetPrice ?? null,
      requiredPriceTable: {
        tableId: tabelaPreco || null,
        blocker: tabelaPreco ? null : 'CAME_PRICE_TABLE_NOT_CONFIRMED',
        source: confirmedPriceTableId ? 'OPERATOR_CONFIRMED_BODY' : tabelaPreco ? 'CONFIG' : null,
      },
      operatorConfirmations: {
        confirmedDerivativeProductCode: confirmedDerivativeCode ?? null,
        confirmPriceTable: input.confirmPriceTable === true,
        confirmPrice: input.confirmPrice === true,
      },
      payloadPreview,
      requestPreview: {
        method: 'POST',
        providerPath: CAME_PRICE_CREATE_PROVIDER_PATH,
        resolvedProviderUrlPreview: buildResolvedProviderUrlPreview(
          account.magazordBaseUrl,
          CAME_PRICE_CREATE_PROVIDER_PATH,
        ),
        wouldSendBody: true,
        bodyTopLevelKeys: ['[]'],
        bodyByteLength: Buffer.byteLength(JSON.stringify(payloadPreview)),
        retryEnabled: false,
      },
      readPreview: {
        method: 'GET',
        providerPath: providerRead.providerPath,
        documentedProviderPath: CAME_PRICE_LIST_PROVIDER_PATH,
      },
      idempotencyPreview: {
        key: `CAME_PRICE_UPDATE:${CAME_ACCOUNT_ID}:${blingProductId}:${derivativeCode}:${
          tabelaPreco || 'UNCONFIRMED_TABLE'
        }:${targetPrice === undefined ? 'INVALID_PRICE' : String(targetPrice)}`,
        wouldUseForFutureRealExecution: true,
      },
      realFlags: {
        camePriceRealEnabled: this.config.camePriceRealEnabled,
      },
      blockers,
      warnings: ['CAME_PRICE_READINESS_READ_ONLY'],
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  async executeCamePriceRealControlled(
    blingProductId: string,
    input: CamePricePreflightInput = {},
  ) {
    const account = await this.requireCameAccount();
    const earlyDerivativeCode =
      input.confirmedDerivativeProductCode ?? CAME_PILOT_DERIVATIVE_PRODUCT_CODE;
    const earlyPriceTableId = String(input.confirmedPriceTableId ?? this.config.camePriceTableId);
    const earlyPriceTableKey =
      earlyPriceTableId.length > 0 ? earlyPriceTableId : 'UNCONFIRMED_TABLE';
    const earlyTargetPrice =
      input.confirmPrice === true && input.confirmedPrice !== undefined
        ? Number(input.confirmedPrice)
        : 26.05;
    const earlyPayloadPreview = [
      {
        produto: earlyDerivativeCode,
        tabelaPreco: Number(earlyPriceTableId.length > 0 ? earlyPriceTableId : '0'),
        precoVenda: earlyTargetPrice,
      },
    ];
    const earlyIdempotencyKey = `CAME_PRICE_UPDATE:${CAME_ACCOUNT_ID}:${blingProductId}:${earlyDerivativeCode}:${
      earlyPriceTableKey
    }:${Number.isFinite(earlyTargetPrice) ? String(earlyTargetPrice) : 'INVALID_PRICE'}`;
    const [earlyIdempotencyRecord, earlySuccessSyncLog, earlyUncertainSyncLog] = await Promise.all([
      this.findCamePriceUpdateIdempotencyKey(earlyIdempotencyKey),
      this.findExistingCamePriceUpdateExecution(earlyIdempotencyKey),
      this.findUncertainCamePriceUpdateSyncLog(earlyIdempotencyKey),
    ]);
    const earlyAlreadyCompleted =
      earlyIdempotencyRecord?.status === 'COMPLETED' || earlySuccessSyncLog !== null;
    const earlyPreviousUncertain =
      (earlyIdempotencyRecord?.status === 'FAILED' &&
        hasUncertainResultMetadata(earlyIdempotencyRecord)) ||
      earlyUncertainSyncLog !== null;
    const earlyPayloadIntegrity = validateCamePricePayloadForReal(earlyPayloadPreview);
    const earlyExecutionBlockers = Array.from(
      new Set([
        ...earlyPayloadIntegrity.blockers,
        ...(!this.config.camePriceRealEnabled ? ['CAME_PRICE_REAL_DISABLED'] : []),
        ...(earlyAlreadyCompleted ? ['CAME_PRICE_ALREADY_UPDATED'] : []),
        ...(earlyPreviousUncertain
          ? ['CAME_PRICE_PREVIOUS_UNCERTAIN_RESULT_REQUIRES_MANUAL_VERIFICATION']
          : []),
      ]),
    );

    if (
      !this.config.camePriceRealEnabled ||
      earlyAlreadyCompleted ||
      earlyPreviousUncertain ||
      earlyPayloadIntegrity.blockers.length > 0
    ) {
      const previousAttemptSummary =
        earlyIdempotencyRecord || earlySuccessSyncLog || earlyUncertainSyncLog
          ? buildPreviousProductAttemptSummary(
              earlyIdempotencyRecord,
              earlySuccessSyncLog ?? earlyUncertainSyncLog,
            )
          : null;

      return {
        executionBlocked: true,
        blockers: earlyExecutionBlockers,
        warnings: [
          'CAME_PRICE_EXECUTE_BLOCKED_BY_LOCAL_GUARDS_BEFORE_PROVIDER_READS',
          ...(earlyAlreadyCompleted ? ['CAME_PRICE_ALREADY_UPDATED_LOCAL_EVIDENCE'] : []),
        ],
        diagnostics: {
          providerReadsSkipped: true,
          reason: 'BLOCKED_BY_FLAG_OR_LOCAL_IDEMPOTENCY',
          note: 'Provider GET readiness is intentionally skipped while price execute is already blocked by deterministic local guards.',
        },
        providerReadWarnings: [],
        parentProductCode: CAME_PILOT_PARENT_PRODUCT_CODE,
        derivativeProductCode: earlyDerivativeCode,
        currentPrice: null,
        payloadPreview: earlyPayloadPreview,
        requestPreview: {
          method: 'POST',
          providerPath: CAME_PRICE_CREATE_PROVIDER_PATH,
          resolvedProviderUrlPreview: buildResolvedProviderUrlPreview(
            account.magazordBaseUrl,
            CAME_PRICE_CREATE_PROVIDER_PATH,
          ),
          wouldSendBody: true,
          bodyTopLevelKeys: ['0'],
          bodyByteLength: Buffer.byteLength(JSON.stringify(earlyPayloadPreview)),
          retryEnabled: false,
        },
        readPreview: {
          providerPath: `${CAME_PRICE_LIST_PROVIDER_PATH}?tabelaPreco=${encodeURIComponent(
            earlyPriceTableKey,
          )}&produto=${encodeURIComponent(earlyDerivativeCode)}&limit=20`,
          documentedProviderPath: CAME_PRICE_LIST_PROVIDER_PATH,
        },
        idempotencyPreview: {
          key: earlyIdempotencyKey,
          scope: CAME_PRICE_UPDATE_SCOPE,
          wouldUseForRealExecution: true,
          existingExecutionFound:
            earlyIdempotencyRecord !== null ||
            earlySuccessSyncLog !== null ||
            earlyUncertainSyncLog !== null,
          previousUncertainAttemptFound: earlyPreviousUncertain,
          executionAlreadyPerformed: earlyAlreadyCompleted,
          safeToExecuteOnceInFuture: false,
        },
        previousAttemptSummary,
        requiredConfirmationPhrase: CAME_PRICE_CONFIRMATION_PHRASE,
        antiAccidentalWrite: {
          providerWritesPerformed: false,
          writesPerformed: false,
          blockedBeforeProviderCall: true,
          realEnabled: this.config.camePriceRealEnabled,
        },
        writesPerformed: false,
        providerWritesPerformed: false,
      };
    }

    const readiness = await this.getCamePriceReadiness(blingProductId, input);
    const idempotencyKey = readiness.idempotencyPreview.key;
    const payloadPreview = readiness.payloadPreview;
    const payloadIntegrity = validateCamePricePayloadForReal(payloadPreview);
    const [idempotencyRecord, successSyncLog, uncertainSyncLog] = await Promise.all([
      this.findCamePriceUpdateIdempotencyKey(idempotencyKey),
      this.findExistingCamePriceUpdateExecution(idempotencyKey),
      this.findUncertainCamePriceUpdateSyncLog(idempotencyKey),
    ]);
    const alreadyCompleted = idempotencyRecord?.status === 'COMPLETED' || successSyncLog !== null;
    const previousUncertain =
      (idempotencyRecord?.status === 'FAILED' && hasUncertainResultMetadata(idempotencyRecord)) ||
      uncertainSyncLog !== null;
    const blockers = Array.from(
      new Set([
        ...readiness.blockers,
        ...payloadIntegrity.blockers,
        ...(this.config.cameParentProductRealEnabled
          ? ['CAME_PARENT_PRODUCT_REAL_MUST_BE_DISABLED']
          : []),
        ...(this.config.cameProductDerivativeRealEnabled
          ? ['CAME_PRODUCT_DERIVATIVE_REAL_MUST_BE_DISABLED']
          : []),
        ...(this.config.cameStockMovementRealEnabled
          ? ['CAME_STOCK_MOVEMENT_REAL_MUST_BE_DISABLED']
          : []),
        ...(this.config.cameProductRealEnabled ? ['CAME_PRODUCT_REAL_MUST_BE_DISABLED'] : []),
        ...(!input.confirmationPhrase ? ['CONFIRMATION_PHRASE_REQUIRED'] : []),
        ...(input.confirmationPhrase && input.confirmationPhrase !== CAME_PRICE_CONFIRMATION_PHRASE
          ? ['CONFIRMATION_PHRASE_INVALID']
          : []),
        ...(blingProductId !== CAME_PILOT_BLING_PRODUCT_ID
          ? ['CAME_PRICE_BLING_PRODUCT_NOT_ALLOWED']
          : []),
        ...(input.confirmedDerivativeProductCode !== CAME_PILOT_DERIVATIVE_PRODUCT_CODE
          ? ['CAME_PRICE_DERIVATIVE_CODE_MISMATCH']
          : []),
        ...(!this.config.camePriceAllowedDerivativeCodes.includes(
          CAME_PILOT_DERIVATIVE_PRODUCT_CODE,
        )
          ? ['CAME_PRICE_DERIVATIVE_CODE_NOT_ALLOWED']
          : []),
        ...(String(input.confirmedPriceTableId ?? this.config.camePriceTableId) !== '1'
          ? ['CAME_PRICE_TABLE_MISMATCH']
          : []),
        ...(this.config.camePriceTableId !== '1' ? ['CAME_PRICE_TABLE_CONFIG_MISMATCH'] : []),
        ...(input.confirmPriceTable !== true ? ['CAME_PRICE_TABLE_CONFIRMATION_REQUIRED'] : []),
        ...(input.confirmPrice !== true ? ['CAME_PRICE_CONFIRMATION_REQUIRED'] : []),
        ...(alreadyCompleted ? ['CAME_PRICE_ALREADY_UPDATED'] : []),
        ...(previousUncertain
          ? ['CAME_PRICE_PREVIOUS_UNCERTAIN_RESULT_REQUIRES_MANUAL_VERIFICATION']
          : []),
      ]),
    );
    const executionBlocked = blockers.length > 0;
    const requestPreview = {
      ...readiness.requestPreview,
      resolvedProviderUrlPreview: buildResolvedProviderUrlPreview(
        account.magazordBaseUrl,
        readiness.requestPreview.providerPath,
      ),
    };
    const previousAttemptSummary =
      idempotencyRecord || successSyncLog || uncertainSyncLog
        ? buildPreviousProductAttemptSummary(idempotencyRecord, successSyncLog ?? uncertainSyncLog)
        : null;
    const baseResponse = {
      executionBlocked,
      blockers,
      parentProductCode: readiness.parentProductCode,
      derivativeProductCode: readiness.derivativeProductCode,
      currentPrice: readiness.currentPrice,
      payloadPreview,
      requestPreview,
      readPreview: readiness.readPreview,
      idempotencyPreview: {
        key: idempotencyKey,
        scope: CAME_PRICE_UPDATE_SCOPE,
        wouldUseForRealExecution: true,
        existingExecutionFound:
          idempotencyRecord !== null || successSyncLog !== null || uncertainSyncLog !== null,
        previousUncertainAttemptFound: previousUncertain,
        executionAlreadyPerformed: alreadyCompleted,
        safeToExecuteOnceInFuture:
          !executionBlocked &&
          idempotencyRecord === null &&
          successSyncLog === null &&
          uncertainSyncLog === null,
      },
      previousAttemptSummary,
      requiredConfirmationPhrase: CAME_PRICE_CONFIRMATION_PHRASE,
      antiAccidentalWrite: {
        providerWritesPerformed: false,
        writesPerformed: false,
        blockedBeforeProviderCall: true,
        realEnabled: this.config.camePriceRealEnabled,
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    };

    if (executionBlocked) {
      return baseResponse;
    }

    await this.persistCamePriceUpdateLock(idempotencyKey, payloadPreview);

    try {
      const providerResponse = await this.magazordPrices.updateCamePrice(
        CAME_ACCOUNT_ID,
        payloadPreview as Parameters<MagazordProductPricesClient['updateCamePrice']>[1],
      );
      await this.persistCompletedCamePriceUpdateIdempotency(idempotencyKey, payloadPreview, {
        providerResponse,
      });
      const syncLog = await this.database.syncLog.create({
        data: {
          accountId: CAME_ACCOUNT_ID,
          entity: CAME_PRICE_UPDATE_SCOPE,
          entityId: idempotencyKey,
          action: 'EXECUTE_REAL_CONTROLLED',
          direction: 'BLING_TO_MAGAZORD',
          status: 'SUCCESS',
          message: 'CAME price update accepted by provider via controlled endpoint',
          requestPayload: toOptionalPrismaJson(payloadPreview),
          responsePayload: toOptionalPrismaJson(sanitizeProviderResponseSummary(providerResponse)),
        },
      });

      return {
        ...baseResponse,
        executionBlocked: false,
        blockers: [],
        priceUpdateStatus: 'UPDATED_OR_ACCEPTED_BY_PROVIDER',
        providerResponseSummary: sanitizeProviderResponseSummary(providerResponse),
        syncLogSummary: {
          id: syncLog.id,
          status: 'SUCCESS',
        },
        antiAccidentalWrite: {
          providerWritesPerformed: true,
          writesPerformed: true,
          blockedBeforeProviderCall: false,
          realEnabled: this.config.camePriceRealEnabled,
        },
        nextRecommendedAction:
          'Desligar CAME_PRICE_REAL_ENABLED=false e verificar o preco por leitura antes de qualquer estoque.',
        writesPerformed: true,
        providerWritesPerformed: true,
      };
    } catch (error) {
      const providerError = classifyCamePriceUpdateProviderError(
        error,
        requestPreview.providerPath,
      );
      await this.persistFailedCamePriceUpdateIdempotency({
        idempotencyKey,
        payload: payloadPreview,
        providerError,
        uncertain: providerError.code === 'MAGAZORD_CAME_PRICE_PROVIDER_UNCERTAIN_RESULT',
      });
      const syncLog = await this.database.syncLog.create({
        data: {
          accountId: CAME_ACCOUNT_ID,
          entity: CAME_PRICE_UPDATE_SCOPE,
          entityId: idempotencyKey,
          action: 'EXECUTE_REAL_CONTROLLED',
          direction: 'BLING_TO_MAGAZORD',
          status: 'ERROR',
          message: providerError.message,
          requestPayload: toOptionalPrismaJson(payloadPreview),
          responsePayload: toOptionalPrismaJson(providerError),
          errorCode: providerError.code,
          retryable: providerError.retryable,
        },
      });

      return {
        ...baseResponse,
        executionBlocked: false,
        blockers: [providerError.code],
        providerError,
        syncLogSummary: {
          id: syncLog.id,
          status: 'ERROR',
          errorCode: providerError.code,
        },
        antiAccidentalWrite: {
          providerWritesPerformed: true,
          writesPerformed: true,
          blockedBeforeProviderCall: false,
          realEnabled: this.config.camePriceRealEnabled,
        },
        nextRecommendedAction: providerError.nextRecommendedAction,
        writesPerformed: true,
        providerWritesPerformed: true,
      };
    }
  }

  async getCameStockUncertainAttemptReport(blingProductId: string) {
    const plan = await this.safePostDerivativePlan(blingProductId);
    const derivativeCode = plan.productDerivative.codigoDerivacaoCandidate;
    const quantity = 1;
    const tipoOperacao = 1;
    const origemMovimento = Number(CAME_PILOT_ORIGIN_MOVEMENT_CANDIDATE);
    const currentKey = buildCameStockMovementIdempotencyKey({
      accountId: CAME_ACCOUNT_ID,
      blingProductId,
      derivativeCode,
      depositId: Number(CAME_TARGET_DEPOSIT_ID),
      tipoOperacao,
      origemMovimento,
      quantity,
    });
    const legacyKey = buildCameStockMovementIdempotencyKey({
      accountId: CAME_ACCOUNT_ID,
      blingProductId,
      derivativeCode: CAME_PILOT_DERIVATIVE_CODE,
      depositId: Number(CAME_TARGET_DEPOSIT_ID),
      tipoOperacao,
      origemMovimento,
      quantity,
    });
    const [currentAttempt, legacyAttempt] = await Promise.all([
      this.findBlockingStockMovementAttempt(currentKey),
      this.findBlockingStockMovementAttempt(legacyKey),
    ]);
    const selectedAttempt = currentAttempt.previousUncertainAttemptFound
      ? currentAttempt
      : legacyAttempt;
    const selectedKey = currentAttempt.previousUncertainAttemptFound ? currentKey : legacyKey;
    const attemptFound =
      currentAttempt.previousUncertainAttemptFound || legacyAttempt.previousUncertainAttemptFound;
    const idempotencyRecord = selectedAttempt.idempotencyKey;
    const metadata = isRecord(idempotencyRecord?.metadata) ? idempotencyRecord.metadata : {};

    return {
      blingProductId,
      derivativeProductCode: derivativeCode,
      targetDepositId: Number(CAME_TARGET_DEPOSIT_ID),
      attemptFound,
      retryBlocked: attemptFound,
      reason: attemptFound ? 'CAME_STOCK_PREVIOUS_UNCERTAIN_ATTEMPT_REQUIRES_DIAGNOSTIC' : null,
      safeToRetry: false,
      idempotencyKey: attemptFound ? selectedKey : null,
      checkedKeys: {
        currentKey,
        legacyKey,
      },
      idempotencyStatus: idempotencyRecord?.status ?? null,
      idempotencyMetadata: sanitizeJsonForDiagnostics(idempotencyRecord?.metadata),
      localResolution: buildLegacyStockResolutionSummary(idempotencyRecord?.metadata),
      syncLogSummary: selectedAttempt.syncLog
        ? {
            id: selectedAttempt.syncLog.id,
            status: selectedAttempt.syncLog.status,
            errorCode: selectedAttempt.syncLog.errorCode,
            createdAt: selectedAttempt.syncLog.createdAt,
          }
        : null,
      providerWritesPerformed: false,
      providerAttemptWritesPerformed:
        metadataBoolean(idempotencyRecord?.metadata, 'providerWritesPerformed') ||
        selectedAttempt.syncLog !== null,
      uncertainResult: metadataBoolean(idempotencyRecord?.metadata, 'uncertainResult'),
      manualVerificationRequired: metadataBoolean(
        idempotencyRecord?.metadata,
        'manualVerificationRequired',
      ),
      payloadSummary: readUnknownField(metadata, 'payloadSummary'),
      providerPath:
        readStringField(metadata, 'providerPath') ?? CAME_STOCK_MOVEMENT_CREATE_PROVIDER_PATH,
      method: readStringField(metadata, 'method') ?? 'POST',
      createdAt: readStringField(idempotencyRecord, 'createdAt'),
      updatedAt: readStringField(idempotencyRecord, 'updatedAt'),
      previousAttemptSummary: selectedAttempt.previousAttemptSummary,
      recommendedAction:
        'Nao repetir POST /api/v1/estoque. Resolver/diagnosticar manualmente a tentativa incerta antes de qualquer janela real de estoque.',
      writesPerformed: false,
    };
  }

  async getCameStockLegacyUncertainAttemptAudit(blingProductId: string) {
    const plan = await this.safePostDerivativePlan(blingProductId);
    const currentDerivativeCode = plan.productDerivative.codigoDerivacaoCandidate;
    const legacyDerivativeCode = CAME_PILOT_DERIVATIVE_CODE;
    const depositId = Number(CAME_TARGET_DEPOSIT_ID);
    const legacyKey = buildCameStockMovementIdempotencyKey({
      accountId: CAME_ACCOUNT_ID,
      blingProductId,
      derivativeCode: legacyDerivativeCode,
      depositId,
      tipoOperacao: 1,
      origemMovimento: Number(CAME_PILOT_ORIGIN_MOVEMENT_CANDIDATE),
      quantity: 1,
    });
    const [oldCodeStockRead, oldCodeMovementsRead, currentCodeStockRead, currentCodeMovementsRead] =
      await Promise.all([
        this.safeReadCurrentCameStock(legacyDerivativeCode),
        this.safeReadRecentCameStockMovements(legacyDerivativeCode),
        this.safeReadCurrentCameStock(currentDerivativeCode),
        this.safeReadRecentCameStockMovements(currentDerivativeCode),
      ]);
    const previousUncertainAttempt = await this.findBlockingStockMovementAttempt(legacyKey);
    const evidence = buildStockLegacyAuditEvidence({
      oldCodeStockRead,
      oldCodeMovementsRead,
      currentCodeStockRead,
      currentCodeMovementsRead,
    });
    const canResolveLocally =
      legacyDerivativeCode !== currentDerivativeCode &&
      previousUncertainAttempt.previousUncertainAttemptFound &&
      evidence.oldCodeStockTotal === 0 &&
      evidence.oldCodeMovementTotal === 0 &&
      evidence.currentCodeStockTotal === 0 &&
      evidence.currentCodeMovementTotal === 0;

    return {
      blingProductId,
      oldDerivativeCode: legacyDerivativeCode,
      currentDerivativeCode,
      depositId,
      oldCodeStockRead,
      oldCodeMovementsRead,
      currentCodeStockRead,
      currentCodeMovementsRead,
      previousUncertainAttempt: {
        idempotencyKey: legacyKey,
        found: previousUncertainAttempt.previousUncertainAttemptFound,
        idempotencyStatus: previousUncertainAttempt.idempotencyKey?.status ?? null,
        idempotencyMetadata: sanitizeJsonForDiagnostics(
          previousUncertainAttempt.idempotencyKey?.metadata,
        ),
        localResolution: buildLegacyStockResolutionSummary(
          previousUncertainAttempt.idempotencyKey?.metadata,
        ),
        syncLogSummary: previousUncertainAttempt.syncLog
          ? {
              id: previousUncertainAttempt.syncLog.id,
              status: previousUncertainAttempt.syncLog.status,
              errorCode: previousUncertainAttempt.syncLog.errorCode,
              createdAt: previousUncertainAttempt.syncLog.createdAt,
            }
          : null,
      },
      evidence,
      conclusion: canResolveLocally
        ? 'LEGACY_CODE_UNCERTAIN_ATTEMPT_CAN_BE_RESOLVED_LOCALLY_FOR_CURRENT_DERIVATIVE'
        : 'LEGACY_CODE_UNCERTAIN_ATTEMPT_REMAINS_BLOCKING_OR_REQUIRES_MORE_EVIDENCE',
      canResolveLocally,
      recommendedAction: canResolveLocally
        ? 'Executar somente a resolucao local auditada se o operador confirmar que as leituras total=0 sao suficientes. Nao executar POST de estoque.'
        : 'Nao resolver nem repetir estoque. Diagnosticar leituras e tentativa incerta antes de qualquer janela real.',
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  async resolveCameStockLegacyUncertainAttemptLocally(
    blingProductId: string,
    input: CameStockLegacyUncertainResolveInput,
  ) {
    const audit = await this.getCameStockLegacyUncertainAttemptAudit(blingProductId);
    const blockers = Array.from(
      new Set([
        ...(!input.confirmationPhrase ? ['CONFIRMATION_PHRASE_REQUIRED'] : []),
        ...(input.confirmationPhrase &&
        input.confirmationPhrase !== CAME_STOCK_LEGACY_RESOLUTION_CONFIRMATION
          ? ['CONFIRMATION_PHRASE_INVALID']
          : []),
        ...(input.confirmedLegacyDerivativeCode !== audit.oldDerivativeCode
          ? ['CAME_STOCK_LEGACY_DERIVATIVE_CODE_MISMATCH']
          : []),
        ...(input.confirmedCurrentDerivativeCode !== audit.currentDerivativeCode
          ? ['CAME_STOCK_CURRENT_DERIVATIVE_CODE_MISMATCH']
          : []),
        ...(input.confirmedLegacyDerivativeCode === input.confirmedCurrentDerivativeCode
          ? ['CAME_STOCK_LEGACY_AND_CURRENT_CODES_MUST_DIFFER']
          : []),
        ...(input.confirmedDepositId !== audit.depositId ? ['CAME_STOCK_DEPOSIT_ID_MISMATCH'] : []),
        ...(input.confirmNoStockForLegacyCode !== true
          ? ['CAME_STOCK_LEGACY_NO_STOCK_CONFIRMATION_REQUIRED']
          : []),
        ...(input.confirmNoMovementsForLegacyCode !== true
          ? ['CAME_STOCK_LEGACY_NO_MOVEMENTS_CONFIRMATION_REQUIRED']
          : []),
        ...(input.confirmNoStockForCurrentCode !== true
          ? ['CAME_STOCK_CURRENT_NO_STOCK_CONFIRMATION_REQUIRED']
          : []),
        ...(input.confirmNoMovementsForCurrentCode !== true
          ? ['CAME_STOCK_CURRENT_NO_MOVEMENTS_CONFIRMATION_REQUIRED']
          : []),
        ...(!audit.canResolveLocally ? ['CAME_STOCK_LEGACY_AUDIT_EVIDENCE_NOT_ZERO'] : []),
      ]),
    );

    if (blockers.length > 0) {
      return {
        executionBlocked: true,
        blockers,
        audit,
        writesPerformed: false,
        providerWritesPerformed: false,
      };
    }

    const legacyKey = audit.previousUncertainAttempt.idempotencyKey;
    const idempotencyRecord = await this.findStockMovementIdempotencyKey(legacyKey);
    if (!idempotencyRecord) {
      return {
        executionBlocked: true,
        blockers: ['CAME_STOCK_LEGACY_IDEMPOTENCY_KEY_NOT_FOUND'],
        audit,
        writesPerformed: false,
        providerWritesPerformed: false,
      };
    }

    const existingMetadata = isRecord(idempotencyRecord.metadata) ? idempotencyRecord.metadata : {};
    const evidence = audit.evidence;
    const resolution = {
      resolutionStatus: CAME_STOCK_LEGACY_RESOLUTION_STATUS,
      resolvedForDerivativeCode: audit.currentDerivativeCode,
      legacyDerivativeCode: audit.oldDerivativeCode,
      resolvedAt: new Date().toISOString(),
      resolvedBy: 'OPERATOR_CONFIRMED_READ_ONLY_AUDIT',
      evidence,
      note: 'Resolucao local auditada. Nao confirma sucesso provider, nao altera status FAILED e nao executa estoque.',
    };
    const updatedMetadata = {
      ...existingMetadata,
      ...resolution,
    };
    const updatedIdempotency = await this.database.idempotencyKey.update({
      where: {
        accountId_scope_key: {
          accountId: CAME_ACCOUNT_ID,
          scope: CAME_STOCK_MOVEMENT_SCOPE,
          key: legacyKey,
        },
      },
      data: {
        status: 'FAILED',
        metadata: toOptionalPrismaJson(updatedMetadata),
      },
    });
    const syncLog = await this.database.syncLog.create({
      data: {
        accountId: CAME_ACCOUNT_ID,
        entity: 'CAME_STOCK_MOVEMENT',
        entityId: legacyKey,
        action: 'RESOLVE_LOCAL_LEGACY_UNCERTAIN_ATTEMPT',
        direction: 'BLING_TO_MAGAZORD',
        status: 'SUCCESS',
        message:
          'Legacy CAME stock uncertain attempt marked locally as not blocking the current derivative after read-only audit.',
        requestPayload: toOptionalPrismaJson(sanitizeJsonForDiagnostics(input)),
        responsePayload: toOptionalPrismaJson(resolution),
        retryable: false,
      },
    });

    return {
      executionBlocked: false,
      blockers: [],
      idempotencyKey: legacyKey,
      idempotencyStatus: updatedIdempotency.status,
      localResolution: buildLegacyStockResolutionSummary(updatedIdempotency.metadata),
      syncLogSummary: {
        id: syncLog.id,
        status: syncLog.status,
        action: syncLog.action,
      },
      audit,
      writesPerformed: true,
      providerWritesPerformed: false,
      nextRecommendedAction:
        'Manter estoque real bloqueado ate confirmar allowlist/origem/flag em uma janela futura separada.',
    };
  }

  async getCameStockReadiness(blingProductId: string, input: CameStockReadinessInput = {}) {
    const plan = await this.safePostDerivativePlan(blingProductId);
    const account = await this.requireCameAccount();
    const derivativeCode = plan.productDerivative.codigoDerivacaoCandidate;
    const confirmedDerivativeCode = input.confirmedDerivativeProductCode;
    const quantity =
      input.confirmQuantity === true && input.confirmedQuantity ? input.confirmedQuantity : 1;
    const depositId =
      input.confirmDeposit === true && input.confirmedDepositId
        ? input.confirmedDepositId
        : Number(CAME_TARGET_DEPOSIT_ID);
    const tipo = input.confirmedStockType ?? 1;
    const tipoOperacao = input.confirmedOperationType ?? 1;
    const origemMovimento =
      input.confirmOriginMovement === true && input.confirmedOriginMovement !== undefined
        ? Number(input.confirmedOriginMovement)
        : Number(CAME_PILOT_ORIGIN_MOVEMENT_CANDIDATE);
    const stockMovementIdempotencyKey = buildCameStockMovementIdempotencyKey({
      accountId: CAME_ACCOUNT_ID,
      blingProductId,
      derivativeCode,
      depositId,
      tipoOperacao,
      origemMovimento,
      quantity,
    });
    const legacyStockMovementIdempotencyKey = buildCameStockMovementIdempotencyKey({
      accountId: CAME_ACCOUNT_ID,
      blingProductId,
      derivativeCode: CAME_PILOT_DERIVATIVE_CODE,
      depositId: Number(CAME_TARGET_DEPOSIT_ID),
      tipoOperacao,
      origemMovimento,
      quantity,
    });
    const [
      parentVerification,
      derivativeVerification,
      currentStockRead,
      recentMovementsRead,
      currentBlockingAttempt,
      legacyBlockingAttempt,
    ] = await Promise.all([
      this.preflightParentProductRead(plan.parentProduct.codigoPaiCandidate),
      this.readProductDerivativeVerification(
        plan.parentProduct.codigoPaiCandidate,
        plan.productDerivative.codigoDerivacaoCandidate,
      ),
      this.safeReadCurrentCameStock(derivativeCode),
      this.safeReadRecentCameStockMovements(derivativeCode),
      this.findBlockingStockMovementAttempt(stockMovementIdempotencyKey),
      this.findBlockingStockMovementAttempt(legacyStockMovementIdempotencyKey),
    ]);
    const derivativeAllowed =
      this.config.cameStockMovementAllowedDerivativeCodes.includes(derivativeCode);
    const depositAllowed = this.config.cameStockMovementAllowedDepositIds.includes(
      String(depositId),
    );
    const originAllowed = this.config.cameStockMovementAllowedOriginMovements.includes(
      CAME_PILOT_ORIGIN_MOVEMENT_CANDIDATE,
    );
    const derivativeCodeConfirmed =
      input.confirmDerivativeProductCode === true && confirmedDerivativeCode === derivativeCode;
    const originMovementConfirmed =
      input.confirmOriginMovement === true && origemMovimento === 1 && originAllowed;
    const previousUncertainAttemptFound =
      currentBlockingAttempt.previousUncertainAttemptFound ||
      (legacyBlockingAttempt.previousUncertainAttemptFound &&
        !isLegacyStockAttemptResolvedForCurrentDerivative(
          legacyBlockingAttempt.idempotencyKey,
          derivativeCode,
        ));
    const legacyAttemptResolvedForCurrentDerivative =
      legacyBlockingAttempt.previousUncertainAttemptFound &&
      isLegacyStockAttemptResolvedForCurrentDerivative(
        legacyBlockingAttempt.idempotencyKey,
        derivativeCode,
      );
    const payloadPreview = {
      produto: derivativeCode,
      deposito: depositId,
      quantidade: quantity,
      tipo,
      tipoOperacao,
      origemMovimento,
      observacao: 'Piloto controlado CAME KIDS deposito 251',
    };
    const blockers = Array.from(
      new Set([
        ...(!parentVerification.found ? ['CAME_PARENT_PRODUCT_NOT_FOUND'] : []),
        ...(!derivativeVerification.found ? ['CAME_PRODUCT_DERIVATIVE_NOT_FOUND'] : []),
        ...(confirmedDerivativeCode && input.confirmDerivativeProductCode !== true
          ? ['CAME_STOCK_MOVEMENT_DERIVATIVE_CODE_CONFIRMATION_REQUIRED']
          : []),
        ...(confirmedDerivativeCode && confirmedDerivativeCode !== derivativeCode
          ? ['CAME_STOCK_MOVEMENT_DERIVATIVE_CODE_MISMATCH']
          : []),
        ...(input.confirmedDepositId && input.confirmDeposit !== true
          ? ['CAME_STOCK_MOVEMENT_DEPOSIT_CONFIRMATION_REQUIRED']
          : []),
        ...(input.confirmedQuantity && input.confirmQuantity !== true
          ? ['CAME_STOCK_MOVEMENT_QUANTITY_CONFIRMATION_REQUIRED']
          : []),
        ...(input.confirmedOriginMovement && input.confirmOriginMovement !== true
          ? ['MAGAZORD_STOCK_MOVEMENT_ORIGIN_CONFIRMATION_REQUIRED']
          : []),
        ...(quantity <= 0 ? ['CAME_STOCK_MOVEMENT_QUANTITY_INVALID'] : []),
        ...(tipo !== 1 ? ['CAME_STOCK_MOVEMENT_TYPE_INVALID'] : []),
        ...(tipoOperacao !== 1 ? ['CAME_STOCK_MOVEMENT_OPERATION_TYPE_INVALID'] : []),
        ...(!derivativeAllowed ? ['CAME_STOCK_MOVEMENT_DERIVATIVE_CODE_NOT_ALLOWED'] : []),
        ...(!depositAllowed ? ['CAME_STOCK_MOVEMENT_DEPOSIT_NOT_ALLOWED'] : []),
        ...(!originMovementConfirmed ? ['MAGAZORD_STOCK_MOVEMENT_ORIGIN_NOT_CONFIRMED'] : []),
        ...(input.confirmedOriginMovement !== undefined &&
        input.confirmOriginMovement === true &&
        input.confirmedOriginMovement !== 1
          ? ['MAGAZORD_STOCK_MOVEMENT_ORIGIN_INVALID_FOR_CAME_INITIAL_ENTRY']
          : []),
        ...(previousUncertainAttemptFound
          ? ['CAME_STOCK_PREVIOUS_UNCERTAIN_ATTEMPT_REQUIRES_DIAGNOSTIC']
          : []),
      ]),
    );

    return {
      blingProductId,
      parentProductCode: plan.parentProduct.codigoPaiCandidate,
      derivativeProductCode: derivativeCode,
      targetDepositId: depositId,
      parentVerification,
      derivativeVerification,
      priceReadiness: await this.getCamePriceReadiness(blingProductId, {
        confirmedDerivativeProductCode: CAME_PILOT_DERIVATIVE_PRODUCT_CODE,
        confirmedPriceTableId: 1,
        confirmPriceTable: true,
        confirmedPrice: 26.05,
        confirmPrice: true,
      }),
      currentStockRead,
      recentMovementsRead,
      previousUncertainAttemptFound,
      legacyAttemptResolvedForCurrentDerivative,
      confirmations: {
        derivativeCodeConfirmed,
        depositConfirmed:
          input.confirmDeposit === true && depositId === Number(CAME_TARGET_DEPOSIT_ID),
        quantityConfirmed: input.confirmQuantity === true && quantity === 1,
        originMovementConfirmed,
      },
      localResolution: buildLegacyStockResolutionSummary(
        legacyBlockingAttempt.idempotencyKey?.metadata,
      ),
      uncertainAttemptSummary:
        currentBlockingAttempt.previousAttemptSummary ??
        legacyBlockingAttempt.previousAttemptSummary ??
        null,
      payloadPreview,
      requestPreview: {
        method: 'POST',
        providerPath: CAME_STOCK_MOVEMENT_CREATE_PROVIDER_PATH,
        resolvedProviderUrlPreview: buildResolvedProviderUrlPreview(
          account.magazordBaseUrl,
          CAME_STOCK_MOVEMENT_CREATE_PROVIDER_PATH,
        ),
        wouldSendBody: true,
        bodyTopLevelKeys: Object.keys(payloadPreview),
        bodyByteLength: Buffer.byteLength(JSON.stringify(payloadPreview)),
        retryEnabled: false,
      },
      readPreviews: [
        {
          method: 'GET',
          providerPath: currentStockRead.providerPath,
          documentedProviderPath: CAME_STOCK_LIST_PROVIDER_PATH,
        },
        {
          method: 'GET',
          providerPath: recentMovementsRead.providerPath,
          documentedProviderPath: CAME_STOCK_MOVEMENT_LIST_PROVIDER_PATH,
        },
      ],
      idempotencyPreview: {
        key: stockMovementIdempotencyKey,
        legacyUncertainKeyChecked: legacyStockMovementIdempotencyKey,
        previousUncertainAttemptFound,
        previousAttemptSummary:
          currentBlockingAttempt.previousAttemptSummary ??
          legacyBlockingAttempt.previousAttemptSummary ??
          null,
      },
      realFlags: {
        cameStockMovementRealEnabled: this.config.cameStockMovementRealEnabled,
      },
      blockers,
      readyForRealControlledStockMovementPreflight:
        blockers.length === 0 && legacyAttemptResolvedForCurrentDerivative,
      readyForRealStockMovement: false,
      safeForFutureRealExecution:
        blockers.length === 0 &&
        !previousUncertainAttemptFound &&
        this.config.cameStockMovementRealEnabled,
      warnings: [
        'CAME_STOCK_READINESS_READ_ONLY',
        'CAME_STOCK_REAL_REMAINS_SEPARATE_STEP',
        ...(legacyAttemptResolvedForCurrentDerivative
          ? ['CAME_STOCK_PREVIOUS_UNCERTAIN_ATTEMPT_RESOLVED_AS_LEGACY_CODE']
          : []),
      ],
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  async executeCameCurrentStockMovementRealControlled(
    blingProductId: string,
    input: CameStockReadinessInput = {},
  ) {
    const account = await this.requireCameAccount();
    const earlyQuantity =
      input.confirmQuantity === true && input.confirmedQuantity ? input.confirmedQuantity : 1;
    const earlyDepositId =
      input.confirmDeposit === true && input.confirmedDepositId
        ? input.confirmedDepositId
        : Number(CAME_TARGET_DEPOSIT_ID);
    const earlyTipo = input.confirmedStockType ?? 1;
    const earlyTipoOperacao = input.confirmedOperationType ?? 1;
    const earlyOrigemMovimento =
      input.confirmOriginMovement === true && input.confirmedOriginMovement !== undefined
        ? Number(input.confirmedOriginMovement)
        : Number(CAME_PILOT_ORIGIN_MOVEMENT_CANDIDATE);
    const earlyPayloadPreview = {
      produto: CAME_PILOT_DERIVATIVE_PRODUCT_CODE,
      deposito: earlyDepositId,
      quantidade: earlyQuantity,
      tipo: earlyTipo,
      tipoOperacao: earlyTipoOperacao,
      origemMovimento: earlyOrigemMovimento,
      observacao: 'Piloto controlado CAME KIDS deposito 251',
    };
    const earlyIdempotencyKey = buildCameStockMovementIdempotencyKey({
      accountId: CAME_ACCOUNT_ID,
      blingProductId,
      derivativeCode: CAME_PILOT_DERIVATIVE_PRODUCT_CODE,
      depositId: earlyDepositId,
      tipoOperacao: earlyTipoOperacao,
      origemMovimento: earlyOrigemMovimento,
      quantity: earlyQuantity,
    });
    const earlyBlockingAttempt = await this.findBlockingStockMovementAttempt(earlyIdempotencyKey);
    const earlyExecutionBlockers = Array.from(
      new Set([
        ...(!this.config.cameStockMovementRealEnabled ? ['CAME_STOCK_MOVEMENT_REAL_DISABLED'] : []),
        ...(earlyBlockingAttempt.alreadyExecuted ? ['CAME_STOCK_MOVEMENT_ALREADY_EXECUTED'] : []),
        ...(earlyBlockingAttempt.previousUncertainAttemptFound
          ? ['CAME_STOCK_MOVEMENT_PREVIOUS_UNCERTAIN_RESULT_REQUIRES_MANUAL_VERIFICATION']
          : []),
      ]),
    );

    if (earlyExecutionBlockers.length > 0) {
      const payloadParse = MagazordStockMovementPayloadSchema.safeParse(earlyPayloadPreview);
      return {
        executionBlocked: true,
        blockers: [
          ...earlyExecutionBlockers,
          ...(!payloadParse.success ? ['STOCK_MOVEMENT_PAYLOAD_INVALID'] : []),
        ],
        warnings: [
          'CAME_STOCK_EXECUTE_BLOCKED_BY_LOCAL_GUARDS_BEFORE_PROVIDER_READS',
          ...(earlyBlockingAttempt.alreadyExecuted
            ? ['CAME_STOCK_MOVEMENT_ALREADY_EXECUTED_LOCAL_EVIDENCE']
            : []),
        ],
        diagnostics: {
          providerReadsSkipped: true,
          reason: 'BLOCKED_BY_FLAG_OR_LOCAL_IDEMPOTENCY',
          note: 'Provider GET readiness is intentionally skipped while stock execute is already blocked by deterministic local guards.',
        },
        providerReadWarnings: [],
        payloadPreview: earlyPayloadPreview,
        requestPreview: {
          method: 'POST',
          providerPath: CAME_STOCK_MOVEMENT_CREATE_PROVIDER_PATH,
          resolvedProviderUrlPreview: buildResolvedProviderUrlPreview(
            account.magazordBaseUrl,
            CAME_STOCK_MOVEMENT_CREATE_PROVIDER_PATH,
          ),
          wouldSendBody: true,
          bodyTopLevelKeys: Object.keys(earlyPayloadPreview),
          bodyByteLength: Buffer.byteLength(JSON.stringify(earlyPayloadPreview)),
          retryEnabled: false,
        },
        idempotencyPreview: {
          key: earlyIdempotencyKey,
          existingExecutionFound:
            earlyBlockingAttempt.idempotencyKey !== null || earlyBlockingAttempt.syncLog !== null,
          executionAlreadyPerformed: earlyBlockingAttempt.alreadyExecuted,
          previousUncertainAttemptFound: earlyBlockingAttempt.previousUncertainAttemptFound,
        },
        previousAttemptSummary: earlyBlockingAttempt.previousAttemptSummary,
        localEvidence: await this.getCamePilotLocalExecutionEvidence(blingProductId),
        antiAccidentalWrite: {
          providerWritesPerformed: false,
          writesPerformed: false,
          blockedBeforeProviderCall: true,
          realEnabled: this.config.cameStockMovementRealEnabled,
        },
        nextRecommendedAction:
          'Execucao de estoque ja esta bloqueada por flag/idempotencia local. Usar readiness/verification read-only se precisar diagnosticar provider.',
        writesPerformed: false,
        providerWritesPerformed: false,
      };
    }

    const readiness = await this.getCameStockReadiness(blingProductId, input);
    const idempotencyKey = readiness.idempotencyPreview.key;
    const payloadParse = MagazordStockMovementPayloadSchema.safeParse(readiness.payloadPreview);
    const blockingAttempt = await this.findBlockingStockMovementAttempt(idempotencyKey);
    const executionBlockers = Array.from(
      new Set([
        ...readiness.blockers,
        ...(!payloadParse.success ? ['STOCK_MOVEMENT_PAYLOAD_INVALID'] : []),
        ...(!this.config.cameStockMovementRealEnabled ? ['CAME_STOCK_MOVEMENT_REAL_DISABLED'] : []),
        ...(blockingAttempt.alreadyExecuted ? ['CAME_STOCK_MOVEMENT_ALREADY_EXECUTED'] : []),
        ...(blockingAttempt.previousUncertainAttemptFound
          ? ['CAME_STOCK_MOVEMENT_PREVIOUS_UNCERTAIN_RESULT_REQUIRES_MANUAL_VERIFICATION']
          : []),
      ]),
    );
    const baseResponse = {
      executionBlocked: executionBlockers.length > 0,
      blockers: executionBlockers,
      warnings: readiness.warnings,
      payloadPreview: readiness.payloadPreview,
      requestPreview: readiness.requestPreview,
      idempotencyPreview: {
        ...readiness.idempotencyPreview,
        existingExecutionFound:
          blockingAttempt.idempotencyKey !== null || blockingAttempt.syncLog !== null,
        executionAlreadyPerformed: blockingAttempt.alreadyExecuted,
        previousUncertainAttemptFound: blockingAttempt.previousUncertainAttemptFound,
      },
      previousAttemptSummary: blockingAttempt.previousAttemptSummary,
      readiness,
      antiAccidentalWrite: {
        providerWritesPerformed: false,
        writesPerformed: false,
        blockedBeforeProviderCall: true,
        realEnabled: this.config.cameStockMovementRealEnabled,
      },
      nextRecommendedAction:
        'Manter bloqueado ate a janela real-controlada de estoque. Nao executar POST /api/v1/estoque nesta etapa.',
      writesPerformed: false,
      providerWritesPerformed: false,
    };

    if (baseResponse.executionBlocked || !payloadParse.success) {
      return baseResponse;
    }

    await this.persistLockedStockMovementIdempotency(idempotencyKey, payloadParse.data);

    try {
      const providerResponse = await this.magazordStocks.moveStock(
        CAME_ACCOUNT_ID,
        payloadParse.data,
        idempotencyKey,
      );
      const idempotencyRecord = await this.persistCompletedStockMovementIdempotency(
        idempotencyKey,
        payloadParse.data,
        { providerResponse },
      );
      const syncLog = await this.database.syncLog.create({
        data: {
          accountId: CAME_ACCOUNT_ID,
          entity: 'CAME_STOCK_MOVEMENT',
          entityId: idempotencyKey,
          action: 'EXECUTE_REAL_CONTROLLED',
          direction: 'BLING_TO_MAGAZORD',
          status: 'SUCCESS',
          message: 'CAME current derivative stock movement executed once via controlled endpoint.',
          requestPayload: toOptionalPrismaJson(payloadParse.data),
          responsePayload: toOptionalPrismaJson(sanitizeProviderResponseSummary(providerResponse)),
          retryable: false,
        },
      });

      return {
        ...baseResponse,
        executionBlocked: false,
        blockers: [],
        providerResponseSummary: sanitizeProviderResponseSummary(providerResponse),
        idempotencyStatus: idempotencyRecord.status,
        syncLog: {
          id: syncLog.id,
          status: syncLog.status,
        },
        antiAccidentalWrite: {
          providerWritesPerformed: true,
          writesPerformed: true,
          blockedBeforeProviderCall: false,
          realEnabled: this.config.cameStockMovementRealEnabled,
        },
        nextRecommendedAction:
          'Nao repetir a chamada. Desligar CAME_STOCK_MOVEMENT_REAL_ENABLED=false e verificar estoque/movimentacoes por GET.',
        writesPerformed: true,
        providerWritesPerformed: true,
      };
    } catch (error) {
      const providerError = classifyStockMovementProviderError(error);
      const uncertain = providerError.code === 'MAGAZORD_STOCK_MOVEMENT_PROVIDER_UNCERTAIN_RESULT';
      const idempotencyRecord = await this.persistFailedStockMovementIdempotency({
        idempotencyKey,
        payload: payloadParse.data,
        providerError,
        uncertain,
      });
      const syncLog = await this.database.syncLog.create({
        data: {
          accountId: CAME_ACCOUNT_ID,
          entity: 'CAME_STOCK_MOVEMENT',
          entityId: idempotencyKey,
          action: 'EXECUTE_REAL_CONTROLLED',
          direction: 'BLING_TO_MAGAZORD',
          status: 'ERROR',
          message: providerError.message,
          requestPayload: toOptionalPrismaJson(payloadParse.data),
          responsePayload: toOptionalPrismaJson(providerError),
          errorCode: providerError.code,
          retryable: providerError.retryable,
        },
      });

      return {
        ...baseResponse,
        executionBlocked: false,
        blockers: [providerError.code],
        providerError,
        idempotencyStatus: idempotencyRecord.status,
        syncLog: {
          id: syncLog.id,
          status: syncLog.status,
          errorCode: syncLog.errorCode,
        },
        antiAccidentalWrite: {
          providerWritesPerformed: true,
          writesPerformed: true,
          blockedBeforeProviderCall: false,
          realEnabled: this.config.cameStockMovementRealEnabled,
        },
        nextRecommendedAction: providerError.nextRecommendedAction,
        writesPerformed: true,
        providerWritesPerformed: true,
      };
    }
  }

  private buildDefaultProductDerivativePlanInput(): CameCatalogPlanInput {
    return {
      confirmedParentProductCode: CAME_PILOT_PARENT_PRODUCT_CODE,
      confirmedDerivativeProductCode: CAME_PILOT_DERIVATIVE_PRODUCT_CODE,
      confirmCodes: true,
      confirmedStoreId: Number(this.config.cameMagazordStoreId || '1'),
      confirmStore: true,
      confirmedOriginFiscal: 0,
      confirmOriginFiscal: true,
      confirmedSizeDerivationId: Number(this.config.cameMagazordSizeDerivationId || '2'),
      confirmedColorDerivationId: Number(this.config.cameMagazordColorDerivationId || '1'),
      confirmedSizeDerivationItemId: Number(this.config.cameMagazordSizeDerivationItemId || '21'),
      confirmedColorDerivationItemId: Number(
        this.config.cameMagazordColorDerivationItemId || '158',
      ),
      confirmedSizeValue: '4',
      confirmedColorValue: 'Cinza',
      confirmDerivations: true,
      includePrice: false,
      includeStock: false,
    };
  }

  private async findExistingStockMovementExecution(idempotencyKey: string) {
    try {
      return await this.database.syncLog.findFirst({
        where: {
          accountId: CAME_ACCOUNT_ID,
          entity: 'CAME_STOCK_MOVEMENT',
          entityId: idempotencyKey,
          action: 'EXECUTE_REAL_CONTROLLED',
          status: 'SUCCESS',
        },
      });
    } catch {
      return null;
    }
  }

  private async getCamePilotLocalExecutionEvidence(blingProductId: string) {
    const storeId = this.config.cameMagazordStoreId || '1';
    const priceTableId = this.config.camePriceTableId || '1';
    const parentIdempotencyKey = buildCameParentProductCreateIdempotencyKey({
      accountId: CAME_ACCOUNT_ID,
      blingProductId,
      parentProductCode: CAME_PILOT_PARENT_PRODUCT_CODE,
      brandId: CAME_PILOT_BRAND_ID,
      categoryId: CAME_PILOT_CATEGORY_ID,
      storeId,
    });
    const derivativeIdempotencyKey = buildCameProductDerivativeCreateIdempotencyKey({
      accountId: CAME_ACCOUNT_ID,
      blingProductId,
      parentProductCode: CAME_PILOT_PARENT_PRODUCT_CODE,
      derivativeProductCode: CAME_PILOT_DERIVATIVE_PRODUCT_CODE,
      storeId,
    });
    const priceIdempotencyKey = `CAME_PRICE_UPDATE:${CAME_ACCOUNT_ID}:${blingProductId}:${CAME_PILOT_DERIVATIVE_PRODUCT_CODE}:${priceTableId}:26.05`;
    const stockIdempotencyKey = buildCameStockMovementIdempotencyKey({
      accountId: CAME_ACCOUNT_ID,
      blingProductId,
      derivativeCode: CAME_PILOT_DERIVATIVE_PRODUCT_CODE,
      depositId: Number(CAME_TARGET_DEPOSIT_ID),
      tipoOperacao: 1,
      origemMovimento: 1,
      quantity: 1,
    });
    const [parent, derivative, price, stock] = await Promise.all([
      this.findParentProductCreateIdempotencyKey(parentIdempotencyKey),
      this.findProductDerivativeCreateIdempotencyKey(derivativeIdempotencyKey),
      this.findCamePriceUpdateIdempotencyKey(priceIdempotencyKey),
      this.findStockMovementIdempotencyKey(stockIdempotencyKey),
    ]);

    return {
      parentProduct: {
        idempotencyKey: parentIdempotencyKey,
        status: parent?.status ?? null,
      },
      productDerivative: {
        idempotencyKey: derivativeIdempotencyKey,
        status: derivative?.status ?? null,
      },
      price: {
        idempotencyKey: priceIdempotencyKey,
        status: price?.status ?? null,
      },
      stock: {
        idempotencyKey: stockIdempotencyKey,
        status: stock?.status ?? null,
      },
    };
  }

  private async findLatestCameExecutionSyncLog(entity: string, entityId: string) {
    try {
      return await this.database.syncLog.findFirst({
        where: {
          accountId: CAME_ACCOUNT_ID,
          entity,
          entityId,
          action: {
            in: ['EXECUTE_REAL_CONTROLLED', 'CAME_IMAGE_UPLOAD_AND_LINK_REAL_CONTROLLED'],
          },
        },
        orderBy: { createdAt: 'desc' },
      });
    } catch {
      return null;
    }
  }

  private getCameCatalogRealFlagsSnapshot() {
    return {
      cameParentProductRealEnabled: this.config.cameParentProductRealEnabled,
      cameProductDerivativeRealEnabled: this.config.cameProductDerivativeRealEnabled,
      camePriceRealEnabled: this.config.camePriceRealEnabled,
      cameStockMovementRealEnabled: this.config.cameStockMovementRealEnabled,
      cameProductRealEnabled: this.config.cameProductRealEnabled,
      cameImageRealEnabled: this.config.cameImageRealEnabled,
    };
  }

  private async buildCameCandidateMappingValidation(
    blingProductId: string,
    input: CameCandidateMappingInput,
    expectedConfirmationPhrase: string,
    forLocalSave: boolean,
  ) {
    const account = await this.requireCameAccount();
    const rawProduct = await this.blingProducts.getProductById(account.id, blingProductId);
    const candidate = this.toCandidate(rawProduct);
    const parentCode = input.confirmedParentProductCode ?? '';
    const derivativeCode = input.confirmedDerivativeProductCode ?? '';
    const parentValidation = validateMagazordCode(parentCode);
    const derivativeValidation = validateMagazordCode(derivativeCode);
    const confirmedMapping = {
      sourceSku: candidate.sku,
      parentProductCode: parentCode,
      derivativeProductCode: derivativeCode,
      name: input.confirmedName ?? candidate.nome ?? null,
      brandId: input.confirmedBrandId ?? null,
      categoryId: input.confirmedCategoryId ?? null,
      storeId: input.confirmedStoreId ?? null,
      type: input.confirmedType ?? null,
      originFiscal: input.confirmedOriginFiscal ?? null,
      sizeDerivationId: input.confirmedSizeDerivationId ?? null,
      colorDerivationId: input.confirmedColorDerivationId ?? null,
      sizeDerivationItemId: input.confirmedSizeDerivationItemId ?? null,
      colorDerivationItemId: input.confirmedColorDerivationItemId ?? null,
      sizeValue: input.confirmedSizeValue ?? null,
      colorValue: input.confirmedColorValue ?? null,
      priceTableId: input.confirmedPriceTableId ?? null,
      priceValue: input.confirmedPrice ?? null,
      stockDepositId: input.confirmedStockDepositId ?? null,
      stockQuantity: input.confirmedStockQuantity ?? null,
      stockType: input.confirmedStockType ?? null,
      stockOperationType: input.confirmedStockOperationType ?? null,
      stockOriginMovement: input.confirmedStockOriginMovement ?? null,
      imageTarget: input.confirmedImageTarget ?? null,
    };
    const mappingKey =
      parentCode && derivativeCode
        ? this.buildCameCandidateMappingKey(account.id, blingProductId, parentCode, derivativeCode)
        : null;
    const idempotencyPreview = {
      parentProduct:
        parentCode && input.confirmedBrandId && input.confirmedCategoryId && input.confirmedStoreId
          ? buildCameParentProductCreateIdempotencyKey({
              accountId: account.id,
              blingProductId,
              parentProductCode: parentCode,
              brandId: String(input.confirmedBrandId),
              categoryId: String(input.confirmedCategoryId),
              storeId: String(input.confirmedStoreId),
            })
          : null,
      productDerivative:
        parentCode && derivativeCode && input.confirmedStoreId
          ? buildCameProductDerivativeCreateIdempotencyKey({
              accountId: account.id,
              blingProductId,
              parentProductCode: parentCode,
              derivativeProductCode: derivativeCode,
              storeId: String(input.confirmedStoreId),
            })
          : null,
      price:
        derivativeCode && input.confirmedPriceTableId && input.confirmedPrice
          ? `${CAME_PRICE_UPDATE_SCOPE}:${account.id}:${blingProductId}:${derivativeCode}:${String(input.confirmedPriceTableId)}:${String(input.confirmedPrice)}`
          : null,
      stock:
        derivativeCode &&
        input.confirmedStockDepositId &&
        input.confirmedStockQuantity &&
        input.confirmedStockOperationType !== undefined &&
        input.confirmedStockOriginMovement !== undefined
          ? buildCameStockMovementIdempotencyKey({
              accountId: account.id,
              blingProductId,
              derivativeCode,
              depositId: input.confirmedStockDepositId,
              quantity: input.confirmedStockQuantity,
              tipoOperacao: input.confirmedStockOperationType,
              origemMovimento: input.confirmedStockOriginMovement,
            })
          : null,
      image:
        parentCode && derivativeCode
          ? `${CAME_IMAGE_UPLOAD_SCOPE}:${account.id}:${blingProductId}:${parentCode}:${derivativeCode}:<imageHashOrCanonicalKey>`
          : null,
      mapping: mappingKey,
      reusesPilotKeys: false,
    };
    const blockers = Array.from(
      new Set([
        ...(input.confirmationPhrase === expectedConfirmationPhrase
          ? []
          : ['CAME_CANDIDATE_MAPPING_CONFIRMATION_PHRASE_REQUIRED']),
        ...(input.confirmCodes === true ? [] : ['CAME_CANDIDATE_CODES_REQUIRE_CONFIRMATION']),
        ...parentValidation.blockers.map((code) => `PARENT_${code}`),
        ...derivativeValidation.blockers.map((code) => `DERIVATIVE_${code}`),
        ...(parentCode && derivativeCode && parentCode === derivativeCode
          ? ['CAME_CANDIDATE_PARENT_AND_DERIVATIVE_CODES_MUST_DIFFER']
          : []),
        ...(blingProductId !== CAME_PILOT_BLING_PRODUCT_ID &&
        derivativeCode === CAME_PILOT_DERIVATIVE_PRODUCT_CODE
          ? ['CAME_CANDIDATE_CANNOT_REUSE_PILOT_CODES']
          : []),
        ...(!input.confirmedBrandId ? ['CAME_CANDIDATE_BRAND_ID_REQUIRED'] : []),
        ...(!input.confirmedCategoryId ? ['CAME_CANDIDATE_CATEGORY_ID_REQUIRED'] : []),
        ...(!input.confirmedStoreId ? ['CAME_CANDIDATE_STORE_ID_REQUIRED'] : []),
        ...(!input.confirmedType ? ['CAME_CANDIDATE_TYPE_REQUIRED'] : []),
        ...(input.confirmedOriginFiscal === undefined
          ? ['CAME_CANDIDATE_ORIGIN_FISCAL_REQUIRED']
          : []),
        ...(!input.confirmedSizeDerivationId ? ['CAME_CANDIDATE_SIZE_DERIVATION_ID_REQUIRED'] : []),
        ...(!input.confirmedColorDerivationId
          ? ['CAME_CANDIDATE_COLOR_DERIVATION_ID_REQUIRED']
          : []),
        ...(!input.confirmedSizeDerivationItemId
          ? ['CAME_CANDIDATE_SIZE_DERIVATION_ITEM_ID_REQUIRED']
          : []),
        ...(!input.confirmedColorDerivationItemId
          ? ['CAME_CANDIDATE_COLOR_DERIVATION_ITEM_ID_REQUIRED']
          : []),
        ...(!input.confirmedSizeValue ? ['CAME_CANDIDATE_SIZE_VALUE_REQUIRED'] : []),
        ...(!input.confirmedColorValue ? ['CAME_CANDIDATE_COLOR_VALUE_REQUIRED'] : []),
        ...(!input.confirmedPriceTableId ? ['CAME_CANDIDATE_PRICE_TABLE_ID_REQUIRED'] : []),
        ...(!input.confirmedPrice ? ['CAME_CANDIDATE_PRICE_REQUIRED'] : []),
        ...(!input.confirmedStockDepositId ? ['CAME_CANDIDATE_STOCK_DEPOSIT_ID_REQUIRED'] : []),
        ...(!input.confirmedStockQuantity ? ['CAME_CANDIDATE_STOCK_QUANTITY_REQUIRED'] : []),
        ...(!input.confirmedStockType ? ['CAME_CANDIDATE_STOCK_TYPE_REQUIRED'] : []),
        ...(input.confirmedStockOperationType === undefined
          ? ['CAME_CANDIDATE_STOCK_OPERATION_TYPE_REQUIRED']
          : []),
        ...(input.confirmedStockOriginMovement === undefined
          ? ['CAME_CANDIDATE_STOCK_ORIGIN_MOVEMENT_REQUIRED']
          : []),
        ...(!input.confirmedImageTarget ? ['CAME_CANDIDATE_IMAGE_TARGET_REQUIRED'] : []),
        ...(this.hasWildcardCameAllowlist()
          ? ['CAME_CANDIDATE_WILDCARD_ALLOWLIST_NOT_ALLOWED']
          : []),
      ]),
    );
    const camePlanPreview = {
      mappingStatus: blockers.length === 0 ? 'VALIDATED_LOCAL' : 'BLOCKED',
      proposedParentProductCode: parentCode || null,
      proposedDerivativeProductCode: derivativeCode || null,
      sourceSku: candidate.sku,
      normalizedSlug: normalizeMagazordCode(candidate.sku ?? candidate.nome ?? ''),
      proposedName: confirmedMapping.name,
      brandId: confirmedMapping.brandId,
      categoryId: confirmedMapping.categoryId,
      storeId: confirmedMapping.storeId,
      type: confirmedMapping.type,
      originFiscal: confirmedMapping.originFiscal,
      derivationIds: [confirmedMapping.sizeDerivationId, confirmedMapping.colorDerivationId].filter(
        (value): value is number => typeof value === 'number',
      ),
      derivationItemIds: [
        confirmedMapping.sizeDerivationItemId,
        confirmedMapping.colorDerivationItemId,
      ].filter((value): value is number => typeof value === 'number'),
      sizeValue: confirmedMapping.sizeValue,
      colorValue: confirmedMapping.colorValue,
      priceCandidate: confirmedMapping.priceValue,
      stockCandidate: confirmedMapping.stockQuantity,
      imageTarget: confirmedMapping.imageTarget,
    };

    return {
      validationType: forLocalSave
        ? 'CAME_CANDIDATE_MAPPING_CONFIRM_LOCAL_PREFLIGHT'
        : 'CAME_CANDIDATE_MAPPING_VALIDATE',
      blingProductId,
      sourceBlingAccountId: account.id,
      blingProduct: {
        id: rawProduct.id,
        sku: candidate.sku,
        nome: candidate.nome,
        price: candidate.price,
        stock: candidate.stock,
        rawKeys: rawKeys(rawProduct),
      },
      confirmedMapping,
      camePlanPreview,
      idempotencyPreview,
      mappingKey,
      requestPreviews: {
        parentProduct: { method: 'POST', providerPath: CAME_PARENT_PRODUCT_CREATE_PROVIDER_PATH },
        productDerivative: {
          method: 'POST',
          providerPath: parentCode ? `/api/v2/site/produto/${parentCode}/derivacao` : null,
        },
        price: { method: 'POST', providerPath: CAME_PRICE_CREATE_PROVIDER_PATH },
        stock: { method: 'POST', providerPath: CAME_STOCK_MOVEMENT_CREATE_PROVIDER_PATH },
        imageUpload: { method: 'POST', providerPath: CAME_IMAGE_MEDIA_UPLOAD_PROVIDER_PATH },
        imageRelation: {
          method: 'POST',
          providerPath:
            parentCode && derivativeCode
              ? CAME_IMAGE_DERIVATIVE_MEDIA_PROVIDER_PATH.replace(
                  '{codigoProduto}',
                  parentCode,
                ).replace('{codigo}', derivativeCode)
              : null,
        },
      },
      blockers,
      warnings: ['CAME_CANDIDATE_MAPPING_LOCAL_ONLY_NO_PROVIDER_WRITE'],
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  private buildCameCandidateMappingKey(
    accountId: string,
    blingProductId: string,
    parentProductCode: string,
    derivativeProductCode: string,
  ) {
    return `${CAME_CANDIDATE_MAPPING_SCOPE}:${accountId}:${blingProductId}:${parentProductCode}:${derivativeProductCode}`;
  }

  private async findConfirmedCameCandidateMapping(accountId: string, blingProductId: string) {
    return this.database.idempotencyKey.findFirst({
      where: {
        accountId,
        scope: CAME_CANDIDATE_MAPPING_SCOPE,
        entityId: blingProductId,
        status: 'COMPLETED',
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  private buildCameCandidateReadinessFromConfirmedMapping(input: {
    account: { id: string; slug: string };
    blingProductId: string;
    rawProduct: BlingProductRaw;
    candidate: ReturnType<CameCatalogPrepService['toCandidate']>;
    rawImages: unknown[];
    imagePlan: ReturnType<CameCatalogPrepService['buildCameImagePlan']>;
    mappingRecord: CameCandidateMappingRecord;
  }) {
    const metadata = isRecord(input.mappingRecord.metadata) ? input.mappingRecord.metadata : {};
    const mapping = readRecordField(metadata, 'mapping') ?? {};
    const storedPlan = readRecordField(metadata, 'camePlanPreview') ?? {};
    const storedIdempotency = readRecordField(metadata, 'idempotencyPreview') ?? {};
    const parentProductCode = readStringField(mapping, 'parentProductCode') ?? '';
    const derivativeProductCode = readStringField(mapping, 'derivativeProductCode') ?? '';
    const name = readStringField(mapping, 'name') ?? input.candidate.nome ?? '';
    const brandId = readNumberField(mapping, 'brandId');
    const categoryId = readNumberField(mapping, 'categoryId');
    const storeId = readNumberField(mapping, 'storeId');
    const type = readNumberField(mapping, 'type');
    const originFiscal = readNumberField(mapping, 'originFiscal');
    const sizeDerivationId = readNumberField(mapping, 'sizeDerivationId');
    const colorDerivationId = readNumberField(mapping, 'colorDerivationId');
    const sizeDerivationItemId = readNumberField(mapping, 'sizeDerivationItemId');
    const colorDerivationItemId = readNumberField(mapping, 'colorDerivationItemId');
    const sizeValue = readStringField(mapping, 'sizeValue') ?? '';
    const colorValue = readStringField(mapping, 'colorValue') ?? '';
    const priceTableId = readNumberField(mapping, 'priceTableId');
    const priceValue = readNumberField(mapping, 'priceValue');
    const stockDepositId = readNumberField(mapping, 'stockDepositId');
    const stockQuantity = readNumberField(mapping, 'stockQuantity');
    const stockType = readNumberField(mapping, 'stockType');
    const stockOperationType = readNumberField(mapping, 'stockOperationType');
    const stockOriginMovement = readNumberField(mapping, 'stockOriginMovement');
    const imageTarget = readStringField(mapping, 'imageTarget') ?? 'NONE';
    const derivativeName =
      colorValue && sizeValue ? `${name} - ${colorValue} - ${sizeValue}` : name;
    const imageRelationPath =
      parentProductCode && derivativeProductCode
        ? CAME_IMAGE_DERIVATIVE_MEDIA_PROVIDER_PATH.replace(
            '{codigoProduto}',
            parentProductCode,
          ).replace('{codigo}', derivativeProductCode)
        : null;
    const camePlanPreview = {
      ...storedPlan,
      mappingStatus: 'CONFIRMED_LOCAL',
      mappingId: input.mappingRecord.id,
      mappingKey: input.mappingRecord.key,
      proposedParentProductCode: parentProductCode || null,
      proposedDerivativeProductCode: derivativeProductCode || null,
      sourceSku: input.candidate.sku,
      normalizedSlug: normalizeMagazordCode(input.candidate.sku ?? input.candidate.nome ?? ''),
      proposedName: name || null,
      brandId: brandId ?? null,
      categoryId: categoryId ?? null,
      storeId: storeId ?? null,
      type: type ?? null,
      originFiscal: originFiscal ?? null,
      derivationIds: [sizeDerivationId, colorDerivationId].filter(
        (value): value is number => typeof value === 'number',
      ),
      derivationItemIds: [sizeDerivationItemId, colorDerivationItemId].filter(
        (value): value is number => typeof value === 'number',
      ),
      sizeValue,
      colorValue,
      priceCandidate: priceValue ?? null,
      stockCandidate: stockQuantity ?? null,
      imageTarget,
      missingRequiredFields: [],
      confidence: 'HIGH_OPERATOR_CONFIRMED_LOCAL_MAPPING',
    };

    return {
      readinessType: 'CAME_CANDIDATE_READINESS',
      blingProductId: input.blingProductId,
      sourceBlingAccountId: input.account.id,
      sourceBlingAccountSlug: input.account.slug,
      candidateStatus: 'MAPPING_CONFIRMED_READY_FOR_PREFLIGHT',
      mappingStatus: 'CONFIRMED_LOCAL',
      mappingId: input.mappingRecord.id,
      mappingKey: input.mappingRecord.key,
      mappingStorage: {
        scope: CAME_CANDIDATE_MAPPING_SCOPE,
        databaseStatus: input.mappingRecord.status,
        operationalStatus: 'CONFIRMED_LOCAL',
        confirmedAt: readStringField(metadata, 'confirmedAt') ?? input.mappingRecord.completedAt,
        confirmedBy: readStringField(metadata, 'confirmedBy') ?? null,
      },
      blingProduct: {
        id: input.rawProduct.id,
        nome: input.candidate.nome,
        sku: input.candidate.sku,
        price: input.candidate.price,
        stock: input.candidate.stock,
        situation: input.candidate.situation,
        active: input.candidate.active,
        rawKeys: rawKeys(input.rawProduct),
        images: {
          rawCount: input.rawImages.length,
          selectedCount: input.imagePlan.selectedImages.length,
          ignoredCount: input.imagePlan.ignoredImages.length,
        },
      },
      camePlanPreview,
      steps: {
        parentProduct: {
          status: 'MAPPING_CONFIRMED_REAL_DISABLED',
          requestPreview: {
            method: 'POST',
            providerPath: CAME_PARENT_PRODUCT_CREATE_PROVIDER_PATH,
            retryEnabled: false,
          },
          payloadPreview: {
            codigo: parentProductCode,
            nome: name,
            marca: brandId,
            tipo: type,
            origemFiscal: originFiscal,
            ativo: true,
            categorias: categoryId ? [categoryId] : [],
            derivacoes: [sizeDerivationId, colorDerivationId].filter(
              (value): value is number => typeof value === 'number',
            ),
            produtoLoja: storeId ? [{ loja: storeId }] : [],
          },
          executionBlocked: true,
          blockers: ['CAME_PARENT_PRODUCT_REAL_DISABLED'],
          writesPerformed: false,
          providerWritesPerformed: false,
        },
        productDerivative: {
          status: 'MAPPING_CONFIRMED_REAL_DISABLED',
          requestPreview: {
            method: 'POST',
            providerPath: `/api/v2/site/produto/${parentProductCode}/derivacao`,
            retryEnabled: false,
          },
          payloadPreview: {
            codigo: derivativeProductCode,
            nome: derivativeName,
            ativo: true,
            derivacoes: [
              {
                derivacao: sizeDerivationId,
                derivacaoItemId: sizeDerivationItemId,
                valor: sizeValue,
              },
              {
                derivacao: colorDerivationId,
                derivacaoItemId: colorDerivationItemId,
                valor: colorValue,
              },
            ],
            lojas: storeId ? [storeId] : [],
          },
          executionBlocked: true,
          blockers: ['CAME_PRODUCT_DERIVATIVE_REAL_DISABLED'],
          writesPerformed: false,
          providerWritesPerformed: false,
        },
        price: {
          status: 'MAPPING_CONFIRMED_REAL_DISABLED',
          requestPreview: {
            method: 'POST',
            providerPath: CAME_PRICE_CREATE_PROVIDER_PATH,
            retryEnabled: false,
          },
          payloadPreview: [
            {
              produto: derivativeProductCode,
              tabelaPreco: priceTableId,
              precoVenda: priceValue,
            },
          ],
          executionBlocked: true,
          blockers: ['CAME_PRICE_REAL_DISABLED'],
          writesPerformed: false,
          providerWritesPerformed: false,
        },
        stock: {
          status: 'MAPPING_CONFIRMED_REAL_DISABLED',
          requestPreview: {
            method: 'POST',
            providerPath: CAME_STOCK_MOVEMENT_CREATE_PROVIDER_PATH,
            retryEnabled: false,
          },
          payloadPreview: {
            produto: derivativeProductCode,
            deposito: stockDepositId,
            quantidade: stockQuantity,
            tipo: stockType,
            tipoOperacao: stockOperationType,
            origemMovimento: stockOriginMovement,
            observacao: stockDepositId
              ? `Piloto controlado CAME KIDS deposito ${String(stockDepositId)}`
              : null,
          },
          executionBlocked: true,
          blockers: ['CAME_STOCK_MOVEMENT_REAL_DISABLED'],
          writesPerformed: false,
          providerWritesPerformed: false,
        },
        image: {
          status:
            imageTarget === 'NONE'
              ? 'MAPPING_CONFIRMED_IMAGE_SKIPPED'
              : 'MAPPING_CONFIRMED_REAL_DISABLED',
          requestPreview: {
            upload: {
              method: 'POST',
              providerPath: CAME_IMAGE_MEDIA_UPLOAD_PROVIDER_PATH,
              retryEnabled: false,
            },
            relation: {
              method: 'POST',
              providerPath: imageRelationPath,
              retryEnabled: false,
            },
          },
          payloadPreview:
            imageTarget === 'NONE'
              ? null
              : {
                  upload: { midiaFile: '[BINARY_OR_BASE64_OMITTED_IN_MAPPING_READINESS]' },
                  relation: { midiaId: ['[MEDIA_ID_RETURNED_BY_FUTURE_UPLOAD]'] },
                },
          executionBlocked: true,
          blockers: imageTarget === 'NONE' ? [] : ['CAME_IMAGE_REAL_DISABLED'],
          writesPerformed: false,
          providerWritesPerformed: false,
        },
      },
      idempotencyPreview: {
        ...storedIdempotency,
        reusesPilotKeys: false,
      },
      generalizationAudit: {
        status: 'CONFIRMED_LOCAL_MAPPING_USED',
        pilotHardcodedFieldReportIncluded: false,
        reason:
          'Confirmed candidate readiness omits pilot literals to keep second-product previews isolated from the completed pilot derivative.',
      },
      flags: this.getCameCatalogRealFlagsSnapshot(),
      blockers: [],
      warnings: ['CAME_CANDIDATE_MAPPING_CONFIRMED_LOCAL_READ_ONLY'],
      nextRecommendedAction:
        'Mapping local confirmado. Rodar preflights especificos do novo produto e revisar allowlists antes de qualquer janela real.',
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  private hasWildcardCameAllowlist() {
    return [
      ...this.config.cameParentProductAllowedCodes,
      ...this.config.cameProductDerivativeAllowedCodes,
      ...this.config.camePriceAllowedDerivativeCodes,
      ...this.config.cameStockMovementAllowedDerivativeCodes,
      ...this.config.cameStockMovementAllowedDepositIds,
      ...this.config.cameStockMovementAllowedOriginMovements,
      ...this.config.cameImageAllowedDerivativeCodes,
      ...this.config.cameImageAllowedParentCodes,
    ].some((value) => value.trim() === '*');
  }

  private async safePostDerivativePlan(blingProductId: string) {
    try {
      return await this.cameCatalogPlan(
        blingProductId,
        this.buildDefaultProductDerivativePlanInput(),
      );
    } catch (error) {
      const diagnostic = sanitizeDiagnosticError(error);
      return {
        blingProductId,
        sourceBlingAccountId: CAME_ACCOUNT_ID,
        selectedBlingProduct: {
          id: blingProductId,
          sku: null,
          codigo: null,
          nome: 'Vestido Infantil Blogueira Gatinhos Verão Confortável Bonito',
          variations: [],
          price: null,
          stock: null,
          diagnostic,
        },
        parentProduct: {
          codigoPaiCandidate: CAME_PILOT_PARENT_PRODUCT_CODE,
          nome: 'Vestido Infantil Blogueira Gatinhos Verão Confortável Bonito',
          marca: Number(CAME_PILOT_BRAND_ID),
          tipo: 1,
          origemFiscal: 0,
          originFiscalMeaning: 'Nacional, exceto as indicadas nos códigos 3 a 5',
          originFiscalSource: 'FALLBACK_AFTER_READ_DIAGNOSTIC',
          categorias: [Number(CAME_PILOT_CATEGORY_ID)],
          produtoLoja: [{ loja: Number(this.config.cameMagazordStoreId || '1') }],
          derivacoes: [
            Number(this.config.cameMagazordSizeDerivationId || '2'),
            Number(this.config.cameMagazordColorDerivationId || '1'),
          ],
        },
        productDerivative: {
          endpoint: `/api/v2/site/produto/${CAME_PILOT_PARENT_PRODUCT_CODE}/derivacao`,
          codigoProdutoPath: CAME_PILOT_PARENT_PRODUCT_CODE,
          codigoDerivacaoCandidate: CAME_PILOT_DERIVATIVE_PRODUCT_CODE,
          nome: 'Vestido Infantil Blogueira Gatinhos Verão Confortável Bonito - Cinza - 4',
          derivacoes: [
            {
              derivacao: Number(this.config.cameMagazordSizeDerivationId || '2'),
              derivacaoItemId: Number(this.config.cameMagazordSizeDerivationItemId || '21'),
              valor: '4',
            },
            {
              derivacao: Number(this.config.cameMagazordColorDerivationId || '1'),
              derivacaoItemId: Number(this.config.cameMagazordColorDerivationItemId || '158'),
              valor: 'Cinza',
            },
          ],
          lojas: [Number(this.config.cameMagazordStoreId || '1')],
        },
        productDerivativePayloadPreview: {
          endpoint: `/api/v2/site/produto/${CAME_PILOT_PARENT_PRODUCT_CODE}/derivacao`,
          codigo: CAME_PILOT_DERIVATIVE_PRODUCT_CODE,
          nome: 'Vestido Infantil Blogueira Gatinhos Verão Confortável Bonito - Cinza - 4',
          ativo: true,
          derivacoes: [
            {
              derivacao: Number(this.config.cameMagazordSizeDerivationId || '2'),
              derivacaoItemId: Number(this.config.cameMagazordSizeDerivationItemId || '21'),
              valor: '4',
            },
            {
              derivacao: Number(this.config.cameMagazordColorDerivationId || '1'),
              derivacaoItemId: Number(this.config.cameMagazordColorDerivationItemId || '158'),
              valor: 'Cinza',
            },
          ],
          lojas: [Number(this.config.cameMagazordStoreId || '1')],
        },
        lojaIdCandidate: {
          value: this.config.cameMagazordStoreId || '1',
          source: 'FALLBACK_AFTER_READ_DIAGNOSTIC',
          confidence: 'PILOT_CONSTANTS',
        },
        blockers: ['CAME_POST_DERIVATIVE_BLING_READ_DIAGNOSTIC'],
        warnings: ['CAME_POST_DERIVATIVE_USED_SAFE_FALLBACK_PLAN'],
        writesPerformed: false,
        providerWritesPerformed: false,
      } as unknown as Awaited<ReturnType<CameCatalogPrepService['cameCatalogPlan']>>;
    }
  }

  private async safeReadCurrentCamePrice(derivativeCode: string, tabelaPreco: string) {
    const providerPath = tabelaPreco
      ? `${CAME_PRICE_LIST_PROVIDER_PATH}?tabelaPreco=${encodeURIComponent(
          tabelaPreco,
        )}&produto=${encodeURIComponent(derivativeCode)}&limit=20`
      : `${CAME_PRICE_LIST_PROVIDER_PATH}?produto=${encodeURIComponent(derivativeCode)}&limit=20`;
    if (!tabelaPreco) {
      return {
        attempted: false,
        readPathAvailable: true,
        providerPath,
        method: 'GET',
        found: false,
        statusCode: null,
        responseSummary: null,
        rawKeys: [],
        diagnostic: {
          errorCode: 'CAME_PRICE_TABLE_NOT_CONFIRMED',
          errorMessage: 'GET /api/v1/listPreco requires tabelaPreco for this readiness.',
        },
      };
    }
    const startedAt = Date.now();
    try {
      const read = await this.magazordPrices.listPrices(CAME_ACCOUNT_ID, {
        tabelaPreco,
        produto: derivativeCode,
        limit: 20,
      });
      return {
        attempted: true,
        readPathAvailable: true,
        providerPath: read.providerPath,
        method: 'GET',
        found: read.found,
        statusCode: read.statusCode,
        durationMs: read.durationMs ?? Date.now() - startedAt,
        responseSummary: read.found ? sanitizeProviderResponseSummary(read.response) : null,
        response: sanitizeJsonForDiagnostics(read.response),
        rawKeys: rawKeys(read.response),
        diagnostic: null,
      };
    } catch (error) {
      const diagnostic = buildProductProviderLookupErrorDiagnostic(error);
      return {
        attempted: true,
        readPathAvailable: true,
        providerPath,
        method: 'GET',
        found: false,
        statusCode: diagnostic.statusCode,
        durationMs: Date.now() - startedAt,
        responseSummary: null,
        rawKeys: diagnostic.rawKeys,
        diagnostic,
      };
    }
  }

  private async safeReadCamePriceTables() {
    const providerPath = `${CAME_PRICE_TABLE_LIST_PROVIDER_PATH}?ativo=1&limit=50&page=1`;
    const startedAt = Date.now();
    try {
      const read = await this.magazordPrices.listPriceTables(CAME_ACCOUNT_ID, {
        active: true,
        limit: 50,
        page: 1,
      });
      return {
        attempted: true,
        readPathAvailable: true,
        providerPath: read.providerPath,
        method: 'GET',
        found: read.found,
        statusCode: read.statusCode,
        durationMs: read.durationMs ?? Date.now() - startedAt,
        responseSummary: read.found ? sanitizeProviderResponseSummary(read.response) : null,
        response: sanitizeJsonForDiagnostics(read.response),
        rawKeys: rawKeys(read.response),
        diagnostic: null,
      };
    } catch (error) {
      const diagnostic = buildProductProviderLookupErrorDiagnostic(error);
      return {
        attempted: true,
        readPathAvailable: true,
        providerPath,
        method: 'GET',
        found: false,
        statusCode: diagnostic.statusCode,
        durationMs: Date.now() - startedAt,
        responseSummary: null,
        rawKeys: diagnostic.rawKeys,
        diagnostic,
      };
    }
  }

  private async safeReadCamePriceTableItems(
    tabelaPrecoId: string | undefined,
    derivativeCode: string,
  ) {
    const providerPath = tabelaPrecoId
      ? `${CAME_PRICE_TABLE_ITEM_LIST_PROVIDER_PATH}?tabela_preco_id=${encodeURIComponent(
          tabelaPrecoId,
        )}&produto=${encodeURIComponent(derivativeCode)}&limit=50&page=1`
      : `${CAME_PRICE_TABLE_ITEM_LIST_PROVIDER_PATH}?produto=${encodeURIComponent(
          derivativeCode,
        )}&limit=50&page=1`;
    const startedAt = Date.now();
    try {
      const read = await this.magazordPrices.listPriceTableItems(CAME_ACCOUNT_ID, {
        tabelaPrecoId,
        produto: derivativeCode,
        limit: 50,
        page: 1,
      });
      return {
        attempted: true,
        readPathAvailable: true,
        providerPath: read.providerPath,
        method: 'GET',
        found: read.found,
        statusCode: read.statusCode,
        durationMs: read.durationMs ?? Date.now() - startedAt,
        responseSummary: read.found ? sanitizeProviderResponseSummary(read.response) : null,
        response: sanitizeJsonForDiagnostics(read.response),
        rawKeys: rawKeys(read.response),
        diagnostic: null,
      };
    } catch (error) {
      const diagnostic = buildProductProviderLookupErrorDiagnostic(error);
      return {
        attempted: true,
        readPathAvailable: true,
        providerPath,
        method: 'GET',
        found: false,
        statusCode: diagnostic.statusCode,
        durationMs: Date.now() - startedAt,
        responseSummary: null,
        rawKeys: diagnostic.rawKeys,
        diagnostic,
      };
    }
  }

  private async safeReadCurrentCameStock(derivativeCode: string) {
    const providerPath = `${CAME_STOCK_LIST_PROVIDER_PATH}?produto=${encodeURIComponent(
      derivativeCode,
    )}&deposito=${CAME_TARGET_DEPOSIT_ID}&limit=20`;
    const startedAt = Date.now();
    try {
      const read = await this.magazordStocks.listStock(CAME_ACCOUNT_ID, {
        produto: derivativeCode,
        deposito: CAME_TARGET_DEPOSIT_ID,
        limit: 20,
      });
      return {
        attempted: true,
        readPathAvailable: true,
        providerPath: read.providerPath,
        method: 'GET',
        found: read.found,
        statusCode: read.statusCode,
        durationMs: read.durationMs ?? Date.now() - startedAt,
        responseSummary: read.found ? sanitizeProviderResponseSummary(read.response) : null,
        response: sanitizeJsonForDiagnostics(read.response),
        rawKeys: rawKeys(read.response),
        diagnostic: null,
      };
    } catch (error) {
      const diagnostic = buildProductProviderLookupErrorDiagnostic(error);
      return {
        attempted: true,
        readPathAvailable: true,
        providerPath,
        method: 'GET',
        found: false,
        statusCode: diagnostic.statusCode,
        durationMs: Date.now() - startedAt,
        responseSummary: null,
        rawKeys: diagnostic.rawKeys,
        diagnostic,
      };
    }
  }

  private async safeReadRecentCameStockMovements(derivativeCode: string) {
    const providerPath = `${CAME_STOCK_MOVEMENT_LIST_PROVIDER_PATH}?produto=${encodeURIComponent(
      derivativeCode,
    )}&deposito=${CAME_TARGET_DEPOSIT_ID}&limit=20`;
    const startedAt = Date.now();
    try {
      const read = await this.magazordStocks.listStockMovements(CAME_ACCOUNT_ID, {
        produto: derivativeCode,
        deposito: CAME_TARGET_DEPOSIT_ID,
        limit: 20,
      });
      return {
        attempted: true,
        readPathAvailable: true,
        providerPath: read.providerPath,
        method: 'GET',
        found: read.found,
        statusCode: read.statusCode,
        durationMs: read.durationMs ?? Date.now() - startedAt,
        responseSummary: read.found ? sanitizeProviderResponseSummary(read.response) : null,
        response: sanitizeJsonForDiagnostics(read.response),
        rawKeys: rawKeys(read.response),
        diagnostic: null,
      };
    } catch (error) {
      const diagnostic = buildProductProviderLookupErrorDiagnostic(error);
      return {
        attempted: true,
        readPathAvailable: true,
        providerPath,
        method: 'GET',
        found: false,
        statusCode: diagnostic.statusCode,
        durationMs: Date.now() - startedAt,
        responseSummary: null,
        rawKeys: diagnostic.rawKeys,
        diagnostic,
      };
    }
  }

  private async findExistingProductCreateExecution(idempotencyKey: string) {
    try {
      return await this.database.syncLog.findFirst({
        where: {
          accountId: CAME_ACCOUNT_ID,
          entity: 'CAME_PRODUCT_CREATE',
          entityId: idempotencyKey,
          action: 'EXECUTE_REAL_CONTROLLED',
          status: 'SUCCESS',
        },
      });
    } catch {
      return null;
    }
  }

  private async findBlockingProductCreateAttempt(idempotencyKey: string) {
    const [idempotencyRecord, uncertainSyncLog] = await Promise.all([
      this.findProductCreateIdempotencyKey(idempotencyKey),
      this.findUncertainProductCreateSyncLog(idempotencyKey),
    ]);
    const alreadyExecuted = idempotencyRecord?.status === 'COMPLETED';
    const idempotencyUncertain =
      idempotencyRecord?.status === 'FAILED' && hasUncertainResultMetadata(idempotencyRecord);
    const metadata =
      idempotencyRecord?.metadata && typeof idempotencyRecord.metadata === 'object'
        ? (idempotencyRecord.metadata as Record<string, unknown>)
        : {};
    const previousFailedProviderPath = readStringField(metadata, 'providerPath');
    const previousNonUncertainFailedAttemptFound =
      idempotencyRecord?.status === 'FAILED' && !hasUncertainResultMetadata(idempotencyRecord);
    const previousFailedAttemptFound =
      previousNonUncertainFailedAttemptFound &&
      (!previousFailedProviderPath ||
        previousFailedProviderPath === CAME_PARENT_PRODUCT_CREATE_PROVIDER_PATH);
    const previousLegacyPathFailedAttemptFound =
      previousNonUncertainFailedAttemptFound &&
      Boolean(
        previousFailedProviderPath &&
        previousFailedProviderPath !== CAME_PARENT_PRODUCT_CREATE_PROVIDER_PATH,
      );
    const previousUncertainAttemptFound = idempotencyUncertain || uncertainSyncLog !== null;
    const previousAttemptSummary = buildPreviousProductAttemptSummary(
      idempotencyRecord,
      uncertainSyncLog,
    );

    return {
      idempotencyKey: idempotencyRecord,
      syncLog: uncertainSyncLog,
      alreadyExecuted,
      previousFailedAttemptFound,
      previousLegacyPathFailedAttemptFound,
      previousLegacyProviderPath: previousFailedProviderPath,
      previousUncertainAttemptFound,
      previousAttemptSummary:
        previousUncertainAttemptFound || previousFailedAttemptFound || alreadyExecuted
          ? previousAttemptSummary
          : null,
      previousLegacyPathAttemptSummary: previousLegacyPathFailedAttemptFound
        ? previousAttemptSummary
        : null,
    };
  }

  private async findExistingParentProductCreateExecution(idempotencyKey: string) {
    try {
      return await this.database.syncLog.findFirst({
        where: {
          accountId: CAME_ACCOUNT_ID,
          entity: CAME_PARENT_PRODUCT_CREATE_SCOPE,
          entityId: idempotencyKey,
          action: 'EXECUTE_REAL_CONTROLLED',
          status: 'SUCCESS',
        },
      });
    } catch {
      return null;
    }
  }

  private async findBlockingParentProductCreateAttempt(idempotencyKey: string) {
    const [idempotencyRecord, uncertainSyncLog] = await Promise.all([
      this.findParentProductCreateIdempotencyKey(idempotencyKey),
      this.findUncertainParentProductCreateSyncLog(idempotencyKey),
    ]);
    const alreadyExecuted = idempotencyRecord?.status === 'COMPLETED';
    const idempotencyUncertain =
      idempotencyRecord?.status === 'FAILED' && hasUncertainResultMetadata(idempotencyRecord);
    const metadata =
      idempotencyRecord?.metadata && typeof idempotencyRecord.metadata === 'object'
        ? (idempotencyRecord.metadata as Record<string, unknown>)
        : {};
    const previousFailedProviderPath = readStringField(metadata, 'providerPath');
    const previousNonUncertainFailedAttemptFound =
      idempotencyRecord?.status === 'FAILED' && !hasUncertainResultMetadata(idempotencyRecord);
    const previousFailedAttemptFound =
      previousNonUncertainFailedAttemptFound &&
      (!previousFailedProviderPath ||
        previousFailedProviderPath === CAME_PARENT_PRODUCT_CREATE_PROVIDER_PATH);
    const previousLegacyPathFailedAttemptFound =
      previousNonUncertainFailedAttemptFound &&
      Boolean(
        previousFailedProviderPath &&
        previousFailedProviderPath !== CAME_PARENT_PRODUCT_CREATE_PROVIDER_PATH,
      );
    const previousUncertainAttemptFound = idempotencyUncertain || uncertainSyncLog !== null;
    const previousAttemptSummary = buildPreviousProductAttemptSummary(
      idempotencyRecord,
      uncertainSyncLog,
    );

    return {
      idempotencyKey: idempotencyRecord,
      syncLog: uncertainSyncLog,
      alreadyExecuted,
      previousFailedAttemptFound,
      previousLegacyPathFailedAttemptFound,
      previousLegacyProviderPath: previousFailedProviderPath,
      previousUncertainAttemptFound,
      previousAttemptSummary:
        previousUncertainAttemptFound || previousFailedAttemptFound || alreadyExecuted
          ? previousAttemptSummary
          : null,
      previousLegacyPathAttemptSummary: previousLegacyPathFailedAttemptFound
        ? previousAttemptSummary
        : null,
    };
  }

  private async findParentProductCreateIdempotencyKey(idempotencyKey: string) {
    try {
      return await this.database.idempotencyKey.findUnique({
        where: {
          accountId_scope_key: {
            accountId: CAME_ACCOUNT_ID,
            scope: CAME_PARENT_PRODUCT_CREATE_SCOPE,
            key: idempotencyKey,
          },
        },
      });
    } catch {
      return null;
    }
  }

  private async findProductDerivativeCreateIdempotencyKey(idempotencyKey: string) {
    try {
      return await this.database.idempotencyKey.findUnique({
        where: {
          accountId_scope_key: {
            accountId: CAME_ACCOUNT_ID,
            scope: CAME_PRODUCT_DERIVATIVE_CREATE_SCOPE,
            key: idempotencyKey,
          },
        },
      });
    } catch {
      return null;
    }
  }

  private async findExistingProductDerivativeCreateExecution(idempotencyKey: string) {
    try {
      return await this.database.syncLog.findFirst({
        where: {
          accountId: CAME_ACCOUNT_ID,
          entity: CAME_PRODUCT_DERIVATIVE_CREATE_SCOPE,
          entityId: idempotencyKey,
          action: 'EXECUTE_REAL_CONTROLLED',
          status: 'SUCCESS',
        },
        orderBy: { createdAt: 'desc' },
      });
    } catch {
      return null;
    }
  }

  private async findUncertainProductDerivativeCreateSyncLog(idempotencyKey: string) {
    try {
      return await this.database.syncLog.findFirst({
        where: {
          accountId: CAME_ACCOUNT_ID,
          entity: CAME_PRODUCT_DERIVATIVE_CREATE_SCOPE,
          entityId: idempotencyKey,
          action: 'EXECUTE_REAL_CONTROLLED',
          status: 'ERROR',
          errorCode: 'MAGAZORD_PRODUCT_DERIVATIVE_CREATE_PROVIDER_UNCERTAIN_RESULT',
        },
        orderBy: { createdAt: 'desc' },
      });
    } catch {
      return null;
    }
  }

  private async persistProductDerivativeCreateLock(
    idempotencyKey: string,
    payload: unknown,
    providerPath: string,
  ) {
    const metadata = {
      providerPath,
      method: 'POST',
      payloadSummary: summarizeProductDerivativeCreatePayload(payload),
    };
    return this.database.idempotencyKey.upsert({
      where: {
        accountId_scope_key: {
          accountId: CAME_ACCOUNT_ID,
          scope: CAME_PRODUCT_DERIVATIVE_CREATE_SCOPE,
          key: idempotencyKey,
        },
      },
      create: {
        accountId: CAME_ACCOUNT_ID,
        key: idempotencyKey,
        scope: CAME_PRODUCT_DERIVATIVE_CREATE_SCOPE,
        entity: CAME_PRODUCT_DERIVATIVE_CREATE_SCOPE,
        entityId: CAME_PILOT_BLING_PRODUCT_ID,
        status: 'LOCKED',
        lockedAt: new Date(),
        metadata: toOptionalPrismaJson(metadata),
      },
      update: {
        status: 'LOCKED',
        lockedAt: new Date(),
        metadata: toOptionalPrismaJson(metadata),
      },
    });
  }

  private async persistCompletedProductDerivativeCreateIdempotency(
    idempotencyKey: string,
    payload: unknown,
    providerPath: string,
    input: { providerResponse: unknown },
  ) {
    const metadata = {
      providerWritesPerformed: true,
      providerPath,
      method: 'POST',
      payloadSummary: summarizeProductDerivativeCreatePayload(payload),
      providerResponseSummary: sanitizeProviderResponseSummary(input.providerResponse),
    };
    return this.database.idempotencyKey.upsert({
      where: {
        accountId_scope_key: {
          accountId: CAME_ACCOUNT_ID,
          scope: CAME_PRODUCT_DERIVATIVE_CREATE_SCOPE,
          key: idempotencyKey,
        },
      },
      create: {
        accountId: CAME_ACCOUNT_ID,
        key: idempotencyKey,
        scope: CAME_PRODUCT_DERIVATIVE_CREATE_SCOPE,
        entity: CAME_PRODUCT_DERIVATIVE_CREATE_SCOPE,
        entityId: CAME_PILOT_BLING_PRODUCT_ID,
        status: 'COMPLETED',
        lockedAt: new Date(),
        completedAt: new Date(),
        metadata: toOptionalPrismaJson(metadata),
      },
      update: {
        status: 'COMPLETED',
        completedAt: new Date(),
        metadata: toOptionalPrismaJson(metadata),
      },
    });
  }

  private async persistFailedProductDerivativeCreateIdempotency(input: {
    idempotencyKey: string;
    payload: unknown;
    providerPath: string;
    providerError: ProductCreateProviderErrorSummary & {
      retryable?: boolean;
      nextRecommendedAction?: string;
    };
    uncertain: boolean;
  }) {
    const existing = await this.findProductDerivativeCreateIdempotencyKey(input.idempotencyKey);
    if (existing?.status === 'COMPLETED') {
      return existing;
    }
    const metadata = {
      uncertainResult: input.uncertain,
      providerWritesPerformed: true,
      manualVerificationRequired: input.uncertain,
      providerErrorCode: input.providerError.code,
      providerStatusCode: input.providerError.providerStatusCode,
      providerErrorMessage: input.providerError.providerErrorMessage ?? input.providerError.message,
      sanitizedProviderBody: input.providerError.sanitizedProviderBody,
      providerPath: input.providerPath,
      method: 'POST',
      payloadSummary: summarizeProductDerivativeCreatePayload(input.payload),
    };
    return this.database.idempotencyKey.upsert({
      where: {
        accountId_scope_key: {
          accountId: CAME_ACCOUNT_ID,
          scope: CAME_PRODUCT_DERIVATIVE_CREATE_SCOPE,
          key: input.idempotencyKey,
        },
      },
      create: {
        accountId: CAME_ACCOUNT_ID,
        key: input.idempotencyKey,
        scope: CAME_PRODUCT_DERIVATIVE_CREATE_SCOPE,
        entity: CAME_PRODUCT_DERIVATIVE_CREATE_SCOPE,
        entityId: CAME_PILOT_BLING_PRODUCT_ID,
        status: 'FAILED',
        lockedAt: new Date(),
        metadata: toOptionalPrismaJson(metadata),
      },
      update: {
        status: 'FAILED',
        metadata: toOptionalPrismaJson(metadata),
      },
    });
  }

  private async findUncertainParentProductCreateSyncLog(idempotencyKey: string) {
    try {
      return await this.database.syncLog.findFirst({
        where: {
          accountId: CAME_ACCOUNT_ID,
          entity: CAME_PARENT_PRODUCT_CREATE_SCOPE,
          entityId: idempotencyKey,
          action: 'EXECUTE_REAL_CONTROLLED',
          status: 'ERROR',
          errorCode: 'MAGAZORD_PARENT_PRODUCT_CREATE_PROVIDER_UNCERTAIN_RESULT',
        },
        orderBy: { createdAt: 'desc' },
      });
    } catch {
      return null;
    }
  }

  private async persistParentProductCreateLock(idempotencyKey: string, payload: unknown) {
    const metadata = {
      providerPath: CAME_PARENT_PRODUCT_CREATE_PROVIDER_PATH,
      method: 'POST',
      payloadSummary: summarizeParentProductCreatePayload(payload),
    };
    return this.database.idempotencyKey.upsert({
      where: {
        accountId_scope_key: {
          accountId: CAME_ACCOUNT_ID,
          scope: CAME_PARENT_PRODUCT_CREATE_SCOPE,
          key: idempotencyKey,
        },
      },
      create: {
        accountId: CAME_ACCOUNT_ID,
        key: idempotencyKey,
        scope: CAME_PARENT_PRODUCT_CREATE_SCOPE,
        entity: CAME_PARENT_PRODUCT_CREATE_SCOPE,
        entityId: CAME_PILOT_BLING_PRODUCT_ID,
        status: 'LOCKED',
        lockedAt: new Date(),
        metadata: toOptionalPrismaJson(metadata),
      },
      update: {
        status: 'LOCKED',
        lockedAt: new Date(),
        metadata: toOptionalPrismaJson(metadata),
      },
    });
  }

  private async persistCompletedParentProductCreateIdempotency(
    idempotencyKey: string,
    payload: unknown,
    input: { providerResponse: unknown },
  ) {
    const metadata = {
      providerWritesPerformed: true,
      providerPath: CAME_PARENT_PRODUCT_CREATE_PROVIDER_PATH,
      method: 'POST',
      payloadSummary: summarizeParentProductCreatePayload(payload),
      providerResponseSummary: sanitizeProviderResponseSummary(input.providerResponse),
    };
    return this.database.idempotencyKey.upsert({
      where: {
        accountId_scope_key: {
          accountId: CAME_ACCOUNT_ID,
          scope: CAME_PARENT_PRODUCT_CREATE_SCOPE,
          key: idempotencyKey,
        },
      },
      create: {
        accountId: CAME_ACCOUNT_ID,
        key: idempotencyKey,
        scope: CAME_PARENT_PRODUCT_CREATE_SCOPE,
        entity: CAME_PARENT_PRODUCT_CREATE_SCOPE,
        entityId: CAME_PILOT_BLING_PRODUCT_ID,
        status: 'COMPLETED',
        lockedAt: new Date(),
        completedAt: new Date(),
        metadata: toOptionalPrismaJson(metadata),
      },
      update: {
        status: 'COMPLETED',
        completedAt: new Date(),
        metadata: toOptionalPrismaJson(metadata),
      },
    });
  }

  private async persistFailedParentProductCreateIdempotency(input: {
    idempotencyKey: string;
    payload: unknown;
    providerError: ProductCreateProviderErrorSummary & {
      retryable?: boolean;
      nextRecommendedAction?: string;
    };
    uncertain: boolean;
  }) {
    const existing = await this.findParentProductCreateIdempotencyKey(input.idempotencyKey);
    if (existing?.status === 'COMPLETED') {
      return existing;
    }
    const metadata = {
      uncertainResult: input.uncertain,
      providerWritesPerformed: true,
      manualVerificationRequired: input.uncertain,
      providerErrorCode: input.providerError.code,
      providerStatusCode: input.providerError.providerStatusCode,
      providerErrorMessage: input.providerError.providerErrorMessage ?? input.providerError.message,
      sanitizedProviderBody: input.providerError.sanitizedProviderBody,
      providerPath: CAME_PARENT_PRODUCT_CREATE_PROVIDER_PATH,
      method: 'POST',
      payloadSummary: summarizeParentProductCreatePayload(input.payload),
    };
    return this.database.idempotencyKey.upsert({
      where: {
        accountId_scope_key: {
          accountId: CAME_ACCOUNT_ID,
          scope: CAME_PARENT_PRODUCT_CREATE_SCOPE,
          key: input.idempotencyKey,
        },
      },
      create: {
        accountId: CAME_ACCOUNT_ID,
        key: input.idempotencyKey,
        scope: CAME_PARENT_PRODUCT_CREATE_SCOPE,
        entity: CAME_PARENT_PRODUCT_CREATE_SCOPE,
        entityId: CAME_PILOT_BLING_PRODUCT_ID,
        status: 'FAILED',
        lockedAt: new Date(),
        metadata: toOptionalPrismaJson(metadata),
      },
      update: {
        status: 'FAILED',
        metadata: toOptionalPrismaJson(metadata),
      },
    });
  }

  private async findCamePriceUpdateIdempotencyKey(idempotencyKey: string) {
    try {
      return await this.database.idempotencyKey.findUnique({
        where: {
          accountId_scope_key: {
            accountId: CAME_ACCOUNT_ID,
            scope: CAME_PRICE_UPDATE_SCOPE,
            key: idempotencyKey,
          },
        },
      });
    } catch {
      return null;
    }
  }

  private async findExistingCamePriceUpdateExecution(idempotencyKey: string) {
    try {
      return await this.database.syncLog.findFirst({
        where: {
          accountId: CAME_ACCOUNT_ID,
          entity: CAME_PRICE_UPDATE_SCOPE,
          entityId: idempotencyKey,
          action: 'EXECUTE_REAL_CONTROLLED',
          status: 'SUCCESS',
        },
        orderBy: { createdAt: 'desc' },
      });
    } catch {
      return null;
    }
  }

  private async findUncertainCamePriceUpdateSyncLog(idempotencyKey: string) {
    try {
      return await this.database.syncLog.findFirst({
        where: {
          accountId: CAME_ACCOUNT_ID,
          entity: CAME_PRICE_UPDATE_SCOPE,
          entityId: idempotencyKey,
          action: 'EXECUTE_REAL_CONTROLLED',
          status: 'ERROR',
          errorCode: 'MAGAZORD_CAME_PRICE_PROVIDER_UNCERTAIN_RESULT',
        },
        orderBy: { createdAt: 'desc' },
      });
    } catch {
      return null;
    }
  }

  private async persistCamePriceUpdateLock(idempotencyKey: string, payload: unknown) {
    const metadata = {
      providerPath: CAME_PRICE_CREATE_PROVIDER_PATH,
      method: 'POST',
      payloadSummary: summarizeCamePricePayload(payload),
    };
    return this.database.idempotencyKey.upsert({
      where: {
        accountId_scope_key: {
          accountId: CAME_ACCOUNT_ID,
          scope: CAME_PRICE_UPDATE_SCOPE,
          key: idempotencyKey,
        },
      },
      create: {
        accountId: CAME_ACCOUNT_ID,
        key: idempotencyKey,
        scope: CAME_PRICE_UPDATE_SCOPE,
        entity: CAME_PRICE_UPDATE_SCOPE,
        entityId: CAME_PILOT_BLING_PRODUCT_ID,
        status: 'LOCKED',
        lockedAt: new Date(),
        metadata: toOptionalPrismaJson(metadata),
      },
      update: {
        status: 'LOCKED',
        lockedAt: new Date(),
        metadata: toOptionalPrismaJson(metadata),
      },
    });
  }

  private async persistCompletedCamePriceUpdateIdempotency(
    idempotencyKey: string,
    payload: unknown,
    input: { providerResponse: unknown },
  ) {
    const metadata = {
      providerWritesPerformed: true,
      providerPath: CAME_PRICE_CREATE_PROVIDER_PATH,
      method: 'POST',
      payloadSummary: summarizeCamePricePayload(payload),
      providerResponseSummary: sanitizeProviderResponseSummary(input.providerResponse),
    };
    return this.database.idempotencyKey.upsert({
      where: {
        accountId_scope_key: {
          accountId: CAME_ACCOUNT_ID,
          scope: CAME_PRICE_UPDATE_SCOPE,
          key: idempotencyKey,
        },
      },
      create: {
        accountId: CAME_ACCOUNT_ID,
        key: idempotencyKey,
        scope: CAME_PRICE_UPDATE_SCOPE,
        entity: CAME_PRICE_UPDATE_SCOPE,
        entityId: CAME_PILOT_BLING_PRODUCT_ID,
        status: 'COMPLETED',
        lockedAt: new Date(),
        completedAt: new Date(),
        metadata: toOptionalPrismaJson(metadata),
      },
      update: {
        status: 'COMPLETED',
        completedAt: new Date(),
        metadata: toOptionalPrismaJson(metadata),
      },
    });
  }

  private async persistFailedCamePriceUpdateIdempotency(input: {
    idempotencyKey: string;
    payload: unknown;
    providerError: ProductCreateProviderErrorSummary & {
      retryable?: boolean;
      nextRecommendedAction?: string;
    };
    uncertain: boolean;
  }) {
    const existing = await this.findCamePriceUpdateIdempotencyKey(input.idempotencyKey);
    if (existing?.status === 'COMPLETED') {
      return existing;
    }
    const metadata = {
      uncertainResult: input.uncertain,
      providerWritesPerformed: true,
      manualVerificationRequired: input.uncertain,
      providerErrorCode: input.providerError.code,
      providerStatusCode: input.providerError.providerStatusCode,
      providerErrorMessage: input.providerError.providerErrorMessage ?? input.providerError.message,
      sanitizedProviderBody: input.providerError.sanitizedProviderBody,
      providerPath: CAME_PRICE_CREATE_PROVIDER_PATH,
      method: 'POST',
      payloadSummary: summarizeCamePricePayload(input.payload),
    };
    return this.database.idempotencyKey.upsert({
      where: {
        accountId_scope_key: {
          accountId: CAME_ACCOUNT_ID,
          scope: CAME_PRICE_UPDATE_SCOPE,
          key: input.idempotencyKey,
        },
      },
      create: {
        accountId: CAME_ACCOUNT_ID,
        key: input.idempotencyKey,
        scope: CAME_PRICE_UPDATE_SCOPE,
        entity: CAME_PRICE_UPDATE_SCOPE,
        entityId: CAME_PILOT_BLING_PRODUCT_ID,
        status: 'FAILED',
        lockedAt: new Date(),
        metadata: toOptionalPrismaJson(metadata),
      },
      update: {
        status: 'FAILED',
        metadata: toOptionalPrismaJson(metadata),
      },
    });
  }

  private async findProductCreateIdempotencyKey(idempotencyKey: string) {
    try {
      return await this.database.idempotencyKey.findUnique({
        where: {
          accountId_scope_key: {
            accountId: CAME_ACCOUNT_ID,
            scope: CAME_PRODUCT_CREATE_SCOPE,
            key: idempotencyKey,
          },
        },
      });
    } catch {
      return null;
    }
  }

  private async findUncertainProductCreateSyncLog(idempotencyKey: string) {
    try {
      return await this.database.syncLog.findFirst({
        where: {
          accountId: CAME_ACCOUNT_ID,
          entity: 'CAME_PRODUCT_CREATE',
          entityId: idempotencyKey,
          action: 'EXECUTE_REAL_CONTROLLED',
          status: 'ERROR',
          errorCode: 'MAGAZORD_PRODUCT_CREATE_PROVIDER_UNCERTAIN_RESULT',
        },
        orderBy: { createdAt: 'desc' },
      });
    } catch {
      return null;
    }
  }

  private async persistProductCreateLock(idempotencyKey: string, payload: unknown) {
    const metadata = {
      providerPath: this.config.magazordProductsPath,
      method: 'POST',
      payloadSummary: summarizeProductCreatePayload(payload),
    };
    return this.database.idempotencyKey.upsert({
      where: {
        accountId_scope_key: {
          accountId: CAME_ACCOUNT_ID,
          scope: CAME_PRODUCT_CREATE_SCOPE,
          key: idempotencyKey,
        },
      },
      create: {
        accountId: CAME_ACCOUNT_ID,
        key: idempotencyKey,
        scope: CAME_PRODUCT_CREATE_SCOPE,
        entity: 'CAME_PRODUCT_CREATE',
        entityId: CAME_PILOT_BLING_PRODUCT_ID,
        status: 'LOCKED',
        lockedAt: new Date(),
        metadata: toOptionalPrismaJson(metadata),
      },
      update: {
        status: 'LOCKED',
        lockedAt: new Date(),
        metadata: toOptionalPrismaJson(metadata),
      },
    });
  }

  private async persistCompletedProductCreateIdempotency(
    idempotencyKey: string,
    payload: unknown,
    input: { providerResponse: unknown },
  ) {
    const metadata = {
      providerWritesPerformed: true,
      providerPath: this.config.magazordProductsPath,
      method: 'POST',
      payloadSummary: summarizeProductCreatePayload(payload),
      providerResponseSummary: sanitizeProviderResponseSummary(input.providerResponse),
    };
    return this.database.idempotencyKey.upsert({
      where: {
        accountId_scope_key: {
          accountId: CAME_ACCOUNT_ID,
          scope: CAME_PRODUCT_CREATE_SCOPE,
          key: idempotencyKey,
        },
      },
      create: {
        accountId: CAME_ACCOUNT_ID,
        key: idempotencyKey,
        scope: CAME_PRODUCT_CREATE_SCOPE,
        entity: 'CAME_PRODUCT_CREATE',
        entityId: CAME_PILOT_BLING_PRODUCT_ID,
        status: 'COMPLETED',
        lockedAt: new Date(),
        completedAt: new Date(),
        metadata: toOptionalPrismaJson(metadata),
      },
      update: {
        status: 'COMPLETED',
        completedAt: new Date(),
        metadata: toOptionalPrismaJson(metadata),
      },
    });
  }

  private async persistUncertainProductCreateIdempotency(input: {
    idempotencyKey: string;
    payload: unknown;
    providerError: ProductCreateProviderErrorSummary;
  }) {
    const existing = await this.findProductCreateIdempotencyKey(input.idempotencyKey);
    if (existing?.status === 'COMPLETED') {
      return existing;
    }
    const metadata = buildUncertainProductCreateMetadata(input.payload, input.providerError);
    return this.database.idempotencyKey.upsert({
      where: {
        accountId_scope_key: {
          accountId: CAME_ACCOUNT_ID,
          scope: CAME_PRODUCT_CREATE_SCOPE,
          key: input.idempotencyKey,
        },
      },
      create: {
        accountId: CAME_ACCOUNT_ID,
        key: input.idempotencyKey,
        scope: CAME_PRODUCT_CREATE_SCOPE,
        entity: 'CAME_PRODUCT_CREATE',
        entityId: CAME_PILOT_BLING_PRODUCT_ID,
        status: 'FAILED',
        lockedAt: new Date(),
        metadata: toOptionalPrismaJson(metadata),
      },
      update: {
        status: 'FAILED',
        metadata: toOptionalPrismaJson(metadata),
      },
    });
  }

  private async findBlockingStockMovementAttempt(idempotencyKey: string) {
    const [idempotencyRecord, uncertainSyncLog] = await Promise.all([
      this.findStockMovementIdempotencyKey(idempotencyKey),
      this.findUncertainStockMovementSyncLog(idempotencyKey),
    ]);
    const alreadyExecuted = idempotencyRecord?.status === 'COMPLETED';
    const idempotencyUncertain =
      idempotencyRecord?.status === 'FAILED' && hasUncertainResultMetadata(idempotencyRecord);
    const previousUncertainAttemptFound = idempotencyUncertain || uncertainSyncLog !== null;

    return {
      idempotencyKey: idempotencyRecord,
      syncLog: uncertainSyncLog,
      alreadyExecuted,
      previousUncertainAttemptFound,
      previousAttemptSummary:
        previousUncertainAttemptFound || alreadyExecuted
          ? buildPreviousStockMovementAttemptSummary(idempotencyRecord, uncertainSyncLog)
          : null,
    };
  }

  private async findStockMovementIdempotencyKey(idempotencyKey: string) {
    try {
      return await this.database.idempotencyKey.findUnique({
        where: {
          accountId_scope_key: {
            accountId: CAME_ACCOUNT_ID,
            scope: CAME_STOCK_MOVEMENT_SCOPE,
            key: idempotencyKey,
          },
        },
      });
    } catch {
      return null;
    }
  }

  private async findUncertainStockMovementSyncLog(idempotencyKey: string) {
    try {
      return await this.database.syncLog.findFirst({
        where: {
          accountId: CAME_ACCOUNT_ID,
          entity: 'CAME_STOCK_MOVEMENT',
          entityId: idempotencyKey,
          action: 'EXECUTE_REAL_CONTROLLED',
          status: 'ERROR',
          errorCode: 'MAGAZORD_STOCK_MOVEMENT_PROVIDER_UNCERTAIN_RESULT',
        },
        orderBy: { createdAt: 'desc' },
      });
    } catch {
      return null;
    }
  }

  private async persistLockedStockMovementIdempotency(idempotencyKey: string, payload: unknown) {
    const metadata = {
      providerPath: CAME_STOCK_MOVEMENT_CREATE_PROVIDER_PATH,
      method: 'POST',
      payloadSummary: summarizeStockMovementPayload(payload),
    };
    return this.database.idempotencyKey.upsert({
      where: {
        accountId_scope_key: {
          accountId: CAME_ACCOUNT_ID,
          scope: CAME_STOCK_MOVEMENT_SCOPE,
          key: idempotencyKey,
        },
      },
      create: {
        accountId: CAME_ACCOUNT_ID,
        key: idempotencyKey,
        scope: CAME_STOCK_MOVEMENT_SCOPE,
        entity: 'CAME_STOCK_MOVEMENT',
        entityId: CAME_PILOT_BLING_PRODUCT_ID,
        status: 'LOCKED',
        lockedAt: new Date(),
        metadata: toOptionalPrismaJson(metadata),
      },
      update: {
        status: 'LOCKED',
        lockedAt: new Date(),
        metadata: toOptionalPrismaJson(metadata),
      },
    });
  }

  private async persistCompletedStockMovementIdempotency(
    idempotencyKey: string,
    payload: unknown,
    input: { providerResponse: unknown },
  ) {
    const metadata = {
      providerWritesPerformed: true,
      providerPath: CAME_STOCK_MOVEMENT_CREATE_PROVIDER_PATH,
      method: 'POST',
      payloadSummary: summarizeStockMovementPayload(payload),
      providerResponseSummary: sanitizeProviderResponseSummary(input.providerResponse),
    };
    return this.database.idempotencyKey.upsert({
      where: {
        accountId_scope_key: {
          accountId: CAME_ACCOUNT_ID,
          scope: CAME_STOCK_MOVEMENT_SCOPE,
          key: idempotencyKey,
        },
      },
      create: {
        accountId: CAME_ACCOUNT_ID,
        key: idempotencyKey,
        scope: CAME_STOCK_MOVEMENT_SCOPE,
        entity: 'CAME_STOCK_MOVEMENT',
        entityId: CAME_PILOT_BLING_PRODUCT_ID,
        status: 'COMPLETED',
        lockedAt: new Date(),
        completedAt: new Date(),
        metadata: toOptionalPrismaJson(metadata),
      },
      update: {
        status: 'COMPLETED',
        completedAt: new Date(),
        metadata: toOptionalPrismaJson(metadata),
      },
    });
  }

  private async persistFailedStockMovementIdempotency(input: {
    idempotencyKey: string;
    payload: unknown;
    providerError: ReturnType<typeof classifyStockMovementProviderError>;
    uncertain: boolean;
  }) {
    const existing = await this.findStockMovementIdempotencyKey(input.idempotencyKey);
    if (existing?.status === 'COMPLETED') {
      return existing;
    }
    const metadata = {
      uncertainResult: input.uncertain,
      providerWritesPerformed: true,
      manualVerificationRequired: input.uncertain,
      providerErrorCode: input.providerError.code,
      providerErrorMessage: input.providerError.message,
      providerPath: CAME_STOCK_MOVEMENT_CREATE_PROVIDER_PATH,
      method: 'POST',
      payloadSummary: summarizeStockMovementPayload(input.payload),
    };
    return this.database.idempotencyKey.upsert({
      where: {
        accountId_scope_key: {
          accountId: CAME_ACCOUNT_ID,
          scope: CAME_STOCK_MOVEMENT_SCOPE,
          key: input.idempotencyKey,
        },
      },
      create: {
        accountId: CAME_ACCOUNT_ID,
        key: input.idempotencyKey,
        scope: CAME_STOCK_MOVEMENT_SCOPE,
        entity: 'CAME_STOCK_MOVEMENT',
        entityId: CAME_PILOT_BLING_PRODUCT_ID,
        status: 'FAILED',
        lockedAt: new Date(),
        metadata: toOptionalPrismaJson(metadata),
      },
      update: {
        status: 'FAILED',
        metadata: toOptionalPrismaJson(metadata),
      },
    });
  }

  private async persistUncertainStockMovementIdempotency(input: {
    idempotencyKey: string;
    payload: unknown;
    providerError: ReturnType<typeof classifyStockMovementProviderError>;
  }) {
    const metadata = buildUncertainStockMovementMetadata(input.payload, input.providerError.code);
    const existing = await this.findStockMovementIdempotencyKey(input.idempotencyKey);
    if (existing?.status === 'COMPLETED') {
      return existing;
    }

    return this.database.idempotencyKey.upsert({
      where: {
        accountId_scope_key: {
          accountId: CAME_ACCOUNT_ID,
          scope: CAME_STOCK_MOVEMENT_SCOPE,
          key: input.idempotencyKey,
        },
      },
      create: {
        accountId: CAME_ACCOUNT_ID,
        key: input.idempotencyKey,
        scope: CAME_STOCK_MOVEMENT_SCOPE,
        entity: 'CAME_STOCK_MOVEMENT',
        entityId: CAME_PILOT_BLING_PRODUCT_ID,
        status: 'FAILED',
        lockedAt: new Date(),
        metadata: toOptionalPrismaJson(metadata),
      },
      update: {
        status: 'FAILED',
        metadata: toOptionalPrismaJson(metadata),
      },
    });
  }

  async repairUncertainStockMovementIdempotency(
    input: CameStockMovementRepairUncertainIdempotencyInput,
  ) {
    if (input.confirmationPhrase !== CAME_STOCK_MOVEMENT_REPAIR_CONFIRMATION) {
      throw new ValidationDomainError('CAME_STOCK_MOVEMENT_REPAIR_CONFIRMATION_REQUIRED', {
        message:
          'Confirmation phrase is required for local CAME stock movement idempotency repair.',
      });
    }
    const idempotencyKey = nonEmpty(input.idempotencyKey);
    if (!idempotencyKey) {
      throw new ValidationDomainError('CAME_STOCK_MOVEMENT_IDEMPOTENCY_KEY_REQUIRED');
    }

    const uncertainSyncLog = await this.findUncertainStockMovementSyncLog(idempotencyKey);
    if (!uncertainSyncLog) {
      return {
        repaired: false,
        action: 'SKIPPED_NO_UNCERTAIN_SYNC_LOG',
        idempotencyKey,
        writesPerformed: false,
        providerWritesPerformed: false,
      };
    }

    const existing = await this.findStockMovementIdempotencyKey(idempotencyKey);
    if (existing?.status === 'COMPLETED') {
      return {
        repaired: false,
        action: 'SKIPPED_COMPLETED_IDEMPOTENCY_EXISTS',
        idempotencyKey,
        existingIdempotencyStatus: existing.status,
        writesPerformed: false,
        providerWritesPerformed: false,
      };
    }
    if (existing?.status === 'FAILED' && hasUncertainResultMetadata(existing)) {
      return {
        repaired: false,
        action: 'SKIPPED_UNCERTAIN_IDEMPOTENCY_EXISTS',
        idempotencyKey,
        existingIdempotencyStatus: existing.status,
        writesPerformed: false,
        providerWritesPerformed: false,
      };
    }

    const metadata = buildUncertainStockMovementMetadata(
      uncertainSyncLog.requestPayload,
      'MAGAZORD_STOCK_MOVEMENT_PROVIDER_UNCERTAIN_RESULT',
    );
    const repaired = await this.database.idempotencyKey.upsert({
      where: {
        accountId_scope_key: {
          accountId: CAME_ACCOUNT_ID,
          scope: CAME_STOCK_MOVEMENT_SCOPE,
          key: idempotencyKey,
        },
      },
      create: {
        accountId: CAME_ACCOUNT_ID,
        key: idempotencyKey,
        scope: CAME_STOCK_MOVEMENT_SCOPE,
        entity: 'CAME_STOCK_MOVEMENT',
        entityId: CAME_PILOT_BLING_PRODUCT_ID,
        status: 'FAILED',
        lockedAt: new Date(),
        metadata: toOptionalPrismaJson(metadata),
      },
      update: {
        status: 'FAILED',
        metadata: toOptionalPrismaJson(metadata),
      },
    });

    return {
      repaired: true,
      action: 'CREATED_OR_UPDATED_UNCERTAIN_IDEMPOTENCY',
      idempotencyKey,
      syncLogId: uncertainSyncLog.id,
      idempotencyStatus: repaired.status,
      writesPerformed: true,
      providerWritesPerformed: false,
    };
  }

  async getStockMovementVerification(blingProductId: string) {
    const idempotencyKey = buildCameStockMovementIdempotencyKey({
      accountId: CAME_ACCOUNT_ID,
      blingProductId,
      derivativeCode: CAME_PILOT_DERIVATIVE_CODE,
      depositId: Number(CAME_TARGET_DEPOSIT_ID),
      tipoOperacao: 1,
      origemMovimento: Number(CAME_PILOT_ORIGIN_MOVEMENT_CANDIDATE),
      quantity: 1,
    });
    const blockingAttempt = await this.findBlockingStockMovementAttempt(idempotencyKey);
    return {
      blingProductId,
      verificationMethod: 'MANUAL_PANEL_REQUIRED',
      automaticReadPathAvailable: false,
      previousUncertainAttemptFound: blockingAttempt.previousUncertainAttemptFound,
      idempotencyKey,
      syncLogId: blockingAttempt.syncLog?.id ?? null,
      manualVerificationRequired: blockingAttempt.previousUncertainAttemptFound,
      previousAttemptSummary: blockingAttempt.previousAttemptSummary,
      suggestedPanelChecks: [
        'Procurar a derivacao vestido-gatinho-fluflu-cinza-04 no painel Magazord.',
        'Conferir deposito 251.',
        'Conferir movimento de entrada por acerto s/ valorizacao.',
        'Conferir quantidade 1.',
        'Conferir data/hora da execucao real controlada.',
      ],
      recommendation: blockingAttempt.previousUncertainAttemptFound
        ? 'Nao repetir POST /v1/estoque ate confirmar manualmente se a tentativa anterior criou movimento.'
        : 'Verificar manualmente no painel Magazord apos uma tentativa real controlada.',
      warnings: ['MAGAZORD_STOCK_READ_PATH_NOT_CONFIRMED_FOR_AUTOMATIC_VERIFICATION'],
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  async getProductVerification(blingProductId: string) {
    const idempotencyKey = buildCameProductCreateIdempotencyKey({
      accountId: CAME_ACCOUNT_ID,
      blingProductId,
      derivativeCode: CAME_PILOT_DERIVATIVE_CODE,
      categoryId: CAME_PILOT_CATEGORY_ID,
      brandId: CAME_PILOT_BRAND_ID,
    });
    const blockingAttempt = await this.findBlockingProductCreateAttempt(idempotencyKey);
    const providerReadDiagnostics = await this.lookupCameProductByCodeReadOnly();

    return {
      blingProductId,
      verificationMethod: providerReadDiagnostics.readPathAvailable
        ? 'PROVIDER_READ_PLUS_MANUAL_PANEL'
        : 'MANUAL_PANEL_REQUIRED',
      automaticReadPathAvailable: providerReadDiagnostics.readPathAvailable,
      providerReadDiagnostics,
      previousUncertainAttemptFound: blockingAttempt.previousUncertainAttemptFound,
      idempotencyKey,
      syncLogId: blockingAttempt.syncLog?.id ?? null,
      manualVerificationRequired: blockingAttempt.previousUncertainAttemptFound,
      retryBlocked: blockingAttempt.previousUncertainAttemptFound,
      previousAttemptSummary: blockingAttempt.previousAttemptSummary,
      suggestedPanelChecks: [
        'Procurar produto/derivacao vestido-gatinho-fluflu-cinza-04 no painel Magazord.',
        'Nao usar o SKU original com espacos como codigo real esperado.',
        'Conferir nome Vestido Infantil Blogueira Gatinhos Verão Confortável Bonito.',
        'Conferir categoria 18 / Vestidos.',
        'Conferir marca 154 / Alemara.',
        'Conferir preco 26.05 se a criacao real futura incluir preco.',
        'Conferir produto ativo antes de qualquer nova tentativa de estoque.',
      ],
      recommendation: blockingAttempt.previousUncertainAttemptFound
        ? 'Nao repetir POST /produtos ate diagnosticar contrato/resposta do provider.'
        : 'Confirmar manualmente a existencia do produto/derivacao antes de resolver ou repetir qualquer movimentacao de estoque CAME 251.',
      warnings: providerReadDiagnostics.readPathAvailable
        ? []
        : ['MAGAZORD_PRODUCT_READ_PATH_NOT_CONFIRMED_FOR_AUTOMATIC_VERIFICATION'],
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  async getParentProductVerification(blingProductId: string) {
    const storeId = nonEmpty(this.config.cameMagazordStoreId) ?? '1';
    const idempotencyKey = buildCameParentProductCreateIdempotencyKey({
      accountId: CAME_ACCOUNT_ID,
      blingProductId,
      parentProductCode: CAME_PILOT_PARENT_PRODUCT_CODE,
      brandId: CAME_PILOT_BRAND_ID,
      categoryId: CAME_PILOT_CATEGORY_ID,
      storeId,
    });
    const [idempotencyRecord, blockingAttempt, providerReadDiagnostics] = await Promise.all([
      this.findParentProductCreateIdempotencyKey(idempotencyKey),
      this.findBlockingParentProductCreateAttempt(idempotencyKey),
      this.preflightParentProductRead(CAME_PILOT_PARENT_PRODUCT_CODE),
    ]);

    return {
      blingProductId,
      parentProductCode: CAME_PILOT_PARENT_PRODUCT_CODE,
      verificationMethod: 'PROVIDER_READ_ONLY',
      found: providerReadDiagnostics.found,
      providerPath: providerReadDiagnostics.providerPath,
      statusCode: providerReadDiagnostics.statusCode,
      responseSummary: providerReadDiagnostics.responseSummary,
      rawKeys: providerReadDiagnostics.rawKeys,
      idempotencyKey,
      idempotencySummary: idempotencyRecord
        ? {
            status: idempotencyRecord.status,
            metadata: sanitizeJsonForDiagnostics(idempotencyRecord.metadata),
          }
        : null,
      previousAttemptSummary: blockingAttempt.previousAttemptSummary,
      suggestedNextAction: providerReadDiagnostics.found
        ? 'Produto Pai encontrado. Proxima etapa: preparar criacao real controlada do Produto Derivacao, ainda sem estoque.'
        : 'Produto Pai nao encontrado. Nao criar derivacao. Diagnosticar tentativa parent antes de retry.',
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  async getProductUncertainAttemptReport(blingProductId: string) {
    const idempotencyKey = buildCameProductCreateIdempotencyKey({
      accountId: CAME_ACCOUNT_ID,
      blingProductId,
      derivativeCode: CAME_PILOT_DERIVATIVE_CODE,
      categoryId: CAME_PILOT_CATEGORY_ID,
      brandId: CAME_PILOT_BRAND_ID,
    });
    const blockingAttempt = await this.findBlockingProductCreateAttempt(idempotencyKey);
    const idempotencyMetadata = sanitizeJsonForDiagnostics(
      blockingAttempt.idempotencyKey?.metadata ?? null,
    );
    const syncLog = blockingAttempt.syncLog;
    const attemptFound =
      blockingAttempt.previousUncertainAttemptFound || blockingAttempt.idempotencyKey !== null;
    const payloadSummary =
      readRecordField(idempotencyMetadata, 'payloadSummary') ??
      summarizeProductCreatePayload(syncLog?.requestPayload);

    return {
      blingProductId,
      attemptFound,
      retryBlocked: blockingAttempt.previousUncertainAttemptFound,
      reason: blockingAttempt.previousUncertainAttemptFound
        ? 'CAME_PRODUCT_PREVIOUS_UNCERTAIN_RESULT_REQUIRES_MANUAL_VERIFICATION'
        : 'NO_UNCERTAIN_PRODUCT_CREATE_ATTEMPT_FOUND',
      safeToRetry: false,
      idempotencyKey,
      idempotencyStatus:
        typeof blockingAttempt.idempotencyKey?.status === 'string'
          ? blockingAttempt.idempotencyKey.status
          : null,
      idempotencyMetadata,
      syncLogSummary: syncLog
        ? {
            syncLogId: syncLog.id,
            status: syncLog.status,
            errorCode: syncLog.errorCode,
            retryable: syncLog.retryable,
            createdAt: syncLog.createdAt,
            responsePayload: sanitizeJsonForDiagnostics(syncLog.responsePayload),
          }
        : null,
      payloadSummary,
      providerPath:
        readStringField(idempotencyMetadata, 'providerPath') ?? this.config.magazordProductsPath,
      method: readStringField(idempotencyMetadata, 'method') ?? 'POST',
      attemptProviderWritesPerformed:
        readBooleanField(idempotencyMetadata, 'providerWritesPerformed') ??
        blockingAttempt.previousUncertainAttemptFound,
      manualVerificationRequired:
        readBooleanField(idempotencyMetadata, 'manualVerificationRequired') ??
        blockingAttempt.previousUncertainAttemptFound,
      productFoundByManualPanel: 'UNKNOWN',
      previousAttemptSummary: blockingAttempt.previousAttemptSummary,
      nextRecommendedAction: blockingAttempt.previousUncertainAttemptFound
        ? 'Nao repetir automaticamente. Verificar manualmente no painel Magazord e diagnosticar contrato/path antes de qualquer retry.'
        : 'Nenhuma tentativa incerta local encontrada para este produto piloto.',
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  async lookupProductProviderByCode(blingProductId: string) {
    return {
      blingProductId,
      codigo: CAME_PILOT_DERIVATIVE_CODE,
      ...(await this.lookupCameProductByCodeReadOnly()),
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  private async lookupCameProductByCodeReadOnly() {
    const providerPath = this.config.magazordProductBySkuPath.replace(
      '{sku}',
      encodeURIComponent(CAME_PILOT_DERIVATIVE_CODE),
    );
    const startedAt = Date.now();
    try {
      const lookup = await this.magazordProducts.findProductBySku(
        CAME_ACCOUNT_ID,
        CAME_PILOT_DERIVATIVE_CODE,
        { retryEnabled: false },
      );
      return {
        readPathAvailable: true,
        providerPath,
        method: 'GET',
        found: lookup.found,
        statusCode: lookup.found ? 200 : 404,
        durationMs: Date.now() - startedAt,
        responseSummary: lookup.found
          ? {
              magazordProductId: lookup.magazordProductId,
              sku: lookup.sku,
              rawKeys: rawKeys(lookup.rawPayload),
            }
          : null,
        parserError: null,
        writesPerformed: false,
        providerWritesPerformed: false,
      };
    } catch (error) {
      const diagnostic = buildProductProviderLookupErrorDiagnostic(error);
      return {
        readPathAvailable: diagnostic.errorCode !== 'MAGAZORD_PRODUCT_READ_PATH_NOT_CONFIGURED',
        providerPath,
        method: 'GET',
        found: false,
        statusCode: diagnostic.statusCode,
        durationMs: Date.now() - startedAt,
        responseSummary: null,
        rawKeys: diagnostic.rawKeys,
        errorCode: diagnostic.errorCode,
        errorMessage: diagnostic.errorMessage,
        parserError: diagnostic.parserError,
        suggestedNextAction: diagnostic.suggestedNextAction,
        writesPerformed: false,
        providerWritesPerformed: false,
      };
    }
  }

  private async preflightParentProductRead(parentProductCode: string) {
    const providerPath = CAME_PARENT_PRODUCT_READ_PROVIDER_PATH.replace(
      '{codigoProduto}',
      encodeURIComponent(parentProductCode),
    );
    const startedAt = Date.now();
    try {
      const lookup = await this.magazordProducts.findParentProductByCode(
        CAME_ACCOUNT_ID,
        parentProductCode,
        { retryEnabled: false },
      );
      return {
        attempted: true,
        found: lookup.found,
        providerPath: lookup.providerPath || providerPath,
        method: 'GET',
        statusCode: lookup.statusCode ?? (lookup.found ? 200 : 404),
        durationMs: lookup.durationMs ?? Date.now() - startedAt,
        responseSummary: lookup.found ? sanitizeProviderResponseSummary(lookup.response) : null,
        rawKeys: rawKeys(lookup.response),
        blocker: lookup.found ? 'CAME_PARENT_PRODUCT_ALREADY_EXISTS' : null,
        errorCode: null,
        errorMessage: null,
      };
    } catch (error) {
      const diagnostic = buildProductProviderLookupErrorDiagnostic(error);
      const uncertain = ![404].includes(diagnostic.statusCode ?? 0);
      return {
        attempted: true,
        found: false,
        providerPath,
        method: 'GET',
        statusCode: diagnostic.statusCode,
        durationMs: Date.now() - startedAt,
        responseSummary: null,
        rawKeys: diagnostic.rawKeys,
        blocker: uncertain ? 'CAME_PARENT_PRODUCT_PRECHECK_UNCERTAIN' : null,
        errorCode: diagnostic.errorCode,
        errorMessage: diagnostic.errorMessage,
      };
    }
  }

  async getMappingReadiness(blingProductId: string) {
    const prepared = await this.prepareMagazordPayload(blingProductId);
    const existingProductMapping = await this.database.productMapping.findUnique({
      where: {
        accountId_sku: {
          accountId: prepared.sourceBlingAccountId,
          sku: prepared.sku,
        },
      },
    });
    const primaryVariationSku = firstVariationSku(prepared.variations) ?? prepared.sku;
    const existingVariationMapping =
      primaryVariationSku.length > 0
        ? await this.database.productVariationMapping.findUnique({
            where: {
              accountId_variationSku: {
                accountId: prepared.sourceBlingAccountId,
                variationSku: primaryVariationSku,
              },
            },
          })
        : null;

    return {
      productId: prepared.blingProductId,
      sku: prepared.sku,
      categoryMappingDiagnostics: prepared.categoryMappingDiagnostics,
      brandMappingDiagnostics: prepared.brandMappingDiagnostics,
      existingProductMapping: existingProductMapping
        ? {
            id: existingProductMapping.id,
            sku: existingProductMapping.sku,
            magazordProductId: existingProductMapping.magazordProductId,
            syncStatus: existingProductMapping.syncStatus,
          }
        : null,
      existingVariationMapping: existingVariationMapping
        ? {
            id: existingVariationMapping.id,
            variationSku: existingVariationMapping.variationSku,
            magazordVariationId: existingVariationMapping.magazordVariationId,
            syncStatus: existingVariationMapping.syncStatus,
          }
        : null,
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  async getMappingPlan(blingProductId: string) {
    const prepared = await this.prepareMagazordPayload(blingProductId);
    const emptyBrand = !prepared.brandMappingDiagnostics.sourceBrandFromBling;
    return {
      blingProductId: prepared.blingProductId,
      sku: prepared.sku,
      sourceCategory: {
        id: prepared.categoryMappingDiagnostics.sourceCategoryIdFromBling,
        name: prepared.categoryMappingDiagnostics.sourceCategoryNameFromBling,
        path: prepared.categoryMappingDiagnostics.candidateCategoryPath,
      },
      sourceBrand: {
        id: prepared.brandMappingDiagnostics.sourceBrandIdFromBling,
        name: prepared.brandMappingDiagnostics.sourceBrandNameFromBling,
        emptyBrand,
      },
      existingCategoryMapping: prepared.categoryMappingDiagnostics.mapping,
      existingBrandMapping: prepared.brandMappingDiagnostics.mapping,
      proposedCategoryMapping: {
        sourceBlingCategoryId: prepared.categoryMappingDiagnostics.sourceCategoryIdFromBling,
        sourceBlingCategoryName: prepared.categoryMappingDiagnostics.sourceCategoryNameFromBling,
        targetMagazordCategoryId: null,
        targetMagazordCategoryName: null,
        requiresOperatorSelection: true,
      },
      proposedBrandPolicy: {
        brandPolicyOptions: [
          'USE_OPERATOR_SELECTED_MAGAZORD_BRAND',
          'USE_DEFAULT_CAME_BRAND_IF_CONFIGURED',
          'BLOCK_UNTIL_BRAND_PRESENT',
        ],
        recommendedPolicy: emptyBrand
          ? 'USE_OPERATOR_SELECTED_MAGAZORD_BRAND'
          : 'USE_OPERATOR_SELECTED_MAGAZORD_BRAND',
        blockers: prepared.brandMappingDiagnostics.blockers,
        warnings: emptyBrand ? ['BRAND_SOURCE_MISSING'] : [],
      },
      categorySearchSuggestion: {
        sourceCategoryIdFromBling: prepared.categoryMappingDiagnostics.sourceCategoryIdFromBling,
        suggestedQueryTerms: ['vestido', 'infantil', 'menina'],
        recommendedEndpoint:
          '/admin/came-catalog/magazord/categories/search?query=vestido&limit=20',
      },
      brandSearchSuggestion: {
        sourceBrandEmpty: emptyBrand,
        suggestedQueryTerms: ['came', 'came kids', 'sem marca'],
        recommendedEndpoint: '/admin/came-catalog/magazord/brands/search?query=came&limit=20',
      },
      blockers: Array.from(
        new Set([
          ...prepared.categoryMappingDiagnostics.blockers,
          ...prepared.brandMappingDiagnostics.blockers,
        ]),
      ),
      warnings: emptyBrand ? ['BRAND_SOURCE_MISSING', 'BRAND_MAPPING_REQUIRED_FOR_REAL_WRITE'] : [],
      nextRecommendedAction:
        'Buscar categorias/marcas reais da Magazord por GET read-only, escolher IDs corretos e criar mappings locais CAME com confirmacao.',
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  previewCategoryMapping(input: CameCategoryMappingInput) {
    return {
      sourceBlingCategoryId: input.sourceBlingCategoryId,
      sourceBlingCategoryName: input.sourceBlingCategoryName,
      targetMagazordCategoryId: input.targetMagazordCategoryId,
      targetMagazordCategoryName: input.targetMagazordCategoryName,
      wouldCreateOrUpdateLocalMapping: Boolean(
        input.sourceBlingCategoryId && input.targetMagazordCategoryId,
      ),
      blockers: [
        ...(!input.sourceBlingCategoryId ? ['SOURCE_BLING_CATEGORY_ID_REQUIRED'] : []),
        ...(!input.targetMagazordCategoryId ? ['TARGET_MAGAZORD_CATEGORY_ID_REQUIRED'] : []),
        ...(!input.targetMagazordCategoryName ? ['TARGET_MAGAZORD_CATEGORY_NAME_REQUIRED'] : []),
      ],
      warnings: [],
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  async createLocalCategoryMapping(input: CameCategoryMappingInput) {
    if (input.confirmationPhrase !== CAME_CATEGORY_MAPPING_CONFIRMATION) {
      throw new ValidationDomainError('CAME category mapping confirmation required', {
        code: 'CAME_CATEGORY_MAPPING_CONFIRMATION_REQUIRED',
      });
    }
    const preview = this.previewCategoryMapping(input);
    if (preview.blockers.length > 0) {
      throw new ValidationDomainError('Invalid CAME category mapping payload', {
        blockers: preview.blockers,
      });
    }
    const mapping = await this.categories.upsertManualMapping(CAME_ACCOUNT_ID, {
      blingCategoryId: input.sourceBlingCategoryId,
      magazordCategoryId: input.targetMagazordCategoryId,
      name: input.sourceBlingCategoryName ?? input.targetMagazordCategoryName ?? 'CAME category',
      path: input.sourceBlingCategoryName ?? input.targetMagazordCategoryName,
      syncStatus: 'PENDING',
      rawBlingPayload: {
        source: 'CAME_PRODUCT_PILOT_CATEGORY_MAPPING',
        sourceBlingCategoryId: input.sourceBlingCategoryId,
        sourceBlingCategoryName: input.sourceBlingCategoryName,
      },
      rawMagazordPayload: {
        targetMagazordCategoryId: input.targetMagazordCategoryId,
        targetMagazordCategoryName: input.targetMagazordCategoryName,
      },
    });
    return {
      action: 'UPSERTED_LOCAL_CATEGORY_MAPPING',
      mapping: sanitizeCategoryMapping(mapping),
      writesPerformed: true,
      providerWritesPerformed: false,
    };
  }

  previewBrandMapping(input: CameBrandMappingInput) {
    const policy = input.brandPolicy ?? 'USE_OPERATOR_SELECTED_MAGAZORD_BRAND';
    const requiresBrand = policy === 'USE_OPERATOR_SELECTED_MAGAZORD_BRAND';
    const sourceBlingBrandId = nonEmpty(input.sourceBlingBrandId);
    const sourceBlingBrandName = nonEmpty(input.sourceBlingBrandName);
    const hasSourceBrand = Boolean(sourceBlingBrandId ?? sourceBlingBrandName);
    return {
      sourceBlingBrandId: sourceBlingBrandId ?? '',
      sourceBlingBrandName: sourceBlingBrandName ?? '',
      emptyBrand: !hasSourceBrand,
      brandPolicy: policy,
      brandPolicyOptions: [
        'USE_OPERATOR_SELECTED_MAGAZORD_BRAND',
        'USE_DEFAULT_CAME_BRAND_IF_CONFIGURED',
        'BLOCK_UNTIL_BRAND_PRESENT',
      ],
      targetMagazordBrandId: input.targetMagazordBrandId,
      targetMagazordBrandName: input.targetMagazordBrandName,
      wouldCreateOrUpdateLocalMapping: Boolean(input.targetMagazordBrandId),
      blockers: [
        ...(requiresBrand && !input.targetMagazordBrandId
          ? ['TARGET_MAGAZORD_BRAND_ID_REQUIRED']
          : []),
        ...(requiresBrand && !input.targetMagazordBrandName
          ? ['TARGET_MAGAZORD_BRAND_NAME_REQUIRED']
          : []),
      ],
      warnings: !hasSourceBrand ? ['BRAND_SOURCE_MISSING'] : [],
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  async createLocalBrandMapping(input: CameBrandMappingInput) {
    if (input.confirmationPhrase !== CAME_BRAND_MAPPING_CONFIRMATION) {
      throw new ValidationDomainError('CAME brand mapping confirmation required', {
        code: 'CAME_BRAND_MAPPING_CONFIRMATION_REQUIRED',
      });
    }
    const preview = this.previewBrandMapping(input);
    if (preview.blockers.length > 0) {
      throw new ValidationDomainError('Invalid CAME brand mapping payload', {
        blockers: preview.blockers,
      });
    }
    const sourceBlingBrandId = nonEmpty(input.sourceBlingBrandId);
    const sourceBlingBrandName = nonEmpty(input.sourceBlingBrandName);
    const hasSourceBrand = Boolean(sourceBlingBrandId ?? sourceBlingBrandName);
    const emptyBrand = !hasSourceBrand;
    const mapping = await this.brands.upsertManualMapping(CAME_ACCOUNT_ID, {
      blingBrandId: sourceBlingBrandId ?? CAME_EMPTY_BRAND_SENTINEL_ID,
      magazordBrandId: input.targetMagazordBrandId,
      name: sourceBlingBrandName ?? input.targetMagazordBrandName ?? 'CAME brand',
      syncStatus: 'PENDING',
      rawBlingPayload: {
        source: 'CAME_PRODUCT_PILOT_BRAND_MAPPING',
        emptyBrand,
        sourceBlingBrandId: input.sourceBlingBrandId ?? '',
        sourceBlingBrandName: input.sourceBlingBrandName ?? '',
        brandPolicy: input.brandPolicy ?? 'USE_OPERATOR_SELECTED_MAGAZORD_BRAND',
      },
      rawMagazordPayload: {
        targetMagazordBrandId: input.targetMagazordBrandId,
        targetMagazordBrandName: input.targetMagazordBrandName,
      },
    });
    return {
      action: 'UPSERTED_LOCAL_BRAND_MAPPING',
      mapping: sanitizeBrandMapping(mapping),
      writesPerformed: true,
      providerWritesPerformed: false,
    };
  }

  private async findCameAccount() {
    return this.database.integrationAccount.findUnique({ where: { slug: CAME_ACCOUNT_SLUG } });
  }

  private async requireCameAccount() {
    const account = await this.findCameAccount();
    if (!account) {
      throw new NotFoundDomainError('CAME Bling account not found');
    }
    return account;
  }

  private mapBlingProductForDryRun(accountId: string, rawProduct: unknown) {
    try {
      const mapped = this.blingMapper.mapProduct(accountId, rawProduct);
      return {
        ...mapped,
        blockers: [] as string[],
        canonicalMappingDiagnostics: buildSuccessfulCanonicalMappingDiagnostics(
          rawProduct,
          mapped.product,
        ),
      };
    } catch (error) {
      const diagnostic = sanitizeDiagnosticError(error);
      const product = buildFallbackCanonicalProduct(accountId, rawProduct);
      const canonicalMappingDiagnostics = buildFallbackCanonicalMappingDiagnostics(
        rawProduct,
        product,
        diagnostic,
      );
      const hasBlockingInvalidField = canonicalMappingDiagnostics.invalidFields.some(
        (field) => field.severity === 'BLOCKER',
      );
      return {
        product,
        warnings: sanitizeWarningCodes([
          hasBlockingInvalidField
            ? 'BLING_PRODUCT_CANONICAL_MAPPING_FAILED'
            : 'BLING_PRODUCT_CANONICAL_MAPPING_USED_SAFE_FALLBACK',
          mapDiagnosticCodeToWarning(diagnostic.errorCode),
          ...canonicalMappingDiagnostics.invalidFields
            .filter((field) => field.severity === 'WARNING')
            .map((field) => field.code),
        ]),
        blockers: hasBlockingInvalidField ? ['PRODUCT_PAYLOAD_INVALID'] : [],
        canonicalMappingDiagnostics,
      };
    }
  }

  private async safePavaniReferenceSummary(accountId: string) {
    try {
      return await this.depositDiscovery.getPavaniReferenceSummary(accountId);
    } catch (error) {
      return buildUnavailablePavaniReference(accountId, error);
    }
  }

  private async safePavaniProductReferenceEvidence(accountId: string) {
    try {
      return await this.depositDiscovery.debugFirstMappedPavaniProduct(accountId);
    } catch (error) {
      return buildNoReadPathPavaniEvidence(accountId, error);
    }
  }

  private toCandidate(product: BlingProductRaw) {
    const variationCount = countArrayLike(product.variacoes);
    return {
      blingProductId: product.id,
      nome: product.nome,
      sku: product.codigo,
      variationCount,
      hasVariations: variationCount > 0,
      price: product.preco,
      stock: extractStockQuantity(product.estoque),
      situation: product.situacao,
      active: product.situacao
        ? !['i', 'inativo', 'inactive'].includes(product.situacao.toLowerCase())
        : undefined,
      readiness: {
        skuPresent: Boolean(product.codigo),
        namePresent: Boolean(product.nome),
        candidateForSingleProductPilot: Boolean(product.id && product.codigo && product.nome),
      },
      signals: {
        possibleCameProduct: containsCameSignal(product),
      },
    };
  }

  private syntheticProductMapping(
    accountId: string,
    product: CanonicalProduct,
    rawProduct: unknown,
  ): ProductMapping {
    return {
      id: `DRY-RUN-${product.externalId}`,
      accountId,
      blingProductId: product.externalId,
      magazordProductId: null,
      sku: product.sku,
      productType: product.type,
      syncStatus: 'PENDING',
      lastSyncedAt: null,
      sourceHash: null,
      targetHash: null,
      rawBlingPayload: rawProduct,
      rawMagazordPayload: null,
      createdAt: new Date(0),
      updatedAt: new Date(0),
    } as ProductMapping;
  }

  private providerContractChecks(
    product: CanonicalProduct,
    missingRequirements: string[],
    productPayloadValidation: { valid: boolean; errors: ProductPayloadValidationIssue[] },
    canonicalMappingDiagnostics: CanonicalMappingDiagnostics,
  ) {
    return [
      check('SINGLE_PRODUCT_SELECTED', true),
      check('SKU_PRESENT', Boolean(product.sku), 'SKU_MISSING'),
      check('VARIATIONS_SUPPORTED', true),
      check('CATEGORY_MAPPING_READY', !missingRequirements.includes('CATEGORY_MAPPING_MISSING')),
      check('BRAND_MAPPING_READY', !missingRequirements.includes('BRAND_MAPPING_MISSING')),
      check('PRICE_READY', product.price !== undefined),
      check('STOCK_READY', product.stock !== undefined),
      check('DEPOSIT_251_MAPPING_CONFIRMED', false, 'MAGAZORD_DEPOSIT_MAPPING_NOT_CONFIRMED'),
      check(
        'PRODUCT_PAYLOAD_MINIMUM_FIELDS_READY',
        !productPayloadValidation.errors.some((issue) =>
          [
            'BLING_PRODUCT_SKU_MISSING',
            'BLING_PRODUCT_NAME_MISSING',
            'BLING_PRODUCT_PRICE_INVALID',
            'BLING_PRODUCT_RAW_SHAPE_UNSUPPORTED',
            'PRODUCT_CANONICAL_MAPPER_SCHEMA_MISMATCH',
          ].includes(issue.code),
        ),
        'PRODUCT_PAYLOAD_INVALID',
      ),
      check('PRODUCT_PAYLOAD_WARNINGS_ONLY', productPayloadValidation.errors.length === 0),
      check('CANONICAL_MAPPING_DIAGNOSTIC_AVAILABLE', canonicalMappingDiagnostics.attempted),
      check('MAGAZORD_PAYLOAD_VALID', missingRequirements.length === 0),
      check('MAGAZORD_REAL_WRITE_DISABLED', true),
      check('CONFIRMATION_REQUIRED_FOR_FUTURE_WRITE', true),
    ];
  }

  private buildPilotProductReadiness(input: {
    prepared: Awaited<ReturnType<CameCatalogPrepService['prepareMagazordPayload']>>;
    skuSanitization: ReturnType<typeof buildDerivativeCodeSanitization>;
    stockPolicy: ReturnType<typeof buildStockPolicy>;
    categoryReady: boolean;
    brandReady: boolean;
    stockMovementReady: boolean;
  }) {
    const product = input.prepared;
    return [
      check('PRODUCT_ACTIVE', true),
      check('PRODUCT_NAME_PRESENT', Boolean(product.name), 'PRODUCT_NAME_MISSING'),
      check('BLING_SKU_PRESENT', Boolean(product.sku), 'SKU_MISSING'),
      check(
        'BLING_SKU_SAFE_FOR_MAGAZORD_CODE',
        input.skuSanitization.blockers.length === 0,
        input.skuSanitization.blockers[0],
      ),
      check(
        'DERIVATIVE_CODE_CANDIDATE_READY',
        Boolean(input.skuSanitization.derivativeCodeCandidate),
        'MAGAZORD_DERIVATIVE_CODE_REQUIRED_FOR_STOCK_MOVEMENT',
      ),
      check(
        'DERIVATIVE_CODE_OPERATOR_CONFIRMED',
        !input.skuSanitization.requiresOperatorConfirmation,
        'MAGAZORD_DERIVATIVE_CODE_REQUIRES_OPERATOR_CONFIRMATION',
      ),
      check('BLING_STOCK_INTERPRETED', true),
      check(
        'MAGAZORD_STOCK_QUANTITY_OPERATOR_CONFIRMED',
        !input.stockPolicy.requiresOperatorQuantityConfirmation,
        'CAME_STOCK_QUANTITY_REQUIRES_OPERATOR_CONFIRMATION',
      ),
      check('PRICE_VALID', product.prices.productPrice !== undefined, 'PRICE_PAYLOAD_INVALID'),
      check(
        'PRODUCT_PAYLOAD_MINIMUM_FIELDS_READY',
        product.productPayloadValidation.errors.length === 0,
        'PRODUCT_PAYLOAD_INVALID',
      ),
      check(
        'PRODUCT_PAYLOAD_WARNINGS_ONLY',
        product.productPayloadValidation.errors.length === 0,
        'PRODUCT_PAYLOAD_INVALID',
      ),
      check(
        'CANONICAL_MAPPING_DIAGNOSTIC_AVAILABLE',
        product.canonicalMappingDiagnostics.attempted,
      ),
      check('HAS_NO_VARIATIONS_OR_VARIATIONS_SUPPORTED', true),
      check('CATEGORY_MAPPING_READY', input.categoryReady, 'CATEGORY_MAPPING_MISSING'),
      check('BRAND_MAPPING_READY', input.brandReady, 'BRAND_MAPPING_MISSING'),
      check(
        'MAGAZORD_DEPOSIT_251_STOCK_MOVEMENT_DRY_RUN_READY',
        input.stockMovementReady,
        'MAGAZORD_STOCK_MOVEMENT_DRY_RUN_NOT_READY',
      ),
      check('REAL_PRODUCT_WRITE_DISABLED', false, 'CAME_PRODUCT_REAL_WRITE_DISABLED'),
      check('REAL_STOCK_WRITE_DISABLED', false, 'CAME_STOCK_MOVEMENT_REAL_DISABLED'),
    ];
  }

  private findCameEmptyBrandMapping(
    accountId: string,
    reference: ReturnType<typeof extractBrandReference>,
  ) {
    if (reference.blingBrandId || reference.name) return Promise.resolve(null);
    return this.brands.findByBlingBrandId(accountId, CAME_EMPTY_BRAND_SENTINEL_ID);
  }
}

function check(id: string, passed: boolean, blocker?: string) {
  return { id, passed, blocker: passed ? undefined : (blocker ?? id) };
}

function extractCategoryReference(raw: unknown, product: CanonicalProduct) {
  const category = isRecord(raw) ? raw.categoria : undefined;
  if (isRecord(category)) {
    const id = category.id;
    return {
      blingCategoryId: typeof id === 'string' || typeof id === 'number' ? String(id) : undefined,
      name: product.category,
      path: product.category,
    };
  }
  return { name: product.category, path: product.category };
}

function extractBrandReference(raw: unknown, product: CanonicalProduct) {
  const brand = isRecord(raw) ? raw.marca : undefined;
  if (isRecord(brand)) {
    const id = brand.id;
    return {
      blingBrandId: typeof id === 'string' || typeof id === 'number' ? String(id) : undefined,
      name: product.brand ?? readStringField(brand, 'nome') ?? readStringField(brand, 'descricao'),
    };
  }
  return { name: product.brand };
}

function buildProductPayloadValidation(input: {
  product: CanonicalProduct;
  mappedPayload: unknown;
  missingRequirements: string[];
  mapperBlockers: string[];
  mapperWarnings: string[];
  canonicalMappingDiagnostics: CanonicalMappingDiagnostics;
}) {
  const errors: ProductPayloadValidationIssue[] = [];
  const warnings: ProductPayloadValidationIssue[] = [];

  if (input.missingRequirements.includes('CATEGORY_MAPPING_MISSING')) {
    errors.push({
      field: 'categoriaId',
      code: 'CATEGORY_MAPPING_MISSING',
      message: 'Categoria Magazord nao resolvida para o produto CAME.',
      severity: 'BLOCKER',
    });
  }

  if (input.missingRequirements.includes('BRAND_MAPPING_MISSING')) {
    errors.push({
      field: 'marcaId',
      code: 'BRAND_MAPPING_MISSING',
      message: 'Marca Magazord nao resolvida para o produto CAME.',
      severity: 'BLOCKER',
    });
  }

  if (input.mapperBlockers.includes('PRODUCT_PAYLOAD_INVALID')) {
    const blockingFields = input.canonicalMappingDiagnostics.invalidFields.filter(
      (field) => field.severity === 'BLOCKER',
    );
    if (blockingFields.length > 0) {
      errors.push(...blockingFields);
    } else {
      errors.push({
        field: '$product',
        code: 'PRODUCT_CANONICAL_MAPPER_SCHEMA_MISMATCH',
        message:
          'Produto Bling nao foi convertido para canonical por motivo nao classificado; revisar raw shape antes de escrita real.',
        severity: 'BLOCKER',
      });
    }
  }

  if (
    input.canonicalMappingDiagnostics.usedFallback &&
    !input.mapperBlockers.includes('PRODUCT_PAYLOAD_INVALID')
  ) {
    warnings.push({
      field: '$product',
      code: 'BLING_PRODUCT_CANONICAL_MAPPING_USED_SAFE_FALLBACK',
      message: 'Mapper canonical falhou, mas fallback seguro montou os campos minimos do dry-run.',
      severity: 'WARNING',
    });
  }

  warnings.push(
    ...input.canonicalMappingDiagnostics.invalidFields.filter(
      (field) => field.severity === 'WARNING',
    ),
  );

  if (input.mapperWarnings.includes('BLING_PRODUCT_STOCK_NEGATIVE_REQUIRES_POLICY')) {
    warnings.push({
      field: 'estoque',
      code: 'BLING_PRODUCT_STOCK_NEGATIVE_REQUIRES_POLICY',
      message:
        'Estoque negativo da Bling foi separado para stockPolicy e nao sera usado como quantidade Magazord.',
      severity: 'WARNING',
    });
  }

  const mappedPayload = isRecord(input.mappedPayload) ? input.mappedPayload : {};
  if (!readNonEmptyPayloadString(mappedPayload.descricaoCurta)) {
    warnings.push({
      field: 'descricaoCurta',
      code: 'PRODUCT_DESCRIPTION_EMPTY',
      message:
        'Descricao curta nao esta preenchida no preview; confirmar se e obrigatoria no contrato Magazord.',
      severity: 'WARNING',
    });
  }

  if (!input.product.description?.trim()) {
    warnings.push({
      field: 'descricao',
      code: 'PRODUCT_DESCRIPTION_EMPTY',
      message: 'Descricao do produto nao esta preenchida ou nao foi extraida da Bling.',
      severity: 'WARNING',
    });
  }

  return {
    valid: errors.length === 0,
    errors: dedupeIssues(errors),
    warnings: dedupeIssues(warnings),
  };
}

function buildSuccessfulCanonicalMappingDiagnostics(
  rawProduct: unknown,
  product: CanonicalProduct,
): CanonicalMappingDiagnostics {
  return {
    attempted: true,
    usedFallback: false,
    sourceRawKeys: getSafeRawKeys(rawProduct),
    missingFields: [],
    invalidFields: [],
    normalizedFields: buildNormalizedFields(product),
    recoverable: true,
  };
}

function buildFallbackCanonicalMappingDiagnostics(
  rawProduct: unknown,
  product: CanonicalProduct,
  diagnostic: ReturnType<typeof sanitizeDiagnosticError>,
): CanonicalMappingDiagnostics {
  const missingFields = buildMinimumMissingFields(product);
  const invalidFields = buildMinimumInvalidFields(rawProduct, product);
  return {
    attempted: true,
    usedFallback: true,
    failureCode: diagnostic.errorCode,
    failureMessage: diagnostic.errorMessage,
    sourceRawKeys: getSafeRawKeys(rawProduct),
    missingFields,
    invalidFields,
    normalizedFields: buildNormalizedFields(product),
    fallbackReason: classifyFallbackReason(diagnostic, rawProduct),
    recoverable: !invalidFields.some((field) => field.severity === 'BLOCKER'),
  };
}

function buildMinimumMissingFields(product: CanonicalProduct): string[] {
  return [
    ...(!product.sku.trim() || product.sku === 'SKU_NOT_AVAILABLE' ? ['codigo'] : []),
    ...(!product.name.trim() || product.name === 'NAME_NOT_AVAILABLE' ? ['nome'] : []),
    ...(product.price === undefined ? ['preco'] : []),
  ];
}

function buildMinimumInvalidFields(
  rawProduct: unknown,
  product: CanonicalProduct,
): ProductPayloadValidationIssue[] {
  const rawPrice = isRecord(rawProduct)
    ? extractNumericValue(rawProduct.preco ?? rawProduct.price)
    : undefined;
  const rawStock = extractRawStockQuantity(rawProduct);
  return [
    ...(!product.sku.trim() || product.sku === 'SKU_NOT_AVAILABLE'
      ? [
          {
            field: 'codigo',
            code: 'BLING_PRODUCT_SKU_MISSING',
            message:
              'SKU/codigo da Bling ausente; codigo do produto Magazord nao pode ser montado.',
            severity: 'BLOCKER' as const,
          },
        ]
      : []),
    ...(!product.name.trim() || product.name === 'NAME_NOT_AVAILABLE'
      ? [
          {
            field: 'nome',
            code: 'BLING_PRODUCT_NAME_MISSING',
            message: 'Nome da Bling ausente; nome do produto Magazord nao pode ser montado.',
            severity: 'BLOCKER' as const,
          },
        ]
      : []),
    ...(rawPrice !== undefined && rawPrice < 0
      ? [
          {
            field: 'preco',
            code: 'BLING_PRODUCT_PRICE_INVALID',
            message: 'Preco da Bling e negativo ou invalido para o payload de produto.',
            severity: 'BLOCKER' as const,
          },
        ]
      : []),
    ...(product.price === undefined && (rawPrice === undefined || rawPrice >= 0)
      ? [
          {
            field: 'preco',
            code: 'BLING_PRODUCT_PRICE_INVALID',
            message: 'Preco da Bling nao foi extraido como numero valido.',
            severity: 'BLOCKER' as const,
          },
        ]
      : []),
    ...(rawStock !== undefined && rawStock < 0
      ? [
          {
            field: 'estoque',
            code: 'BLING_PRODUCT_STOCK_NEGATIVE_REQUIRES_POLICY',
            message:
              'Estoque negativo da Bling requer politica de quantidade e nao invalida o payload principal do produto.',
            severity: 'WARNING' as const,
          },
        ]
      : []),
  ];
}

function buildNormalizedFields(product: CanonicalProduct): string[] {
  return [
    ...(!product.sku || product.sku === 'SKU_NOT_AVAILABLE' ? [] : ['codigo']),
    ...(!product.name || product.name === 'NAME_NOT_AVAILABLE' ? [] : ['nome']),
    ...(product.price === undefined ? [] : ['preco']),
    'ativo',
    ...(product.description ? ['descricao'] : []),
    ...(product.shortDescription ? ['descricaoCurta'] : []),
  ];
}

function classifyFallbackReason(
  diagnostic: ReturnType<typeof sanitizeDiagnosticError>,
  rawProduct: unknown,
): string {
  const rawStock = extractRawStockQuantity(rawProduct);
  if (rawStock !== undefined && rawStock < 0) {
    return 'BLING_STOCK_NEGATIVE_SEPARATED_TO_STOCK_POLICY';
  }
  if (diagnostic.errorMessage.toLowerCase().includes('sku')) return 'BLING_PRODUCT_SKU_MISSING';
  if (diagnostic.errorMessage.toLowerCase().includes('name')) {
    return 'BLING_PRODUCT_NAME_MISSING';
  }
  if (diagnostic.errorMessage.toLowerCase().includes('price')) {
    return 'BLING_PRODUCT_PRICE_INVALID';
  }
  return diagnostic.errorCode;
}

function getSafeRawKeys(rawProduct: unknown): string[] {
  if (!isRecord(rawProduct)) return [];
  return Object.keys(rawProduct).filter(
    (key) =>
      !['token', 'secret', 'authorization', 'password', 'senha'].some((sensitive) =>
        key.toLowerCase().includes(sensitive),
      ),
  );
}

function dedupeIssues(issues: ProductPayloadValidationIssue[]): ProductPayloadValidationIssue[] {
  const seen = new Set<string>();
  return issues.filter((issue) => {
    const key = `${issue.field}:${issue.code}:${issue.severity}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function buildCategoryMappingDiagnostics(
  reference: ReturnType<typeof extractCategoryReference>,
  result: {
    resolved: boolean;
    mapping?: {
      id: string;
      name: string;
      path: string | null;
      blingCategoryId: string | null;
      magazordCategoryId: string | null;
      syncStatus: string;
    };
    missingReason?: string;
    warnings: string[];
  },
) {
  const sourceCategoryFromBling = reference.name ?? reference.path;
  const blockers = result.resolved ? [] : ['CATEGORY_MAPPING_MISSING'];
  const warnings = sourceCategoryFromBling ? [] : ['BLING_PRODUCT_CATEGORY_MISSING'];
  return {
    sourceCategoryFromBling,
    sourceCategoryIdFromBling: reference.blingCategoryId,
    sourceCategoryNameFromBling: reference.name,
    candidateCategoryPath: reference.path,
    existingCategoryMappingFound: result.resolved,
    targetMagazordCategoryId: result.mapping?.magazordCategoryId,
    mapping: result.mapping
      ? {
          id: result.mapping.id,
          name: result.mapping.name,
          path: result.mapping.path,
          blingCategoryId: result.mapping.blingCategoryId,
          magazordCategoryId: result.mapping.magazordCategoryId,
          syncStatus: result.mapping.syncStatus,
        }
      : null,
    missingReason: result.missingReason,
    blockers,
    warnings,
    nextRecommendedAction: result.resolved
      ? 'Categoria resolvida localmente para o produto CAME.'
      : 'Criar ou confirmar mapping local de categoria CAME para uma categoria Magazord antes de escrita real.',
  };
}

function buildBrandMappingDiagnostics(
  reference: ReturnType<typeof extractBrandReference>,
  result: {
    resolved: boolean;
    mapping?: {
      id: string;
      name: string;
      blingBrandId: string | null;
      magazordBrandId: string | null;
      syncStatus: string;
    };
    missingReason?: string;
    warnings: string[];
  },
) {
  const sourceBrandFromBling = reference.name;
  const blockers = result.resolved ? [] : ['BRAND_MAPPING_MISSING'];
  const warnings = sourceBrandFromBling ? [] : ['BLING_PRODUCT_BRAND_MISSING'];
  return {
    sourceBrandFromBling,
    sourceBrandIdFromBling: reference.blingBrandId,
    sourceBrandNameFromBling: reference.name,
    existingBrandMappingFound: result.resolved,
    targetMagazordBrandId: result.mapping?.magazordBrandId,
    mapping: result.mapping
      ? {
          id: result.mapping.id,
          name: result.mapping.name,
          blingBrandId: result.mapping.blingBrandId,
          magazordBrandId: result.mapping.magazordBrandId,
          syncStatus: result.mapping.syncStatus,
        }
      : null,
    missingReason: result.missingReason,
    blockers,
    warnings,
    nextRecommendedAction: result.resolved
      ? 'Marca resolvida localmente para o produto CAME.'
      : 'Criar ou confirmar mapping local de marca CAME para uma marca Magazord antes de escrita real.',
  };
}

function buildOperatorActionChecklist(input: {
  derivativeCode: string;
  quantity: number | null;
  targetDepositId: number;
  categoryReady: boolean;
  brandReady: boolean;
  originConfirmed: boolean;
}) {
  return [
    {
      id: 'CONFIRM_DERIVATIVE_CODE',
      status: 'PENDING',
      suggestedValue: input.derivativeCode,
    },
    {
      id: 'CONFIRM_INITIAL_STOCK_QUANTITY',
      status: 'PENDING',
      suggestedValue: input.quantity,
    },
    {
      id: 'CONFIRM_STOCK_MOVEMENT_ORIGIN',
      status: input.originConfirmed ? 'DONE' : 'PENDING',
    },
    {
      id: 'PREPARE_CATEGORY_MAPPING',
      status: input.categoryReady ? 'DONE' : 'PENDING',
    },
    {
      id: 'PREPARE_BRAND_MAPPING',
      status: input.brandReady ? 'DONE' : 'PENDING',
    },
    {
      id: 'CONFIRM_MAGAZORD_DEPOSIT_STOCK_MOVEMENT',
      status: 'PENDING',
      suggestedValue: input.targetDepositId,
    },
  ];
}

function buildDerivativeConfirmation(
  input: CameFinalPreflightInput,
  expectedDerivativeCode: string,
) {
  const confirmedCode = input.confirmedDerivativeCode?.trim() ?? '';
  const sanitized = buildDerivativeCodeSanitization({ overrideCode: confirmedCode });
  const safeCode = sanitized.derivativeCodeCandidate;
  const confirmed = Boolean(
    input.confirmDerivativeCode && safeCode && safeCode === expectedDerivativeCode,
  );
  const blockers = [
    ...(!input.confirmDerivativeCode
      ? ['MAGAZORD_DERIVATIVE_CODE_REQUIRES_OPERATOR_CONFIRMATION']
      : []),
    ...(!safeCode ? ['MAGAZORD_DERIVATIVE_CODE_NOT_CONFIRMED'] : []),
    ...(input.confirmDerivativeCode && safeCode && safeCode !== expectedDerivativeCode
      ? ['MAGAZORD_DERIVATIVE_CODE_NOT_CONFIRMED']
      : []),
  ];
  const warnings = [
    ...(safeCode && safeCode !== confirmedCode
      ? ['MAGAZORD_DERIVATIVE_CODE_NORMALIZED_FROM_OPERATOR_INPUT']
      : []),
    ...(safeCode && safeCode !== expectedDerivativeCode
      ? ['MAGAZORD_DERIVATIVE_CODE_OPERATOR_OVERRIDE']
      : []),
  ];
  return {
    confirmed,
    confirmedCode,
    normalizedConfirmedCode: safeCode,
    expectedDerivativeCode,
    blockers: Array.from(new Set(blockers)),
    warnings: Array.from(new Set(warnings)),
    confirmation: {
      id: 'CONFIRM_DERIVATIVE_CODE',
      confirmed,
      status: confirmed ? 'DONE' : 'PENDING',
      expectedValue: expectedDerivativeCode,
      providedValue: confirmedCode || null,
      normalizedProvidedValue: safeCode || null,
      blockers: Array.from(new Set(blockers)),
      warnings: Array.from(new Set(warnings)),
    },
  };
}

function buildInitialStockQuantityConfirmation(input: CameFinalPreflightInput) {
  const quantity = input.confirmedInitialStockQuantity;
  const validQuantity = typeof quantity === 'number' && Number.isFinite(quantity) && quantity > 0;
  const confirmed = Boolean(input.confirmInitialStockQuantity && validQuantity);
  const blockers = [
    ...(!input.confirmInitialStockQuantity
      ? ['CAME_STOCK_QUANTITY_REQUIRES_OPERATOR_CONFIRMATION']
      : []),
    ...(input.confirmInitialStockQuantity && !validQuantity ? ['CAME_STOCK_QUANTITY_INVALID'] : []),
  ];
  return {
    confirmed,
    quantity: validQuantity ? quantity : null,
    blockers: Array.from(new Set(blockers)),
    warnings: [],
    confirmation: {
      id: 'CONFIRM_INITIAL_STOCK_QUANTITY',
      confirmed,
      status: confirmed ? 'DONE' : 'PENDING',
      providedValue: quantity ?? null,
      blockers: Array.from(new Set(blockers)),
      warnings: [],
    },
  };
}

function buildOriginMovementDiagnostics(
  value: number | null | undefined,
  allowedValues: string[],
  confirmedInput?: boolean,
) {
  const provided = typeof value === 'number' && Number.isInteger(value) && value >= 0;
  const allowedByConfig = provided && allowedValues.includes(String(value));
  const confirmed = confirmedInput === true && allowedByConfig;
  const warnings = [
    ...(provided && !allowedByConfig
      ? ['MAGAZORD_STOCK_MOVEMENT_ORIGIN_OPERATOR_PROVIDED_BUT_NOT_CONFIRMED']
      : []),
    ...(allowedByConfig && allowedValues.length > 0
      ? [
          'MAGAZORD_STOCK_MOVEMENT_ORIGIN_ALLOWED_BY_LOCAL_CONFIG_BUT_REQUIRES_PROVIDER_CONFIRMATION',
          'MAGAZORD_STOCK_MOVEMENT_ORIGIN_REQUIRES_PROVIDER_CONFIRMATION',
        ]
      : []),
  ];
  const blockers = [
    ...(!provided ? ['MAGAZORD_STOCK_MOVEMENT_ORIGIN_NOT_CONFIRMED'] : []),
    ...(provided && !allowedByConfig
      ? ['MAGAZORD_STOCK_MOVEMENT_ORIGIN_NOT_ALLOWED_BY_CONFIG']
      : []),
    ...(allowedByConfig && confirmedInput !== true
      ? ['MAGAZORD_STOCK_MOVEMENT_ORIGIN_REQUIRES_OPERATOR_CONFIRMATION']
      : []),
  ];
  return {
    provided,
    value: provided ? value : null,
    source: provided ? 'OPERATOR_PROVIDED' : 'NOT_PROVIDED',
    knownAllowedValues: allowedValues,
    allowedByConfig,
    documentedMeaning: null,
    requiresProviderConfirmation: true,
    validForDryRun: true,
    validForRealCandidate: confirmed,
    blockers,
    warnings,
    confirmation: {
      id: 'CONFIRM_STOCK_MOVEMENT_ORIGIN',
      confirmed,
      status: confirmed ? 'DONE' : 'PENDING',
      providedValue: provided ? value : null,
      blockers,
      warnings,
    },
  };
}

function buildCameStockMovementIdempotencyKey(input: {
  accountId: string;
  blingProductId: string;
  derivativeCode: string;
  depositId: number;
  tipoOperacao: number | null;
  origemMovimento: number | null;
  quantity: number | null;
}) {
  return [
    'CAME_STOCK_MOVEMENT',
    input.accountId,
    input.blingProductId,
    input.derivativeCode || 'NO_DERIVATIVE_CODE',
    String(input.depositId),
    input.tipoOperacao === null ? 'NO_TIPO_OPERACAO' : String(input.tipoOperacao),
    input.origemMovimento === null ? 'NO_ORIGEM_MOVIMENTO' : String(input.origemMovimento),
    input.quantity === null ? 'NO_QUANTITY' : String(input.quantity),
  ].join(':');
}

function buildCameProductCreateIdempotencyKey(input: {
  accountId: string;
  blingProductId: string;
  derivativeCode: string;
  categoryId: string;
  brandId: string;
}) {
  return [
    'CAME_PRODUCT_CREATE',
    input.accountId,
    input.blingProductId,
    input.derivativeCode || 'NO_DERIVATIVE_CODE',
    input.categoryId || 'NO_CATEGORY',
    input.brandId || 'NO_BRAND',
  ].join(':');
}

function buildCameParentProductCreateIdempotencyKey(input: {
  accountId: string;
  blingProductId: string;
  parentProductCode: string;
  brandId: string;
  categoryId: string;
  storeId: string;
}) {
  return [
    'CAME_PARENT_PRODUCT_CREATE',
    input.accountId,
    input.blingProductId,
    input.parentProductCode || 'NO_PARENT_CODE',
    input.brandId || 'NO_BRAND',
    input.categoryId || 'NO_CATEGORY',
    input.storeId || 'NO_STORE',
  ].join(':');
}

function buildCameProductDerivativeCreateIdempotencyKey(input: {
  accountId: string;
  blingProductId: string;
  parentProductCode: string;
  derivativeProductCode: string;
  storeId: string;
}) {
  return [
    'CAME_PRODUCT_DERIVATIVE_CREATE',
    input.accountId,
    input.blingProductId,
    input.parentProductCode || 'NO_PARENT_CODE',
    input.derivativeProductCode || 'NO_DERIVATIVE_CODE',
    input.storeId || 'NO_STORE',
  ].join(':');
}

function stripEndpointFromPayload(payload: unknown) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return payload;
  }
  const copy = { ...(payload as Record<string, unknown>) };
  delete copy.endpoint;
  return copy;
}

function buildCameCatalogCodePlan(input: {
  originalSku: string;
  confirmedParentProductCode?: string;
  confirmedDerivativeProductCode?: string;
  confirmCodes?: boolean;
}) {
  const originalSku = input.originalSku;
  const normalizedLongCode = normalizeMagazordCode(originalSku);
  const suggestedCodes = suggestCamePilotCatalogCodes(normalizedLongCode);
  const parentProductCodeCandidate =
    nonEmpty(input.confirmedParentProductCode) ?? suggestedCodes.parentProductCodeCandidate;
  const derivativeProductCodeCandidate =
    nonEmpty(input.confirmedDerivativeProductCode) ?? suggestedCodes.derivativeProductCodeCandidate;
  const parentValidation = validateMagazordCode(parentProductCodeCandidate);
  const derivativeValidation = validateMagazordCode(derivativeProductCodeCandidate);
  const blockers = [
    ...parentValidation.blockers.map((code) => `PARENT_${code}`),
    ...derivativeValidation.blockers.map((code) => `DERIVATIVE_${code}`),
    ...(input.confirmCodes === true ? [] : ['CAME_CATALOG_CODES_REQUIRE_OPERATOR_CONFIRMATION']),
  ];
  const warnings = [
    ...(normalizedLongCode !== parentProductCodeCandidate ||
    normalizedLongCode !== derivativeProductCodeCandidate
      ? ['MAGAZORD_PRODUCT_CODES_NORMALIZED_AND_SHORTENED_FROM_BLING_SKU']
      : []),
    ...(input.confirmedParentProductCode &&
    input.confirmedParentProductCode !== suggestedCodes.parentProductCodeCandidate
      ? ['CAME_PARENT_PRODUCT_CODE_OPERATOR_OVERRIDE']
      : []),
    ...(input.confirmedDerivativeProductCode &&
    input.confirmedDerivativeProductCode !== suggestedCodes.derivativeProductCodeCandidate
      ? ['CAME_PRODUCT_DERIVATIVE_CODE_OPERATOR_OVERRIDE']
      : []),
  ];

  return {
    originalSku,
    normalizedLongCode,
    previousDerivativeCode: CAME_PILOT_DERIVATIVE_CODE,
    parentProductCodeCandidate,
    derivativeProductCodeCandidate,
    maxLength: CAME_MAGAZORD_CODE_MAX_LENGTH,
    normalizationApplied: originalSku !== normalizedLongCode,
    shorteningApplied:
      normalizedLongCode !== parentProductCodeCandidate ||
      normalizedLongCode !== derivativeProductCodeCandidate,
    normalizationRulesApplied: [
      'lowercase',
      'remove-accents',
      'spaces-to-hyphen',
      'safe-chars-only',
      'collapse-hyphen',
      'max-25',
    ],
    parentCodeDiagnostics: parentValidation,
    derivativeCodeDiagnostics: derivativeValidation,
    operatorConfirmed: input.confirmCodes === true,
    safeForRealPayload:
      input.confirmCodes === true &&
      parentValidation.valid &&
      derivativeValidation.valid &&
      parentProductCodeCandidate.length <= CAME_MAGAZORD_CODE_MAX_LENGTH &&
      derivativeProductCodeCandidate.length <= CAME_MAGAZORD_CODE_MAX_LENGTH,
    blockers,
    warnings: Array.from(new Set(warnings)),
  };
}

function suggestCamePilotCatalogCodes(normalizedLongCode: string) {
  if (normalizedLongCode === CAME_PILOT_DERIVATIVE_CODE) {
    return {
      parentProductCodeCandidate: CAME_PILOT_PARENT_PRODUCT_CODE,
      derivativeProductCodeCandidate: CAME_PILOT_DERIVATIVE_PRODUCT_CODE,
    };
  }
  const shortened = normalizedLongCode
    .replace(/^vestido-/, 'v')
    .replace(/^v-gatinho/, 'vgatinho')
    .replace(/-cinza-(\d+)$/, '-$1');
  const parts = shortened.split('-').filter(Boolean);
  const maybeSize = parts.at(-1);
  const hasSizeSuffix = Boolean(maybeSize && /^\d{1,3}$/.test(maybeSize));
  const derivativeProductCodeCandidate = truncateSafeCode(shortened);
  const parentProductCodeCandidate = truncateSafeCode(
    hasSizeSuffix ? parts.slice(0, -1).join('-') : shortened,
  );
  return {
    parentProductCodeCandidate,
    derivativeProductCodeCandidate,
  };
}

function normalizeMagazordCode(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function truncateSafeCode(value: string) {
  const safe = normalizeMagazordCode(value);
  if (safe.length <= CAME_MAGAZORD_CODE_MAX_LENGTH) return safe;
  return safe.slice(0, CAME_MAGAZORD_CODE_MAX_LENGTH).replace(/-+$/g, '');
}

function validateMagazordCode(value: string) {
  const blockers = [
    ...(!value ? ['MAGAZORD_CODE_REQUIRED'] : []),
    ...(value.length > CAME_MAGAZORD_CODE_MAX_LENGTH ? ['MAGAZORD_CODE_TOO_LONG'] : []),
    ...(!/^[a-z0-9_-]+$/.test(value) ? ['MAGAZORD_CODE_UNSAFE_CHARACTERS'] : []),
  ];
  return {
    value,
    valid: blockers.length === 0,
    length: value.length,
    maxLength: CAME_MAGAZORD_CODE_MAX_LENGTH,
    blockers,
  };
}

function buildProductAllowlistBlockers(input: {
  realEnabled: boolean;
  blingProductAllowed: boolean;
  derivativeCodeAllowed: boolean;
  categoryAllowed: boolean;
  brandAllowed: boolean;
}) {
  return [
    ...(!input.realEnabled ? ['CAME_PRODUCT_REAL_DISABLED'] : []),
    ...(!input.blingProductAllowed ? ['CAME_PRODUCT_BLING_PRODUCT_NOT_ALLOWED'] : []),
    ...(!input.derivativeCodeAllowed ? ['CAME_PRODUCT_DERIVATIVE_CODE_NOT_ALLOWED'] : []),
    ...(!input.categoryAllowed ? ['CAME_PRODUCT_CATEGORY_NOT_ALLOWED'] : []),
    ...(!input.brandAllowed ? ['CAME_PRODUCT_BRAND_NOT_ALLOWED'] : []),
  ];
}

function getCameCatalogRequirementConfig(config: AppConfigService) {
  return {
    storeId: nonEmpty(config.cameMagazordStoreId) ?? null,
    sizeDerivationId: nonEmpty(config.cameMagazordSizeDerivationId) ?? null,
    colorDerivationId: nonEmpty(config.cameMagazordColorDerivationId) ?? null,
    sizeDerivationItemId: nonEmpty(config.cameMagazordSizeDerivationItemId) ?? null,
    colorDerivationItemId: nonEmpty(config.cameMagazordColorDerivationItemId) ?? null,
  };
}

function buildCameCatalogRequirementBlockers(input: {
  storeId: string | null;
  sizeDerivationId: string | null;
  colorDerivationId: string | null;
  sizeDerivationItemId: string | null;
  colorDerivationItemId: string | null;
  originFiscalConfirmed: boolean;
}) {
  return [
    ...(!input.storeId ? ['CAME_MAGAZORD_STORE_ID_NOT_CONFIRMED'] : []),
    ...(!input.originFiscalConfirmed ? ['MAGAZORD_PRODUCT_ORIGEM_FISCAL_NOT_CONFIRMED'] : []),
    ...(!input.sizeDerivationId ? ['MAGAZORD_SIZE_DERIVATION_ID_NOT_CONFIRMED'] : []),
    ...(!input.colorDerivationId ? ['MAGAZORD_COLOR_DERIVATION_ID_NOT_CONFIRMED'] : []),
    ...(!input.sizeDerivationItemId ? ['MAGAZORD_SIZE_DERIVATION_ITEM_NOT_CONFIRMED'] : []),
    ...(!input.colorDerivationItemId ? ['MAGAZORD_COLOR_DERIVATION_ITEM_NOT_CONFIRMED'] : []),
  ];
}

function requirement(id: string, passed: boolean) {
  return {
    id,
    status: passed ? 'READY' : 'MISSING',
    passed,
  };
}

function buildStockMovementExecutionGuardBlockers(input: {
  blingProductId: string;
  expectedBlingProductId: string;
  derivativeCode: string;
  expectedDerivativeCode: string;
  quantity: number | null;
  depositId: number;
  tipo: number | null;
  tipoOperacao: number | null;
  origemMovimento: number | null;
  confirmationPhrase?: string;
  expectedConfirmationPhrase: string;
  finalPreflightStage: string;
  config: {
    realEnabled: boolean;
    allowedDerivativeCodes: string[];
    allowedDepositIds: string[];
    allowedOriginMovements: string[];
  };
  existingExecutionFound: boolean;
}) {
  return [
    ...(!input.config.realEnabled ? ['CAME_STOCK_MOVEMENT_REAL_DISABLED'] : []),
    ...(!input.confirmationPhrase ? ['CONFIRMATION_PHRASE_REQUIRED'] : []),
    ...(input.confirmationPhrase && input.confirmationPhrase !== input.expectedConfirmationPhrase
      ? ['CONFIRMATION_PHRASE_INVALID']
      : []),
    ...(input.blingProductId !== input.expectedBlingProductId
      ? ['CAME_STOCK_MOVEMENT_BLING_PRODUCT_NOT_ALLOWED']
      : []),
    ...(!input.config.allowedDerivativeCodes.includes(input.derivativeCode)
      ? ['CAME_STOCK_MOVEMENT_DERIVATIVE_CODE_NOT_ALLOWED']
      : []),
    ...(!input.config.allowedDepositIds.includes(String(input.depositId))
      ? ['CAME_STOCK_MOVEMENT_DEPOSIT_NOT_ALLOWED']
      : []),
    ...(input.origemMovimento === null ||
    !input.config.allowedOriginMovements.includes(String(input.origemMovimento))
      ? ['MAGAZORD_STOCK_MOVEMENT_ORIGIN_NOT_ALLOWED_BY_CONFIG']
      : []),
    ...(!input.derivativeCode || input.derivativeCode !== input.expectedDerivativeCode
      ? ['MAGAZORD_DERIVATIVE_CODE_NOT_CONFIRMED']
      : []),
    ...(input.quantity === null || input.quantity <= 0 ? ['CAME_STOCK_QUANTITY_INVALID'] : []),
    ...(input.tipo !== 1 ? ['MAGAZORD_STOCK_TYPE_INVALID_FOR_CAME_INITIAL_ENTRY'] : []),
    ...(input.tipoOperacao !== 1
      ? ['MAGAZORD_STOCK_OPERATION_TYPE_MUST_BE_ENTRY_FOR_CAME_INITIAL_LOAD']
      : []),
    ...(input.origemMovimento !== 1
      ? ['MAGAZORD_STOCK_MOVEMENT_ORIGIN_MUST_BE_ENTRY_ADJUSTMENT_FOR_CAME_INITIAL_LOAD']
      : []),
    ...(input.finalPreflightStage !== 'READY_FOR_FUTURE_REAL_CONTROLLED_PROMPT'
      ? ['FINAL_PREFLIGHT_NOT_READY_FOR_CONTROLLED_EXECUTION']
      : []),
    ...(input.existingExecutionFound ? ['CAME_STOCK_MOVEMENT_ALREADY_EXECUTED'] : []),
  ];
}

function sanitizeProviderResponseSummary(response: unknown) {
  if (response && typeof response === 'object') {
    const record = response as Record<string, unknown>;
    return {
      status: typeof record.status === 'string' ? record.status : undefined,
      message: typeof record.message === 'string' ? record.message : undefined,
      rawKeys: Object.keys(record).slice(0, 20),
    };
  }
  return { rawType: typeof response };
}

function classifyStockMovementProviderError(error: unknown) {
  const code =
    error instanceof ApplicationError
      ? error.code
      : 'MAGAZORD_STOCK_MOVEMENT_PROVIDER_UNCERTAIN_RESULT';
  if (code === 'MAGAZORD_STOCK_MOVEMENT_PROVIDER_VALIDATION_ERROR') {
    return {
      code,
      message: 'Magazord rejected the stock movement payload.',
      retryable: false,
      nextRecommendedAction:
        'Nao repetir. Revisar payload/contrato no painel ou suporte Magazord antes de nova tentativa.',
    };
  }
  if (code === 'MAGAZORD_STOCK_MOVEMENT_AUTH_OR_PERMISSION_ERROR') {
    return {
      code,
      message: 'Magazord denied the stock movement request by auth or permission.',
      retryable: false,
      nextRecommendedAction:
        'Nao repetir. Corrigir permissao/autorizacao Magazord antes de nova tentativa.',
    };
  }
  return {
    code: 'MAGAZORD_STOCK_MOVEMENT_PROVIDER_UNCERTAIN_RESULT',
    message: 'Provider result is uncertain after stock movement POST attempt.',
    retryable: true,
    nextRecommendedAction:
      'Nao repetir automaticamente. Verificar manualmente no painel Magazord antes de qualquer retry.',
  };
}

function hasUncertainResultMetadata(record: { metadata?: unknown } | null | undefined) {
  return metadataBoolean(record?.metadata, 'uncertainResult');
}

function metadataBoolean(metadata: unknown, key: string) {
  return Boolean(
    metadata && typeof metadata === 'object' && (metadata as Record<string, unknown>)[key] === true,
  );
}

function isLegacyStockAttemptResolvedForCurrentDerivative(
  record: { metadata?: unknown } | null | undefined,
  currentDerivativeCode: string,
) {
  const metadata = record?.metadata;
  return (
    readStringField(metadata, 'resolutionStatus') === CAME_STOCK_LEGACY_RESOLUTION_STATUS &&
    readStringField(metadata, 'resolvedForDerivativeCode') === currentDerivativeCode &&
    readStringField(metadata, 'legacyDerivativeCode') === CAME_PILOT_DERIVATIVE_CODE
  );
}

function buildLegacyStockResolutionSummary(metadata: unknown) {
  if (readStringField(metadata, 'resolutionStatus') !== CAME_STOCK_LEGACY_RESOLUTION_STATUS) {
    return null;
  }
  return {
    resolutionStatus: readStringField(metadata, 'resolutionStatus'),
    resolvedForDerivativeCode: readStringField(metadata, 'resolvedForDerivativeCode'),
    legacyDerivativeCode: readStringField(metadata, 'legacyDerivativeCode'),
    resolvedAt: readStringField(metadata, 'resolvedAt'),
    resolvedBy: readStringField(metadata, 'resolvedBy'),
    evidence: sanitizeJsonForDiagnostics(readUnknownField(metadata, 'evidence')),
  };
}

function summarizeCameLocalIdempotency(
  record: {
    key: string;
    status: string;
    metadata: unknown;
    lockedAt: Date | null;
    completedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  } | null,
) {
  if (!record) return null;
  return {
    key: record.key,
    status: record.status,
    lockedAt: record.lockedAt,
    completedAt: record.completedAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    metadata: sanitizeJsonForDiagnostics(record.metadata),
  };
}

function summarizeCameLocalSyncLog(
  syncLog: {
    id: string;
    status: string;
    errorCode: string | null;
    retryable: boolean | null;
    createdAt: Date;
    responsePayload: unknown;
  } | null,
) {
  if (!syncLog) return null;
  return {
    id: syncLog.id,
    status: syncLog.status,
    errorCode: syncLog.errorCode,
    retryable: syncLog.retryable,
    createdAt: syncLog.createdAt,
    responsePayload: sanitizeJsonForDiagnostics(syncLog.responsePayload),
  };
}

function buildCamePilotCompletionEvidence(
  providerReadFound: boolean,
  idempotencyRecord: { status: string } | null,
  syncLog: { status: string } | null,
) {
  const idempotencyCompleted = idempotencyRecord?.status === 'COMPLETED';
  const syncLogSucceeded = syncLog?.status === 'SUCCESS';
  return {
    providerReadFound,
    idempotencyCompleted,
    syncLogSucceeded,
    operationalStatus:
      providerReadFound && idempotencyCompleted && syncLogSucceeded
        ? 'PROVIDER_READ_AND_LOCAL_AUDIT_COMPLETED'
        : idempotencyCompleted && syncLogSucceeded
          ? 'LOCAL_AUDIT_COMPLETED_PROVIDER_READ_DIAGNOSTIC'
          : 'INCOMPLETE_OR_REQUIRES_REVIEW',
  };
}

function buildCamePilotHardcodedFieldReport() {
  return {
    reportType: 'CAME_PILOT_HARDCODE_AUDIT',
    alreadyParameterized: [
      'blingProductId path parameter for candidate-readiness',
      'Bling product read by requested id',
      'candidate SKU/name/price/stock/image extraction',
      'candidate idempotency previews include requested blingProductId',
    ],
    stillPilotSpecific: [
      { field: 'completedPilotBlingProductId', value: CAME_PILOT_BLING_PRODUCT_ID },
      { field: 'pilotParentProductCode', value: CAME_PILOT_PARENT_PRODUCT_CODE },
      { field: 'pilotDerivativeProductCode', value: CAME_PILOT_DERIVATIVE_PRODUCT_CODE },
      { field: 'pilotLegacyDerivativeCode', value: CAME_PILOT_DERIVATIVE_CODE },
      { field: 'pilotBrandId', value: CAME_PILOT_BRAND_ID },
      { field: 'pilotCategoryId', value: CAME_PILOT_CATEGORY_ID },
      { field: 'pilotStoreId', value: '1' },
      { field: 'pilotSizeDerivationId', value: '2' },
      { field: 'pilotColorDerivationId', value: '1' },
      { field: 'pilotSizeDerivationItemId', value: '21' },
      { field: 'pilotColorDerivationItemId', value: '158' },
      { field: 'pilotDepositId', value: CAME_TARGET_DEPOSIT_ID },
      { field: 'pilotPriceTableId', value: '1' },
    ],
    blockersForSecondProduct: [
      'CAME_CANDIDATE_MAPPING_NOT_GENERALIZED',
      'CAME_CANDIDATE_CATEGORY_MAPPING_REQUIRES_OPERATOR_CONFIRMATION',
      'CAME_CANDIDATE_BRAND_MAPPING_REQUIRES_OPERATOR_CONFIRMATION',
      'CAME_CANDIDATE_DERIVATION_IDS_REQUIRE_OPERATOR_CONFIRMATION',
      'CAME_CANDIDATE_PRICE_TABLE_REQUIRES_OPERATOR_CONFIRMATION',
      'CAME_CANDIDATE_STOCK_DEPOSIT_AND_ORIGIN_REQUIRE_OPERATOR_CONFIRMATION',
    ],
    suggestedSafeParameterization: [
      'Persistir um plano CAME por blingProductId antes de qualquer janela real.',
      'Separar allowlists por novo codigo pai/derivacao e nunca usar wildcard.',
      'Exigir confirmacoes explicitas para marca, categoria, loja, derivacoes, tabelaPreco, deposito e origemMovimento.',
      'Gerar idempotencias novas por blingProductId e codigos confirmados.',
    ],
  };
}

function readLifecycleStageStatus(completionEvidence: unknown): string {
  const operationalStatus = readStringField(completionEvidence, 'operationalStatus');
  if (operationalStatus === 'PROVIDER_READ_AND_LOCAL_AUDIT_COMPLETED') return 'COMPLETED';
  if (operationalStatus === 'LOCAL_AUDIT_COMPLETED_PROVIDER_READ_DIAGNOSTIC') {
    return 'COMPLETED_WITH_PROVIDER_READ_WARNING';
  }
  if (
    readBooleanField(completionEvidence, 'idempotencyCompleted') === true &&
    readBooleanField(completionEvidence, 'syncLogSucceeded') === true
  ) {
    return 'COMPLETED_WITH_LOCAL_EVIDENCE';
  }
  return 'INCOMPLETE_OR_REQUIRES_REVIEW';
}

function readFirstProviderDataItem(response: unknown): Record<string, unknown> | null {
  const directData = readUnknownField(response, 'data');
  if (Array.isArray(directData) && isRecord(directData[0])) return directData[0];
  if (isRecord(directData)) {
    const nestedItems = readArrayField(directData, 'items');
    if (nestedItems && isRecord(nestedItems[0])) return nestedItems[0];
    return directData;
  }

  const directItems = readArrayField(response, 'items');
  if (directItems && isRecord(directItems[0])) return directItems[0];

  const dataPreview = readUnknownField(response, 'dataPreview');
  if (Array.isArray(dataPreview) && isRecord(dataPreview[0])) return dataPreview[0];
  if (isRecord(dataPreview)) {
    const previewItems = readArrayField(dataPreview, 'items');
    if (previewItems && isRecord(previewItems[0])) return previewItems[0];
  }

  return null;
}

function numberFromString(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const normalized = value.replace(',', '.');
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function buildStockLegacyAuditEvidence(input: {
  oldCodeStockRead: unknown;
  oldCodeMovementsRead: unknown;
  currentCodeStockRead: unknown;
  currentCodeMovementsRead: unknown;
}) {
  return {
    oldCodeStockTotal: readProviderTotal(input.oldCodeStockRead),
    oldCodeMovementTotal: readProviderTotal(input.oldCodeMovementsRead),
    currentCodeStockTotal: readProviderTotal(input.currentCodeStockRead),
    currentCodeMovementTotal: readProviderTotal(input.currentCodeMovementsRead),
  };
}

function readProviderTotal(readResult: unknown): number | null {
  const response = readUnknownField(readResult, 'response');
  const total = readNumberField(response, 'total');
  if (total !== undefined) return total;
  const data = readArrayField(response, 'data');
  if (data) return data.length;
  return null;
}

function buildUncertainStockMovementMetadata(payload: unknown, providerErrorCode: string) {
  return {
    uncertainResult: true,
    providerWritesPerformed: true,
    manualVerificationRequired: true,
    providerErrorCode,
    providerPath: '/v1/estoque',
    method: 'POST',
    payloadSummary: summarizeStockMovementPayload(payload),
  };
}

function buildUncertainProductCreateMetadata(
  payload: unknown,
  providerError: string | ProductCreateProviderErrorSummary,
) {
  const providerErrorCode = typeof providerError === 'string' ? providerError : providerError.code;
  return {
    uncertainResult: true,
    providerWritesPerformed: true,
    manualVerificationRequired: true,
    providerErrorCode,
    providerStatusCode:
      typeof providerError === 'string'
        ? undefined
        : readNumberField(providerError, 'providerStatusCode'),
    providerErrorMessage:
      typeof providerError === 'string'
        ? undefined
        : readStringField(providerError, 'providerErrorMessage'),
    sanitizedProviderBody:
      typeof providerError === 'string'
        ? undefined
        : readUnknownField(providerError, 'sanitizedProviderBody'),
    providerPath: '/produtos',
    method: 'POST',
    payloadSummary: summarizeProductCreatePayload(payload),
  };
}

function summarizeStockMovementPayload(payload: unknown) {
  const record = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : {};
  return {
    produto: typeof record.produto === 'string' ? record.produto : CAME_PILOT_DERIVATIVE_CODE,
    deposito:
      typeof record.deposito === 'number' ? record.deposito : Number(CAME_TARGET_DEPOSIT_ID),
    quantidade: typeof record.quantidade === 'number' ? record.quantidade : 1,
    tipo: typeof record.tipo === 'number' ? record.tipo : 1,
    tipoOperacao: typeof record.tipoOperacao === 'number' ? record.tipoOperacao : 1,
    origemMovimento:
      typeof record.origemMovimento === 'number'
        ? record.origemMovimento
        : Number(CAME_PILOT_ORIGIN_MOVEMENT_CANDIDATE),
  };
}

function summarizeProductCreatePayload(payload: unknown) {
  const record = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : {};
  return {
    codigo: typeof record.codigo === 'string' ? record.codigo : CAME_PILOT_DERIVATIVE_CODE,
    nome:
      typeof record.nome === 'string'
        ? record.nome
        : 'Vestido Infantil Blogueira Gatinhos Verão Confortável Bonito',
    categoriaId:
      typeof record.categoriaId === 'string' ? record.categoriaId : CAME_PILOT_CATEGORY_ID,
    marcaId: typeof record.marcaId === 'string' ? record.marcaId : CAME_PILOT_BRAND_ID,
    preco: typeof record.preco === 'number' ? record.preco : 26.05,
    ativo: typeof record.ativo === 'boolean' ? record.ativo : true,
  };
}

function summarizeParentProductCreatePayload(payload: unknown) {
  const record = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : {};
  return {
    codigo: typeof record.codigo === 'string' ? record.codigo : CAME_PILOT_PARENT_PRODUCT_CODE,
    nome:
      typeof record.nome === 'string'
        ? record.nome
        : 'Vestido Infantil Blogueira Gatinhos Verão Confortável Bonito',
    marca: typeof record.marca === 'number' ? record.marca : Number(CAME_PILOT_BRAND_ID),
    tipo: typeof record.tipo === 'number' ? record.tipo : 1,
    origemFiscal: typeof record.origemFiscal === 'number' ? record.origemFiscal : 0,
    categorias: Array.isArray(record.categorias) ? record.categorias : [18],
    derivacoes: Array.isArray(record.derivacoes) ? record.derivacoes : [2, 1],
    produtoLoja: Array.isArray(record.produtoLoja) ? record.produtoLoja : [{ loja: 1 }],
    ativo: typeof record.ativo === 'boolean' ? record.ativo : true,
  };
}

function validateParentProductPayloadForReal(payload: unknown) {
  const text = JSON.stringify(payload);
  const record = isRecord(payload) ? payload : {};
  const produtoLoja = Array.isArray(record.produtoLoja) ? record.produtoLoja : [];
  const blockers = [
    ...(!isRecord(payload) ? ['CAME_PARENT_PRODUCT_PAYLOAD_INVALID'] : []),
    ...(text.includes('"null"') ? ['CAME_PARENT_PRODUCT_PAYLOAD_CONTAINS_STRING_NULL'] : []),
    ...(text.includes('null') ? ['CAME_PARENT_PRODUCT_PAYLOAD_CONTAINS_NULL'] : []),
    ...(text.includes('undefined') ? ['CAME_PARENT_PRODUCT_PAYLOAD_CONTAINS_UNDEFINED'] : []),
    ...(readStringField(record, 'codigo') !== CAME_PILOT_PARENT_PRODUCT_CODE
      ? ['CAME_PARENT_PRODUCT_CODE_MISMATCH']
      : []),
    ...((readStringField(record, 'codigo') ?? '').length > CAME_MAGAZORD_CODE_MAX_LENGTH
      ? ['CAME_PARENT_PRODUCT_CODE_TOO_LONG']
      : []),
    ...(readNumberField(record, 'marca') !== Number(CAME_PILOT_BRAND_ID)
      ? ['CAME_PARENT_PRODUCT_BRAND_MISMATCH']
      : []),
    ...(readNumberField(record, 'tipo') !== 1 ? ['CAME_PARENT_PRODUCT_TYPE_INVALID'] : []),
    ...(readNumberField(record, 'origemFiscal') !== 0
      ? ['MAGAZORD_PRODUCT_ORIGEM_FISCAL_NOT_CONFIRMED']
      : []),
    ...(JSON.stringify(record.categorias) !== JSON.stringify([18])
      ? ['CAME_PARENT_PRODUCT_CATEGORY_MISMATCH']
      : []),
    ...(JSON.stringify(record.derivacoes) !== JSON.stringify([2, 1])
      ? ['CAME_PARENT_PRODUCT_DERIVATIONS_MISMATCH']
      : []),
    ...(JSON.stringify(produtoLoja) !== JSON.stringify([{ loja: 1 }])
      ? ['CAME_PARENT_PRODUCT_STORE_MISMATCH']
      : []),
  ];
  return {
    valid: blockers.length === 0,
    blockers: Array.from(new Set(blockers)),
  };
}

function summarizeProductDerivativeCreatePayload(payload: unknown) {
  const record = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : {};
  return {
    codigo: typeof record.codigo === 'string' ? record.codigo : CAME_PILOT_DERIVATIVE_PRODUCT_CODE,
    nome:
      typeof record.nome === 'string'
        ? record.nome
        : 'Vestido Infantil Blogueira Gatinhos Verão Confortável Bonito - Cinza - 4',
    ativo: typeof record.ativo === 'boolean' ? record.ativo : true,
    derivacoes: Array.isArray(record.derivacoes)
      ? record.derivacoes
      : [
          { derivacao: 2, derivacaoItemId: 21, valor: '4' },
          { derivacao: 1, derivacaoItemId: 158, valor: 'Cinza' },
        ],
    lojas: Array.isArray(record.lojas) ? record.lojas : [1],
  };
}

function summarizeCamePricePayload(payload: unknown) {
  const item: unknown = Array.isArray(payload) ? payload[0] : null;
  const record = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
  return [
    {
      produto:
        typeof record.produto === 'string' ? record.produto : CAME_PILOT_DERIVATIVE_PRODUCT_CODE,
      tabelaPreco: typeof record.tabelaPreco === 'number' ? record.tabelaPreco : 1,
      precoVenda: typeof record.precoVenda === 'number' ? record.precoVenda : 26.05,
    },
  ];
}

function validateCamePricePayloadForReal(payload: unknown) {
  const text = JSON.stringify(payload);
  const item: unknown = Array.isArray(payload) ? payload[0] : null;
  const record = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
  const blockers = [
    ...(!Array.isArray(payload) || payload.length !== 1 ? ['CAME_PRICE_PAYLOAD_INVALID'] : []),
    ...(text.includes('"null"') ? ['CAME_PRICE_PAYLOAD_CONTAINS_STRING_NULL'] : []),
    ...(text.includes('null') ? ['CAME_PRICE_PAYLOAD_CONTAINS_NULL'] : []),
    ...(text.includes('undefined') ? ['CAME_PRICE_PAYLOAD_CONTAINS_UNDEFINED'] : []),
    ...(readStringField(record, 'produto') !== CAME_PILOT_DERIVATIVE_PRODUCT_CODE
      ? ['CAME_PRICE_DERIVATIVE_CODE_MISMATCH']
      : []),
    ...(readNumberField(record, 'tabelaPreco') !== 1 ? ['CAME_PRICE_TABLE_MISMATCH'] : []),
    ...(readNumberField(record, 'precoVenda') !== 26.05 ? ['CAME_PRICE_VALUE_MISMATCH'] : []),
  ];
  return {
    valid: blockers.length === 0,
    blockers: Array.from(new Set(blockers)),
  };
}

function validateProductDerivativePayloadForReal(
  payload: unknown,
  expected: {
    expectedDerivativeCode?: string;
    expectedDerivacoes?: unknown;
    expectedLojas?: unknown;
  } = {},
) {
  const text = JSON.stringify(payload);
  const record = isRecord(payload) ? payload : {};
  const expectedDerivacoes = [
    { derivacao: 2, derivacaoItemId: 21, valor: '4' },
    { derivacao: 1, derivacaoItemId: 158, valor: 'Cinza' },
  ];
  const expectedDerivativeCode =
    expected.expectedDerivativeCode ?? CAME_PILOT_DERIVATIVE_PRODUCT_CODE;
  const expectedDerivativeRows = expected.expectedDerivacoes ?? expectedDerivacoes;
  const expectedStoreRows = expected.expectedLojas ?? [1];
  const blockers = [
    ...(!isRecord(payload) ? ['CAME_PRODUCT_DERIVATIVE_PAYLOAD_INVALID'] : []),
    ...(text.includes('"null"') ? ['CAME_PRODUCT_DERIVATIVE_PAYLOAD_CONTAINS_STRING_NULL'] : []),
    ...(text.includes('null') ? ['CAME_PRODUCT_DERIVATIVE_PAYLOAD_CONTAINS_NULL'] : []),
    ...(text.includes('undefined') ? ['CAME_PRODUCT_DERIVATIVE_PAYLOAD_CONTAINS_UNDEFINED'] : []),
    ...(readStringField(record, 'codigo') !== expectedDerivativeCode
      ? ['CAME_PRODUCT_DERIVATIVE_CODE_MISMATCH']
      : []),
    ...((readStringField(record, 'codigo') ?? '').length > CAME_MAGAZORD_CODE_MAX_LENGTH
      ? ['CAME_PRODUCT_DERIVATIVE_CODE_TOO_LONG']
      : []),
    ...(readStringField(record, 'nome') ? [] : ['CAME_PRODUCT_DERIVATIVE_NAME_MISSING']),
    ...(JSON.stringify(record.derivacoes) !== JSON.stringify(expectedDerivativeRows)
      ? ['CAME_PRODUCT_DERIVATIVE_DERIVATIONS_MISMATCH']
      : []),
    ...(JSON.stringify(record.lojas) !== JSON.stringify(expectedStoreRows)
      ? ['CAME_PRODUCT_DERIVATIVE_STORE_MISMATCH']
      : []),
  ];
  return {
    valid: blockers.length === 0,
    blockers: Array.from(new Set(blockers)),
  };
}

function buildParentProductExecutionGuardBlockers(input: {
  blingProductId: string;
  parentProductCode: string;
  derivativeProductCode: string;
  storeId: string;
  categoryId: string;
  brandId: string;
  tipo: number | null;
  origemFiscal: number | null;
  confirmationPhrase?: string;
  confirmCodes?: boolean;
  confirmStore?: boolean;
  confirmOriginFiscal?: boolean;
  confirmDerivations?: boolean;
  includeImages?: boolean;
  includeStock?: boolean;
  payload: unknown;
  payloadIntegrity: { valid: boolean; blockers: string[] };
  preflight: { found: boolean; blocker: string | null };
  existingExecutionFound: boolean;
  previousUncertainAttemptFound: boolean;
  previousFailedAttemptFound: boolean;
  config: {
    parentRealEnabled: boolean;
    derivativeRealEnabled: boolean;
    stockRealEnabled: boolean;
    oldProductRealEnabled: boolean;
    allowedParentCodes: string[];
    configuredStoreId: string;
  };
}) {
  return [
    ...(!input.config.parentRealEnabled ? ['CAME_PARENT_PRODUCT_REAL_DISABLED'] : []),
    ...(input.config.derivativeRealEnabled
      ? ['CAME_PRODUCT_DERIVATIVE_REAL_MUST_BE_DISABLED']
      : []),
    ...(input.config.stockRealEnabled ? ['CAME_STOCK_MOVEMENT_REAL_MUST_BE_DISABLED'] : []),
    ...(input.config.oldProductRealEnabled ? ['CAME_PRODUCT_REAL_MUST_BE_DISABLED'] : []),
    ...(!input.confirmationPhrase ? ['CONFIRMATION_PHRASE_REQUIRED'] : []),
    ...(input.confirmationPhrase &&
    input.confirmationPhrase !== CAME_PARENT_PRODUCT_CONFIRMATION_PHRASE
      ? ['CONFIRMATION_PHRASE_INVALID']
      : []),
    ...(input.blingProductId !== CAME_PILOT_BLING_PRODUCT_ID
      ? ['CAME_PARENT_PRODUCT_BLING_PRODUCT_NOT_ALLOWED']
      : []),
    ...(input.parentProductCode !== CAME_PILOT_PARENT_PRODUCT_CODE
      ? ['CAME_PARENT_PRODUCT_CODE_MISMATCH']
      : []),
    ...(!input.config.allowedParentCodes.includes(input.parentProductCode)
      ? ['CAME_PARENT_PRODUCT_CODE_NOT_ALLOWED']
      : []),
    ...(input.derivativeProductCode !== CAME_PILOT_DERIVATIVE_PRODUCT_CODE
      ? ['CAME_PRODUCT_DERIVATIVE_CODE_MISMATCH']
      : []),
    ...(input.storeId !== '1' || input.config.configuredStoreId !== '1'
      ? ['CAME_PARENT_PRODUCT_STORE_MISMATCH']
      : []),
    ...(input.categoryId !== CAME_PILOT_CATEGORY_ID
      ? ['CAME_PARENT_PRODUCT_CATEGORY_MISMATCH']
      : []),
    ...(input.brandId !== CAME_PILOT_BRAND_ID ? ['CAME_PARENT_PRODUCT_BRAND_MISMATCH'] : []),
    ...(input.tipo !== 1 ? ['CAME_PARENT_PRODUCT_TYPE_INVALID'] : []),
    ...(input.origemFiscal !== 0 ? ['MAGAZORD_PRODUCT_ORIGEM_FISCAL_NOT_CONFIRMED'] : []),
    ...(input.confirmCodes !== true ? ['CAME_CATALOG_CODES_REQUIRE_OPERATOR_CONFIRMATION'] : []),
    ...(input.confirmStore !== true ? ['CAME_MAGAZORD_STORE_ID_NOT_CONFIRMED'] : []),
    ...(input.confirmOriginFiscal !== true ? ['MAGAZORD_PRODUCT_ORIGEM_FISCAL_NOT_CONFIRMED'] : []),
    ...(input.confirmDerivations !== true
      ? ['MAGAZORD_DERIVATIONS_REQUIRE_OPERATOR_CONFIRMATION']
      : []),
    ...(input.includeImages === true
      ? ['CAME_PARENT_PRODUCT_IMAGES_NOT_SUPPORTED_IN_FIRST_REAL_EXECUTION']
      : []),
    ...(input.includeStock === true
      ? ['CAME_PARENT_PRODUCT_STOCK_NOT_ALLOWED_IN_PARENT_CREATE']
      : []),
    ...(input.preflight.found ? ['CAME_PARENT_PRODUCT_ALREADY_EXISTS'] : []),
    ...(input.existingExecutionFound ? ['CAME_PARENT_PRODUCT_ALREADY_CREATED_OR_LINKED'] : []),
    ...(input.previousUncertainAttemptFound
      ? ['CAME_PARENT_PRODUCT_PREVIOUS_UNCERTAIN_RESULT_REQUIRES_MANUAL_VERIFICATION']
      : []),
    ...(input.previousFailedAttemptFound
      ? ['CAME_PARENT_PRODUCT_PREVIOUS_FAILED_RESULT_REQUIRES_DIAGNOSTIC']
      : []),
  ];
}

function classifyParentProductCreateProviderError(error: unknown) {
  const code = error instanceof ApplicationError ? error.code : 'UNKNOWN_ERROR';
  const details = error instanceof ApplicationError ? normalizeProviderDetails(error.details) : {};
  const providerStatusCode = readNumberField(details, 'providerStatusCode');
  const base = {
    providerStatusCode,
    providerErrorCode: readStringField(details, 'providerErrorCode'),
    providerErrorMessage: readStringField(details, 'providerErrorMessage'),
    providerPath:
      readStringField(details, 'providerPath') ?? CAME_PARENT_PRODUCT_CREATE_PROVIDER_PATH,
    method: readStringField(details, 'method') ?? 'POST',
    requestId: readStringField(details, 'requestId'),
    durationMs: readNumberField(details, 'durationMs'),
    sanitizedProviderBody: readUnknownField(details, 'sanitizedProviderBody'),
  };
  if (code === 'MAGAZORD_PRODUCT_VALIDATION_ERROR') {
    return {
      code: 'MAGAZORD_PARENT_PRODUCT_CREATE_PROVIDER_VALIDATION_ERROR',
      message: 'Magazord rejected the parent product payload.',
      retryable: false,
      ...base,
      nextRecommendedAction:
        'Nao repetir. Corrigir payload/contrato de Produto Pai antes de nova tentativa.',
    };
  }
  if (code === 'MAGAZORD_PRODUCT_AUTH_OR_PERMISSION_ERROR') {
    return {
      code: 'MAGAZORD_PARENT_PRODUCT_CREATE_AUTH_OR_PERMISSION_ERROR',
      message: 'Magazord denied the parent product request by auth or permission.',
      retryable: false,
      ...base,
      nextRecommendedAction:
        'Nao repetir. Corrigir credencial/permissao Magazord antes de nova tentativa.',
    };
  }
  if (code === 'MAGAZORD_PRODUCT_NOT_FOUND') {
    return {
      code: 'MAGAZORD_PARENT_PRODUCT_CREATE_PATH_NOT_FOUND',
      message: 'Magazord parent product create path was not found.',
      retryable: false,
      ...base,
      nextRecommendedAction:
        'Nao repetir. Diagnosticar path /api/v2/site/produto ou contrato Magazord antes de nova tentativa.',
    };
  }
  if (code === 'MAGAZORD_PRODUCT_CONFLICT') {
    return {
      code: 'MAGAZORD_PARENT_PRODUCT_CREATE_CONFLICT_OR_ALREADY_EXISTS',
      message: 'Magazord reported conflict or existing parent product.',
      retryable: false,
      ...base,
      nextRecommendedAction:
        'Nao repetir. Rodar verificacao GET do Produto Pai e conferir painel Magazord.',
    };
  }
  return {
    code: 'MAGAZORD_PARENT_PRODUCT_CREATE_PROVIDER_UNCERTAIN_RESULT',
    message: 'Provider result is uncertain after CAME parent product POST attempt.',
    retryable: true,
    ...base,
    nextRecommendedAction:
      'Nao repetir automaticamente. Verificar manualmente/por GET o Produto Pai antes de qualquer retry.',
  };
}

function classifyProductDerivativeCreateProviderError(error: unknown, providerPath: string) {
  const code = error instanceof ApplicationError ? error.code : 'UNKNOWN_ERROR';
  const details = error instanceof ApplicationError ? normalizeProviderDetails(error.details) : {};
  const providerStatusCode = readNumberField(details, 'providerStatusCode');
  const base = {
    providerStatusCode,
    providerErrorCode: readStringField(details, 'providerErrorCode'),
    providerErrorMessage: readStringField(details, 'providerErrorMessage'),
    providerPath: readStringField(details, 'providerPath') ?? providerPath,
    method: readStringField(details, 'method') ?? 'POST',
    requestId: readStringField(details, 'requestId'),
    durationMs: readNumberField(details, 'durationMs'),
    sanitizedProviderBody: readUnknownField(details, 'sanitizedProviderBody'),
  };
  if (code === 'MAGAZORD_PRODUCT_VALIDATION_ERROR') {
    return {
      code: 'MAGAZORD_PRODUCT_DERIVATIVE_CREATE_PROVIDER_VALIDATION_ERROR',
      message: 'Magazord rejected the product derivative payload.',
      retryable: false,
      ...base,
      nextRecommendedAction:
        'Nao repetir. Corrigir payload/contrato da Produto Derivacao antes de nova tentativa.',
    };
  }
  if (code === 'MAGAZORD_PRODUCT_AUTH_OR_PERMISSION_ERROR') {
    return {
      code: 'MAGAZORD_PRODUCT_DERIVATIVE_CREATE_AUTH_OR_PERMISSION_ERROR',
      message: 'Magazord denied the product derivative request by auth or permission.',
      retryable: false,
      ...base,
      nextRecommendedAction:
        'Nao repetir. Corrigir credencial/permissao Magazord antes de nova tentativa.',
    };
  }
  if (code === 'MAGAZORD_PRODUCT_NOT_FOUND') {
    return {
      code: 'MAGAZORD_PRODUCT_DERIVATIVE_CREATE_PATH_NOT_FOUND',
      message: 'Magazord product derivative create path was not found.',
      retryable: false,
      ...base,
      nextRecommendedAction:
        'Nao repetir. Diagnosticar path de Produto Derivacao ou contrato Magazord antes de nova tentativa.',
    };
  }
  if (code === 'MAGAZORD_PRODUCT_CONFLICT') {
    return {
      code: 'MAGAZORD_PRODUCT_DERIVATIVE_CREATE_CONFLICT_OR_ALREADY_EXISTS',
      message: 'Magazord reported conflict or existing product derivative.',
      retryable: false,
      ...base,
      nextRecommendedAction:
        'Nao repetir. Rodar verificacao GET da Produto Derivacao e conferir painel Magazord.',
    };
  }
  return {
    code: 'MAGAZORD_PRODUCT_DERIVATIVE_CREATE_PROVIDER_UNCERTAIN_RESULT',
    message: 'Provider result is uncertain after CAME product derivative POST attempt.',
    retryable: true,
    ...base,
    nextRecommendedAction:
      'Nao repetir automaticamente. Verificar manualmente/por GET a Produto Derivacao antes de qualquer retry.',
  };
}

function classifyCamePriceUpdateProviderError(error: unknown, providerPath: string) {
  const code = error instanceof ApplicationError ? error.code : 'UNKNOWN_ERROR';
  const details = error instanceof ApplicationError ? normalizeProviderDetails(error.details) : {};
  const providerStatusCode = readNumberField(details, 'providerStatusCode');
  const base = {
    providerStatusCode,
    providerErrorCode: readStringField(details, 'providerErrorCode'),
    providerErrorMessage: readStringField(details, 'providerErrorMessage'),
    providerPath: readStringField(details, 'providerPath') ?? providerPath,
    method: readStringField(details, 'method') ?? 'POST',
    requestId: readStringField(details, 'requestId'),
    durationMs: readNumberField(details, 'durationMs'),
    sanitizedProviderBody: readUnknownField(details, 'sanitizedProviderBody'),
  };
  if (code === 'MAGAZORD_PRICE_VALIDATION_ERROR') {
    return {
      code: 'MAGAZORD_CAME_PRICE_PROVIDER_VALIDATION_ERROR',
      message: 'Magazord rejected the CAME price payload.',
      retryable: false,
      ...base,
      nextRecommendedAction:
        'Nao repetir. Corrigir tabelaPreco/produto/preco antes de nova tentativa de preco.',
    };
  }
  if (code === 'MAGAZORD_PRICE_AUTH_OR_PERMISSION_ERROR') {
    return {
      code: 'MAGAZORD_CAME_PRICE_AUTH_OR_PERMISSION_ERROR',
      message: 'Magazord denied the CAME price request by auth or permission.',
      retryable: false,
      ...base,
      nextRecommendedAction:
        'Nao repetir. Corrigir credencial/permissao Magazord antes de nova tentativa de preco.',
    };
  }
  if (code === 'MAGAZORD_PRICE_NOT_FOUND') {
    return {
      code: 'MAGAZORD_CAME_PRICE_PATH_NOT_FOUND',
      message: 'Magazord CAME price endpoint was not found.',
      retryable: false,
      ...base,
      nextRecommendedAction:
        'Nao repetir. Diagnosticar path /api/v1/preco ou contrato Magazord antes de nova tentativa.',
    };
  }
  if (code === 'MAGAZORD_PRICE_CONFLICT') {
    return {
      code: 'MAGAZORD_CAME_PRICE_CONFLICT_OR_ALREADY_EXISTS',
      message: 'Magazord reported conflict for the CAME price update.',
      retryable: false,
      ...base,
      nextRecommendedAction: 'Nao repetir. Rodar leitura GET de preco e conferir painel Magazord.',
    };
  }
  return {
    code: 'MAGAZORD_CAME_PRICE_PROVIDER_UNCERTAIN_RESULT',
    message: 'Provider result is uncertain after CAME price POST attempt.',
    retryable: true,
    ...base,
    nextRecommendedAction:
      'Nao repetir automaticamente. Verificar preco por leitura/painel antes de qualquer retry.',
  };
}

function buildResolvedProviderUrlPreview(baseUrl: string | null | undefined, providerPath: string) {
  const normalizedBase = typeof baseUrl === 'string' ? baseUrl.replace(/\/+$/g, '') : '';
  if (!normalizedBase) return providerPath;
  const normalizedPath = providerPath.startsWith('/') ? providerPath : `/${providerPath}`;
  return `${normalizedBase}${normalizedPath}`.replace(/\/api\/api\//g, '/api/');
}

function clampPositiveInt(value: unknown, fallback: number, max: number) {
  const parsed = typeof value === 'number' ? value : Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) return fallback;
  return Math.min(parsed, max);
}

function canonicalizeImageUrlForIdempotency(url: string) {
  const parsed = new URL(url);
  const sensitiveKeys = [
    'token',
    'access_token',
    'api_key',
    'apikey',
    'key',
    'signature',
    'secret',
    'password',
    'auth',
    'awsaccesskeyid',
    'expires',
    'x-amz-algorithm',
    'x-amz-credential',
    'x-amz-date',
    'x-amz-expires',
    'x-amz-security-token',
    'x-amz-signature',
    'x-amz-signedheaders',
  ];
  for (const key of Array.from(parsed.searchParams.keys())) {
    if (sensitiveKeys.includes(key.toLowerCase())) parsed.searchParams.delete(key);
  }
  parsed.searchParams.sort();
  return parsed.toString();
}

function buildCameImageFilename(url: string, derivativeProductCode: string, extension?: string) {
  const parsed = new URL(url);
  const pathnameName = parsed.pathname.split('/').filter(Boolean).pop();
  if (pathnameName && /\.[a-z0-9]+$/i.test(pathnameName)) return pathnameName;
  return `came-${derivativeProductCode}.${extension ?? 'jpg'}`;
}

function isPrivateNetworkImageUrl(url: string) {
  const hostname = new URL(url).hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname === '::1' ||
    hostname.startsWith('fc') ||
    hostname.startsWith('fd') ||
    hostname.startsWith('fe80')
  ) {
    return true;
  }
  const parts = hostname.split('.').map((part) => Number(part));
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part))) return false;
  const [a, b] = parts;
  return a === 10 || a === 127 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

function collectImageRelatedKeys(value: unknown, prefix = '', depth = 0): string[] {
  if (depth > 5 || !isRecord(value)) return [];
  const matches: string[] = [];
  for (const [key, entry] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (/(imagem|imagens|foto|fotos|midia|midias|media|url|src|link)/i.test(key)) {
      matches.push(path);
    }
    if (isRecord(entry) || Array.isArray(entry)) {
      const nestedItems = Array.isArray(entry) ? entry : [entry];
      for (const nested of nestedItems.slice(0, 5)) {
        matches.push(...collectImageRelatedKeys(nested, path, depth + 1));
      }
    }
  }
  return Array.from(new Set(matches)).slice(0, 50);
}

function summarizeRawBlingImageCandidate(rawImage: unknown, index: number) {
  const record =
    typeof rawImage === 'string' ? { url: rawImage } : isRecord(rawImage) ? rawImage : {};
  const url =
    readStringField(record, 'url') ??
    readStringField(record, 'link') ??
    readStringField(record, 'src') ??
    readStringField(record, 'imagemURL') ??
    (typeof record.imagem === 'string' ? record.imagem : undefined);
  return {
    index,
    rawKeys: rawKeys(rawImage),
    urlPreview: url ? sanitizeImageUrlForLogs(url) : null,
    filename: readStringField(record, 'nome') ?? readStringField(record, 'filename') ?? null,
    order: readNumberField(record, 'ordem') ?? readNumberField(record, 'position') ?? null,
    isMain: readUnknownField(record, 'principal') ?? null,
  };
}

async function downloadImageSourceForCame(url: string) {
  if (isPrivateNetworkImageUrl(url)) {
    throw new ValidationDomainError('CAME image source URL points to a private network', {
      code: 'CAME_IMAGE_URL_PRIVATE_NETWORK_BLOCKED',
      urlPreview: sanitizeImageUrlForLogs(url),
    });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => {
    controller.abort();
  }, 15_000);
  try {
    const response = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      redirect: 'follow',
    });
    if (!response.ok) {
      throw new ValidationDomainError('CAME image source is not accessible', {
        code: 'CAME_IMAGE_SOURCE_NOT_ACCESSIBLE',
        statusCode: response.status,
        urlPreview: sanitizeImageUrlForLogs(url),
      });
    }
    const contentLength = response.headers.get('content-length');
    if (contentLength && Number(contentLength) > CAME_IMAGE_MAX_DOWNLOAD_BYTES) {
      throw new ValidationDomainError('CAME image source is too large', {
        code: 'CAME_IMAGE_TOO_LARGE',
        maxBytes: CAME_IMAGE_MAX_DOWNLOAD_BYTES,
        contentLength: Number(contentLength),
      });
    }
    const contentType = response.headers.get('content-type') ?? null;
    if (contentType && !/^image\/(jpeg|png|webp)/i.test(contentType)) {
      throw new ValidationDomainError('CAME image source content type is unsupported', {
        code: 'CAME_IMAGE_UNSUPPORTED_CONTENT_TYPE',
        contentType,
      });
    }
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length > CAME_IMAGE_MAX_DOWNLOAD_BYTES) {
      throw new ValidationDomainError('CAME image source is too large', {
        code: 'CAME_IMAGE_TOO_LARGE',
        maxBytes: CAME_IMAGE_MAX_DOWNLOAD_BYTES,
        byteLength: bytes.length,
      });
    }
    return {
      base64: bytes.toString('base64'),
      byteLength: bytes.length,
      contentType,
    };
  } finally {
    clearTimeout(timeout);
  }
}

function extractProviderMediaId(response: unknown): number | string | null {
  if (!isRecord(response)) return null;
  const data = response.data;
  if (isRecord(data)) {
    const id = data.id ?? data.midiaId ?? data.codigo;
    if (typeof id === 'string' || typeof id === 'number') return id;
  }
  const id = response.id ?? response.midiaId;
  if (typeof id === 'string' || typeof id === 'number') return id;
  return null;
}

function normalizeProviderMediaIdForRelation(midiaId: number | string): number | string {
  if (typeof midiaId === 'number') return midiaId;
  const parsed = Number(midiaId);
  return Number.isInteger(parsed) ? parsed : midiaId;
}

function summarizeProviderMediaResponse(response: unknown) {
  if (!isRecord(response)) return sanitizeJsonForDiagnostics(response);
  const data = isRecord(response.data) ? response.data : {};
  return {
    status: readStringField(response, 'status') ?? null,
    id: readUnknownField(data, 'id') ?? readUnknownField(response, 'id') ?? null,
    nomeArquivo: readStringField(data, 'nomeArquivo') ?? null,
    path: readStringField(data, 'path') ?? null,
    rawKeys: rawKeys(response),
    dataKeys: rawKeys(data),
  };
}

function summarizeProviderMediaListResponse(response: unknown) {
  if (!isRecord(response)) return sanitizeJsonForDiagnostics(response);
  const data = response.data;
  const total = readUnknownField(response, 'total') ?? readUnknownField(response, 'totalRegistros');
  return {
    status: readStringField(response, 'status') ?? null,
    total: total ?? (Array.isArray(data) ? data.length : null),
    rawKeys: rawKeys(response),
    dataPreview: Array.isArray(data)
      ? data.slice(0, 3).map((entry) => sanitizeJsonForDiagnostics(entry))
      : sanitizeJsonForDiagnostics(data),
  };
}

function isAmbiguousProviderError(error: unknown): boolean {
  if (error instanceof ApplicationError && isRecord(error.details)) {
    const status = Number(error.details.providerStatusCode);
    const rawProviderErrorCode = error.details.providerErrorCode;
    const providerErrorCode = typeof rawProviderErrorCode === 'string' ? rawProviderErrorCode : '';
    return (
      status >= 500 ||
      [
        'TIMEOUT',
        'NETWORK_ERROR',
        'BAD_GATEWAY',
        'SERVICE_UNAVAILABLE',
        'GATEWAY_TIMEOUT',
      ].includes(providerErrorCode)
    );
  }
  return false;
}

function hasPartialImageUploadMetadata(record: { metadata?: unknown } | null | undefined) {
  if (!record || !isRecord(record.metadata)) return false;
  return record.metadata.overallStatus === 'CAME_IMAGE_UPLOAD_COMPLETED_RELATION_FAILED';
}

function buildPreviousStockMovementAttemptSummary(
  idempotencyRecord: { status?: unknown; metadata?: unknown } | null,
  syncLog: {
    id?: string;
    status?: unknown;
    errorCode?: string | null;
    retryable?: boolean | null;
    createdAt?: Date | string;
  } | null,
) {
  const metadata =
    idempotencyRecord?.metadata && typeof idempotencyRecord.metadata === 'object'
      ? (idempotencyRecord.metadata as Record<string, unknown>)
      : {};
  return {
    idempotencyStatus:
      typeof idempotencyRecord?.status === 'string' ? idempotencyRecord.status : null,
    syncLogId: syncLog?.id ?? null,
    status: typeof syncLog?.status === 'string' ? syncLog.status : idempotencyRecord?.status,
    errorCode:
      syncLog?.errorCode ??
      (typeof metadata.providerErrorCode === 'string' ? metadata.providerErrorCode : null),
    providerWritesPerformed: metadata.providerWritesPerformed === true || syncLog !== null,
    manualVerificationRequired: metadata.manualVerificationRequired === true || syncLog !== null,
    retryable: syncLog?.retryable ?? null,
    createdAt: syncLog?.createdAt ?? null,
  };
}

function buildPreviousProductAttemptSummary(
  idempotencyRecord: { status?: unknown; metadata?: unknown } | null,
  syncLog: {
    id?: string;
    status?: unknown;
    errorCode?: string | null;
    retryable?: boolean | null;
    createdAt?: Date | string;
  } | null,
) {
  const metadata =
    idempotencyRecord?.metadata && typeof idempotencyRecord.metadata === 'object'
      ? (idempotencyRecord.metadata as Record<string, unknown>)
      : {};
  return {
    idempotencyStatus:
      typeof idempotencyRecord?.status === 'string' ? idempotencyRecord.status : null,
    syncLogId: syncLog?.id ?? null,
    status: typeof syncLog?.status === 'string' ? syncLog.status : idempotencyRecord?.status,
    errorCode:
      syncLog?.errorCode ??
      (typeof metadata.providerErrorCode === 'string' ? metadata.providerErrorCode : null),
    providerWritesPerformed: metadata.providerWritesPerformed === true || syncLog !== null,
    manualVerificationRequired: metadata.manualVerificationRequired === true || syncLog !== null,
    retryable: syncLog?.retryable ?? null,
    createdAt: syncLog?.createdAt ?? null,
  };
}

function buildDepositHypothesisConfirmation(
  confirmedInput: boolean | undefined,
  targetDepositId: number,
) {
  const confirmed = confirmedInput === true;
  const warnings = confirmed
    ? ['MAGAZORD_DEPOSIT_MAPPING_CONFIRMED_BY_OPERATOR_PENDING_REAL_VALIDATION']
    : [];
  const blockers = confirmed ? [] : ['MAGAZORD_STOCK_MOVEMENT_DEPOSIT_FIELD_REQUIRES_CONFIRMATION'];
  return {
    confirmed,
    targetDepositId,
    blockers,
    warnings,
    confirmation: {
      id: 'CONFIRM_MAGAZORD_DEPOSIT_STOCK_MOVEMENT',
      confirmed,
      status: confirmed ? 'DONE' : 'PENDING',
      suggestedValue: targetDepositId,
      blockers,
      warnings,
    },
  };
}

function applyFinalPreflightConfirmations(
  blockers: string[],
  input: {
    derivativeConfirmation: ReturnType<typeof buildDerivativeConfirmation>;
    quantityConfirmation: ReturnType<typeof buildInitialStockQuantityConfirmation>;
    originMovementDiagnostics: ReturnType<typeof buildOriginMovementDiagnostics>;
    depositConfirmation: ReturnType<typeof buildDepositHypothesisConfirmation>;
  },
) {
  const removable = [
    ...(input.derivativeConfirmation.confirmed
      ? [
          'MAGAZORD_DERIVATIVE_CODE_NOT_CONFIRMED',
          'MAGAZORD_DERIVATIVE_CODE_REQUIRES_OPERATOR_CONFIRMATION',
        ]
      : []),
    ...(input.quantityConfirmation.confirmed
      ? ['CAME_STOCK_QUANTITY_REQUIRES_OPERATOR_CONFIRMATION']
      : []),
    ...(input.originMovementDiagnostics.confirmation.confirmed
      ? ['MAGAZORD_STOCK_MOVEMENT_ORIGIN_NOT_CONFIRMED']
      : []),
    ...(input.depositConfirmation.confirmed
      ? ['MAGAZORD_STOCK_MOVEMENT_DEPOSIT_FIELD_REQUIRES_CONFIRMATION']
      : []),
  ];
  return Array.from(
    new Set([
      ...blockers.filter((blocker) => !removable.includes(blocker)),
      ...input.derivativeConfirmation.blockers,
      ...input.quantityConfirmation.blockers,
      ...input.originMovementDiagnostics.blockers,
      ...input.depositConfirmation.blockers,
    ]),
  );
}

function determineFinalPreflightStage(input: {
  productPayloadValid: boolean;
  categoryReady: boolean;
  brandReady: boolean;
  derivativeConfirmed: boolean;
  quantityConfirmed: boolean;
  originAllowed: boolean;
  depositHypothesisConfirmed: boolean;
  blockers: string[];
}) {
  const minimumReady = input.productPayloadValid && input.categoryReady && input.brandReady;
  if (!minimumReady) return 'NOT_READY';
  const localConfirmed =
    input.derivativeConfirmed &&
    input.quantityConfirmed &&
    input.originAllowed &&
    input.depositHypothesisConfirmed;
  if (!localConfirmed) return 'DRY_RUN_READY';
  const remainingLocalBlockers = input.blockers.filter(
    (blocker) =>
      ![
        'CAME_PRODUCT_REAL_WRITE_DISABLED',
        'CAME_STOCK_MOVEMENT_REAL_DISABLED',
        'MAGAZORD_DEPOSIT_MAPPING_NOT_CONFIRMED',
        'MAGAZORD_PRODUCT_DEPOSIT_FIELD_UNKNOWN',
      ].includes(blocker),
  );
  if (remainingLocalBlockers.length === 0) return 'READY_FOR_FUTURE_REAL_CONTROLLED_PROMPT';
  return 'OPERATOR_CONFIRMED_BUT_REAL_DISABLED';
}

function buildFinalPreflightChecklist(input: {
  baseChecklist: {
    id: string;
    status: string;
    suggestedValue?: string | number | null;
  }[];
  derivativeConfirmation: ReturnType<typeof buildDerivativeConfirmation>;
  quantityConfirmation: ReturnType<typeof buildInitialStockQuantityConfirmation>;
  originMovementDiagnostics: ReturnType<typeof buildOriginMovementDiagnostics>;
  depositConfirmation: ReturnType<typeof buildDepositHypothesisConfirmation>;
}) {
  const overrides = new Map(
    [
      input.derivativeConfirmation.confirmation,
      input.quantityConfirmation.confirmation,
      input.originMovementDiagnostics.confirmation,
      input.depositConfirmation.confirmation,
    ].map((entry) => [entry.id, entry]),
  );
  return input.baseChecklist.map((entry) => ({
    ...entry,
    status: overrides.get(entry.id)?.status ?? entry.status,
    confirmation: overrides.get(entry.id) ?? null,
  }));
}

function sanitizeCategoryMapping(mapping: {
  id: string;
  blingCategoryId: string | null;
  magazordCategoryId: string | null;
  name: string;
  path: string | null;
  syncStatus: string;
}) {
  return {
    id: mapping.id,
    blingCategoryId: mapping.blingCategoryId,
    magazordCategoryId: mapping.magazordCategoryId,
    name: mapping.name,
    path: mapping.path,
    syncStatus: mapping.syncStatus,
  };
}

function sanitizeBrandMapping(mapping: {
  id: string;
  blingBrandId: string | null;
  magazordBrandId: string | null;
  name: string;
  syncStatus: string;
}) {
  return {
    id: mapping.id,
    blingBrandId: mapping.blingBrandId,
    magazordBrandId: mapping.magazordBrandId,
    name: mapping.name,
    syncStatus: mapping.syncStatus,
  };
}

function sanitizeWarningCodes(warnings: (string | undefined)[]): string[] {
  return Array.from(
    new Set(
      warnings
        .filter((warning): warning is string => typeof warning === 'string' && warning !== '')
        .map((warning) =>
          warning === 'Error' ? 'BLING_PRODUCT_CANONICAL_MAPPING_FAILED' : warning,
        ),
    ),
  );
}

function mapDiagnosticCodeToWarning(code: string | undefined): string | undefined {
  if (!code || code === 'Error') return undefined;
  return code;
}

function readNonEmptyPayloadString(value: unknown): string | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return typeof value === 'string' && value.trim() !== '' ? value : undefined;
}

function nonEmpty(value: string | undefined): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value : undefined;
}

function optionalString(value: string | number | null | undefined): string | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value === 'string' && value.trim() !== '') return value;
  return undefined;
}

function countArrayLike(value: unknown): number {
  if (Array.isArray(value)) return value.length;
  if (isRecord(value) && Array.isArray(value.data)) return value.data.length;
  return 0;
}

function extractStockQuantity(value: unknown): number | undefined {
  if (!isRecord(value)) return undefined;
  const quantity = value.saldoFisicoTotal ?? value.saldoVirtualTotal ?? value.quantidade;
  if (typeof quantity === 'number') return quantity;
  if (typeof quantity === 'string' && quantity.trim() !== '') return Number(quantity);
  return undefined;
}

function containsCameSignal(product: BlingProductRaw): boolean {
  const text = [product.nome, product.codigo].filter(Boolean).join(' ').toLowerCase();
  return text.includes('came') || text.includes('kids');
}

function firstVariationSku(variations: { sku?: string }[]): string | undefined {
  return variations.find((variation) => typeof variation.sku === 'string' && variation.sku !== '')
    ?.sku;
}

function buildDerivativeCodeDecision(input: {
  productSku: string;
  variationSku: string;
  variationMapping: { magazordVariationId: string | null } | null;
}) {
  if (input.variationMapping?.magazordVariationId) {
    return {
      derivativeCodeCandidate: input.variationMapping.magazordVariationId,
      derivativeCodeSource: 'EXISTING_MAGAZORD_MAPPING',
      confirmed: true,
      warnings: [],
    };
  }
  const candidate = input.variationSku || input.productSku;
  if (candidate) {
    return {
      derivativeCodeCandidate: candidate,
      derivativeCodeSource: input.variationSku ? 'BLING_VARIATION_SKU' : 'BLING_SKU',
      confirmed: false,
      warnings: ['MAGAZORD_DERIVATIVE_CODE_NOT_CONFIRMED'],
    };
  }
  return {
    derivativeCodeCandidate: '',
    derivativeCodeSource: 'PENDING_AFTER_PRODUCT_CREATION',
    confirmed: false,
    warnings: ['MAGAZORD_DERIVATIVE_CODE_REQUIRED_FOR_STOCK_MOVEMENT'],
  };
}

function buildUnavailablePavaniReference(accountId: string, error: unknown) {
  return {
    reference: 'PAVANI_186_READ_ONLY_REFERENCE',
    accountId,
    expectedDepositId: '186',
    expectedDepositName: 'Lojista Pavani Calcados',
    orderEvidenceFound: false,
    orderItemEvidence: [],
    discoveredDepositFieldCandidates: [],
    confidence: 'UNAVAILABLE_LOCAL_ORDER_MAPPING',
    diagnosticError: sanitizeDiagnosticError(error),
    writesPerformed: false,
    providerWritesPerformed: false,
  };
}

function buildNoReadPathPavaniEvidence(accountId: string, error: unknown) {
  const conclusion = {
    status: 'NO_READ_PATH_FOUND',
    likelyWritePath: 'UNKNOWN',
    confidence: 'NO_PROVIDER_READ_MATCH',
    blockers: ['MAGAZORD_DEPOSIT_MAPPING_NOT_CONFIRMED', 'MAGAZORD_PRODUCT_DEPOSIT_FIELD_UNKNOWN'],
    recommendedNextAction:
      'Confirmar no painel/API Magazord ou suporte Magazord qual endpoint expõe produto/estoque por lojista/deposito.',
  };
  return {
    accountId,
    productId: 'UNKNOWN',
    productFound: false,
    source: 'READ_ONLY',
    confidence: 'FOUND_IN_ORDER_ONLY',
    conclusion,
    depositMappingHypothesis: {
      orderItemDepositFieldConfirmed: true,
      productDepositFieldConfirmed: false,
      variationDepositFieldConfirmed: false,
      stockDepositFieldConfirmed: false,
      likelyWritePath: 'UNKNOWN',
      confirmedOrderItemField: 'arrayPedidoRastreio[*].pedidoItem[*].deposito',
      productOrStockDepositFieldFound: false,
      confidence: 'FOUND_IN_ORDER_ONLY',
      depositWritePathCandidate: 'UNKNOWN',
      recommendedNextAction: conclusion.recommendedNextAction,
      recommendedBlockers: conclusion.blockers,
    },
    productRead: diagnosticFailedRead('PRODUCT_BY_ID', error),
    variationRead: diagnosticFailedRead('VARIATION_BY_ID', error),
    stockByProductRead: diagnosticFailedRead('STOCK_BY_PRODUCT', error),
    stockByVariationRead: diagnosticFailedRead('STOCK_BY_VARIATION', error),
    skuRead: diagnosticFailedRead('SKU_LOOKUP', error),
    productCandidateFields: [],
    variationCandidateFields: [],
    stockCandidateFields: [],
    skuCandidateFields: [],
    depositCandidateFields: [],
    lojistaCandidateFields: [],
    pathProbeRecommended: true,
    nextDiagnosticEndpoint: `/admin/magazord/catalog/${encodeURIComponent(accountId)}/deposit-path-probe`,
    recommendedProbeCommand: `GET /admin/magazord/catalog/${accountId}/deposit-path-probe?productId=58381&variationId=297336&sku=57078117-25-MARI`,
    writesPerformed: false,
    providerWritesPerformed: false,
  };
}

function buildFallbackCanonicalProduct(accountId: string, rawProduct: unknown): CanonicalProduct {
  const raw = isRecord(rawProduct) ? rawProduct : {};
  const sku =
    nonEmpty(readStringField(raw, 'codigo')) ??
    nonEmpty(readStringField(raw, 'sku')) ??
    'SKU_NOT_AVAILABLE';
  const name =
    nonEmpty(readStringField(raw, 'nome')) ??
    nonEmpty(readStringField(raw, 'name')) ??
    'NAME_NOT_AVAILABLE';
  const price = readNonNegativeNumber(raw.preco ?? raw.price);
  return {
    accountId,
    externalSource: 'BLING',
    externalId: readStringField(raw, 'id') ?? sku,
    sku,
    name,
    description: readStringField(raw, 'descricao'),
    shortDescription: readStringField(raw, 'descricaoCurta'),
    type: 'SIMPLE',
    active: readStringField(raw, 'situacao')?.toUpperCase() !== 'INATIVO',
    brand: readNameField(raw.marca),
    category: readNameField(raw.categoria),
    price,
    stock: readNonNegativeNumber(raw.estoque),
    images: [],
    variations: [],
    rawPayload: raw,
  };
}

function readNameField(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  if (!isRecord(value)) return undefined;
  return readStringField(value, 'nome') ?? readStringField(value, 'descricao');
}

function readNonNegativeNumber(value: unknown): number | undefined {
  const numeric = extractNumericValue(value);
  return numeric !== undefined && numeric >= 0 ? numeric : undefined;
}

function extractRawStockQuantity(value: unknown): number | undefined {
  if (!isRecord(value)) return undefined;
  return extractNumericValue(value.estoque);
}

function extractNumericValue(value: unknown): number | undefined {
  if (isRecord(value)) {
    return extractNumericValue(
      value.saldoFisicoTotal ?? value.saldoVirtualTotal ?? value.quantidade,
    );
  }
  if (typeof value === 'number') return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

function diagnosticFailedRead(operation: string, error: unknown) {
  const diagnostic = sanitizeDiagnosticError(error);
  return {
    attempted: true,
    found: false,
    operation,
    requestMethod: 'GET',
    statusCode: diagnostic.statusCode,
    errorCode: diagnostic.errorCode,
    errorMessage: diagnostic.errorMessage,
  };
}

function sanitizeDiagnosticError(error: unknown) {
  if (error instanceof Error) {
    return {
      statusCode: readNumberField(error, 'statusCode') ?? readNumberField(error, 'status'),
      errorCode: readStringField(error, 'code') ?? error.name,
      errorMessage: error.message
        .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
        .replace(/\b\d{11,14}\b/g, '[document]')
        .replace(/(authorization|token|secret|api[-_]?key)=?[^,\s]*/gi, '$1=[redacted]')
        .slice(0, 300),
    };
  }
  return {
    errorCode: 'UNKNOWN_DIAGNOSTIC_ERROR',
    errorMessage: 'Unknown diagnostic read error',
  };
}

function buildProductProviderLookupErrorDiagnostic(error: unknown) {
  if (error instanceof ApplicationError) {
    const details = normalizeProviderDetails(error.details);
    return {
      statusCode: readNumberField(details, 'providerStatusCode') ?? error.statusCode,
      errorCode: error.code,
      errorMessage: sanitizeErrorMessage(
        readStringField(details, 'providerErrorMessage') ?? error.message,
      ),
      rawKeys: rawKeys(readUnknownField(details, 'sanitizedProviderBody')),
      parserError: null,
      suggestedNextAction:
        error.code === 'MAGAZORD_PRODUCT_NOT_FOUND'
          ? 'Produto nao encontrado por codigo normalizado no GET read-only.'
          : 'Revisar permissao/path de leitura Magazord antes de confiar em verificacao automatica.',
    };
  }
  const parserIssue = readUnknownField(error, 'issues');
  if (Array.isArray(parserIssue)) {
    return {
      statusCode: undefined,
      errorCode: 'MAGAZORD_PRODUCT_LOOKUP_PARSER_ERROR',
      errorMessage: 'Provider product lookup response could not be parsed safely.',
      rawKeys: [],
      parserError: sanitizeJsonForDiagnostics(parserIssue),
      suggestedNextAction:
        'Revisar formato de resposta do GET de produto Magazord antes de automatizar verificacao.',
    };
  }
  if (error instanceof Error) {
    return {
      statusCode: undefined,
      errorCode: error.name || 'MAGAZORD_PRODUCT_LOOKUP_ERROR',
      errorMessage: sanitizeErrorMessage(error.message),
      rawKeys: [],
      parserError: null,
      suggestedNextAction: 'Revisar diagnostico do GET read-only de produto Magazord.',
    };
  }
  return {
    statusCode: undefined,
    errorCode: 'MAGAZORD_PRODUCT_LOOKUP_UNKNOWN_ERROR',
    errorMessage: 'Unknown product lookup error',
    rawKeys: [],
    parserError: null,
    suggestedNextAction: 'Revisar diagnostico do GET read-only de produto Magazord.',
  };
}

function normalizeProviderDetails(details: unknown): Record<string, unknown> {
  if (!isRecord(details)) return {};
  const nested = readRecordField(details, 'providerDetails');
  const source = nested ?? details;
  return {
    providerStatusCode: readNumberField(source, 'providerStatusCode'),
    providerErrorCode: readStringField(source, 'providerErrorCode'),
    providerErrorMessage: sanitizeErrorMessage(
      readStringField(source, 'providerErrorMessage') ?? '',
    ),
    providerPath: readStringField(source, 'providerPath'),
    method: readStringField(source, 'method'),
    requestId: readStringField(source, 'requestId'),
    durationMs: readNumberField(source, 'durationMs'),
    retryable: readBooleanField(source, 'retryable'),
    sanitizedProviderBody: sanitizeJsonForDiagnostics(
      readUnknownField(source, 'sanitizedProviderBody'),
    ),
  };
}

function sanitizeJsonForDiagnostics(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') return sanitizeErrorMessage(value).slice(0, 500);
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (Array.isArray(value))
    return value.slice(0, 20).map((entry) => sanitizeJsonForDiagnostics(entry));
  if (!isRecord(value)) return '[unserializable]';
  return Object.fromEntries(
    Object.entries(value)
      .filter(
        ([key]) => !/(token|secret|authorization|api[-_]?key|password|cpf|cnpj|email)/i.test(key),
      )
      .slice(0, 30)
      .map(([key, entry]) => [key, sanitizeJsonForDiagnostics(entry)]),
  );
}

function sanitizeErrorMessage(message: string): string {
  return message
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
    .replace(/\b\d{11,14}\b/g, '[document]')
    .replace(/(authorization|token|secret|api[-_]?key)=?[^,\s]*/gi, '$1=[redacted]')
    .slice(0, 300);
}

function rawKeys(value: unknown): string[] {
  return isRecord(value) ? Object.keys(value).slice(0, 30) : [];
}

function extractPriceTableCandidates(value: unknown) {
  const records = collectProviderRecords(value).slice(0, 30);
  return records
    .map((record) => {
      const id =
        readNumberField(record, 'id') ??
        readNumberField(record, 'codigo') ??
        readNumberField(record, 'tabelaPreco') ??
        readNumberField(record, 'tabela_preco_id');
      const name =
        readStringField(record, 'nome') ??
        readStringField(record, 'descricao') ??
        readStringField(record, 'tabelaPrecoDescricao') ??
        readStringField(record, 'name');
      if (id === undefined && !name) return null;
      return {
        id: id ?? null,
        name: name ?? null,
        active:
          readBooleanField(record, 'ativo') ??
          readBooleanField(record, 'ativa') ??
          (readNumberField(record, 'ativo') === undefined
            ? undefined
            : readNumberField(record, 'ativo') === 1),
        rawKeys: rawKeys(record),
      };
    })
    .filter((candidate): candidate is NonNullable<typeof candidate> => candidate !== null);
}

function pickRecommendedPriceTableCandidate(
  candidates: ReturnType<typeof extractPriceTableCandidates>,
) {
  const namedCandidate = candidates.find((candidate) =>
    /principal|default|padrao|padrão/i.test(candidate.name ?? ''),
  );
  if (namedCandidate) return namedCandidate;
  return candidates.length > 0 ? candidates[0] : null;
}

function collectProviderRecords(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) {
    return value.flatMap((entry) => collectProviderRecords(entry));
  }
  if (!isRecord(value)) return [];
  const nested =
    readArrayField(value, 'items') ??
    readArrayField(value, 'data') ??
    readArrayField(value, 'dados') ??
    readArrayField(value, 'result') ??
    readArrayField(value, 'results') ??
    readArrayField(value, 'content');
  if (nested) return nested.flatMap((entry) => collectProviderRecords(entry));
  const dataRecord = readRecordField(value, 'data');
  if (dataRecord) return collectProviderRecords(dataRecord);
  return [value];
}

function readArrayField(value: unknown, field: string): unknown[] | undefined {
  if (!isRecord(value)) return undefined;
  const entry = value[field];
  return Array.isArray(entry) ? entry : undefined;
}

function readRecordField(value: unknown, field: string): Record<string, unknown> | undefined {
  if (!isRecord(value)) return undefined;
  const entry = value[field];
  return isRecord(entry) ? entry : undefined;
}

function readStringField(value: unknown, field: string): string | undefined {
  if (!isRecord(value)) return undefined;
  const entry = value[field];
  return typeof entry === 'string' ? entry : undefined;
}

function readNumberField(value: unknown, field: string): number | undefined {
  if (!isRecord(value)) return undefined;
  const entry = value[field];
  return typeof entry === 'number' ? entry : undefined;
}

function readBooleanField(value: unknown, field: string): boolean | undefined {
  if (!isRecord(value)) return undefined;
  const entry = value[field];
  return typeof entry === 'boolean' ? entry : undefined;
}

function readUnknownField(value: unknown, field: string): unknown {
  if (!isRecord(value)) return undefined;
  return value[field];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
