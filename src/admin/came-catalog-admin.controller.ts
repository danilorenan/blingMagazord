import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { z, ZodError } from 'zod';
import { ValidationDomainError } from '../common/errors/domain-errors';
import { CameCatalogPrepService } from '../domain/products/came-catalog-prep.service';
import { CameMagazordCatalogSearchService } from '../domain/products/came-magazord-catalog-search.service';
import { CameStockMovementPrepService } from '../domain/products/came-stock-movement-prep.service';

const CandidatesQuerySchema = z.object({
  limit: z.coerce.number().int().positive().max(10).optional(),
});

const SearchQuerySchema = z.object({
  query: z.string().trim().optional(),
  limit: z.coerce.number().int().positive().max(50).optional(),
});

const CategoryBrandProbeQuerySchema = z.object({
  categoryQuery: z.string().trim().optional(),
  brandQuery: z.string().trim().optional(),
  limit: z.coerce.number().int().positive().max(50).optional(),
});

const StockMovementPrepareSchema = z.object({
  magazordDerivativeCode: z.string().trim().min(1).optional(),
  quantity: z.coerce.number().int().positive().optional(),
  targetDepositId: z.coerce.number().int().positive().optional(),
  tipo: z.coerce
    .number()
    .int()
    .refine((value) => [1, 2, 3, 4].includes(value))
    .optional(),
  tipoOperacao: z.coerce
    .number()
    .int()
    .refine((value) => [0, 1, 2].includes(value))
    .optional()
    .nullable(),
  origemMovimento: z.coerce.number().int().nonnegative().optional().nullable(),
  observacao: z.string().trim().optional(),
  dataHoraMovimento: z.string().trim().optional().nullable(),
});

const FullPilotPackagePrepareSchema = z.object({
  targetDepositId: z.coerce.number().int().positive().optional(),
  quantityForStockDryRun: z.coerce.number().int().positive().optional(),
  tipo: z.coerce
    .number()
    .int()
    .refine((value) => [1, 2, 3, 4].includes(value))
    .optional(),
  tipoOperacao: z.coerce
    .number()
    .int()
    .refine((value) => [0, 1, 2].includes(value))
    .optional()
    .nullable(),
  origemMovimento: z.coerce.number().int().nonnegative().optional().nullable(),
  dataHoraMovimento: z.string().trim().optional().nullable(),
  magazordDerivativeCodeOverride: z.string().trim().min(1).optional(),
  includeImages: z.coerce.boolean().optional(),
  includePrice: z.coerce.boolean().optional(),
  includeStockMovement: z.coerce.boolean().optional(),
});

const FinalPreflightSchema = FullPilotPackagePrepareSchema.extend({
  confirmedDerivativeCode: z.string().trim().min(1).optional(),
  confirmedInitialStockQuantity: z.coerce.number().int().positive().optional(),
  confirmDerivativeCode: z.coerce.boolean().optional(),
  confirmInitialStockQuantity: z.coerce.boolean().optional(),
  confirmStockMovementOrigin: z.coerce.boolean().optional(),
  confirmDepositStockMovementHypothesis: z.coerce.boolean().optional(),
});

const StockMovementExecuteRealControlledSchema = FinalPreflightSchema.extend({
  confirmationPhrase: z.string().trim().optional(),
});

const StockMovementRepairUncertainIdempotencySchema = z.object({
  idempotencyKey: z.string().trim().min(1).optional(),
  confirmationPhrase: z.string().trim().optional(),
});

const CameStockPreflightSchema = z.object({
  confirmedDerivativeProductCode: z.string().trim().min(1).optional(),
  confirmDerivativeProductCode: z.coerce.boolean().optional(),
  confirmedDepositId: z.coerce.number().int().positive().optional().nullable(),
  confirmDeposit: z.coerce.boolean().optional(),
  confirmedQuantity: z.coerce.number().int().positive().optional().nullable(),
  confirmQuantity: z.coerce.boolean().optional(),
  confirmedStockType: z.coerce.number().int().optional().nullable(),
  confirmedOperationType: z.coerce.number().int().optional().nullable(),
  confirmedOriginMovement: z.coerce.number().int().nonnegative().optional().nullable(),
  confirmOriginMovement: z.coerce.boolean().optional(),
});

const CameStockLegacyResolveSchema = z.object({
  confirmedLegacyDerivativeCode: z.string().trim().min(1).optional(),
  confirmedCurrentDerivativeCode: z.string().trim().min(1).optional(),
  confirmedDepositId: z.coerce.number().int().positive().optional(),
  confirmNoStockForLegacyCode: z.coerce.boolean().optional(),
  confirmNoMovementsForLegacyCode: z.coerce.boolean().optional(),
  confirmNoStockForCurrentCode: z.coerce.boolean().optional(),
  confirmNoMovementsForCurrentCode: z.coerce.boolean().optional(),
  confirmationPhrase: z.string().trim().optional(),
});

const CameImagePreflightSchema = z.object({
  confirmedParentProductCode: z.string().trim().min(1).optional(),
  confirmedDerivativeProductCode: z.string().trim().min(1).optional(),
  confirmDerivativeProductCode: z.coerce.boolean().optional(),
  confirmedTargetScope: z.enum(['PARENT', 'DERIVATIVE']).optional(),
  confirmTargetScope: z.coerce.boolean().optional(),
  maxImages: z.coerce.number().int().positive().max(5).optional(),
  confirmationPhrase: z.string().trim().optional(),
});

const CameCandidateMappingSchema = z.object({
  confirmedParentProductCode: z.string().trim().min(1).optional(),
  confirmedDerivativeProductCode: z.string().trim().min(1).optional(),
  confirmCodes: z.coerce.boolean().optional(),
  confirmedName: z.string().trim().min(1).optional(),
  confirmedBrandId: z.coerce.number().int().positive().optional(),
  confirmedCategoryId: z.coerce.number().int().positive().optional(),
  confirmedStoreId: z.coerce.number().int().positive().optional(),
  confirmedType: z.coerce.number().int().positive().optional(),
  confirmedOriginFiscal: z.coerce.number().int().nonnegative().optional(),
  confirmedSizeDerivationId: z.coerce.number().int().positive().optional(),
  confirmedColorDerivationId: z.coerce.number().int().positive().optional(),
  confirmedSizeDerivationItemId: z.coerce.number().int().positive().optional(),
  confirmedColorDerivationItemId: z.coerce.number().int().positive().optional(),
  confirmedSizeValue: z.string().trim().min(1).optional(),
  confirmedColorValue: z.string().trim().min(1).optional(),
  confirmedPriceTableId: z.coerce.number().int().positive().optional(),
  confirmedPrice: z.coerce.number().positive().optional(),
  confirmedStockDepositId: z.coerce.number().int().positive().optional(),
  confirmedStockQuantity: z.coerce.number().positive().optional(),
  confirmedStockType: z.coerce.number().int().positive().optional(),
  confirmedStockOperationType: z.coerce.number().int().nonnegative().optional(),
  confirmedStockOriginMovement: z.coerce.number().int().nonnegative().optional(),
  confirmedImageTarget: z.enum(['PARENT', 'DERIVATIVE', 'NONE']).optional(),
  allowReplaceExistingMapping: z.coerce.boolean().optional(),
  confirmationPhrase: z.string().trim().optional(),
});

const ProductRealControlledSchema = z.object({
  confirmedDerivativeCode: z.string().trim().min(1).optional(),
  confirmDerivativeCode: z.coerce.boolean().optional(),
  confirmCategoryMapping: z.coerce.boolean().optional(),
  confirmBrandMapping: z.coerce.boolean().optional(),
  includeImages: z.coerce.boolean().optional(),
  includePrice: z.coerce.boolean().optional(),
  confirmationPhrase: z.string().trim().optional(),
});

const CameCatalogPlanSchema = z.object({
  confirmedParentProductCode: z.string().trim().min(1).optional(),
  confirmedDerivativeProductCode: z.string().trim().min(1).optional(),
  confirmCodes: z.coerce.boolean().optional(),
  confirmedStoreId: z
    .union([z.string().trim().min(1), z.coerce.number().int().positive()])
    .optional()
    .nullable(),
  confirmStore: z.coerce.boolean().optional(),
  confirmedOriginFiscal: z.coerce.number().int().optional().nullable(),
  confirmOriginFiscal: z.coerce.boolean().optional(),
  confirmedType: z.coerce.number().int().optional().nullable(),
  confirmedCategoryId: z
    .union([z.string().trim().min(1), z.coerce.number().int().positive()])
    .optional()
    .nullable(),
  confirmedBrandId: z
    .union([z.string().trim().min(1), z.coerce.number().int().positive()])
    .optional()
    .nullable(),
  confirmedSizeDerivationId: z
    .union([z.string().trim().min(1), z.coerce.number().int().positive()])
    .optional()
    .nullable(),
  confirmedColorDerivationId: z
    .union([z.string().trim().min(1), z.coerce.number().int().positive()])
    .optional()
    .nullable(),
  confirmedSizeDerivationItemId: z
    .union([z.string().trim().min(1), z.coerce.number().int().positive()])
    .optional()
    .nullable(),
  confirmedColorDerivationItemId: z
    .union([z.string().trim().min(1), z.coerce.number().int().positive()])
    .optional()
    .nullable(),
  confirmDerivations: z.coerce.boolean().optional(),
  confirmedSizeValue: z.string().trim().min(1).optional().nullable(),
  confirmedColorValue: z.string().trim().min(1).optional().nullable(),
  includePrice: z.coerce.boolean().optional(),
  includeImages: z.coerce.boolean().optional(),
  includeStock: z.coerce.boolean().optional(),
  confirmationPhrase: z.string().trim().optional(),
});

const CamePricePreflightSchema = z.object({
  confirmedDerivativeProductCode: z.string().trim().min(1).optional(),
  confirmedPriceTableId: z.coerce.number().int().positive().optional().nullable(),
  confirmPriceTable: z.coerce.boolean().optional(),
  confirmedPrice: z.coerce.number().positive().optional().nullable(),
  confirmPrice: z.coerce.boolean().optional(),
  confirmationPhrase: z.string().trim().optional(),
});

const CameCategoryMappingSchema = z.object({
  sourceBlingCategoryId: z.string().trim().min(1),
  sourceBlingCategoryName: z.string().trim().optional(),
  targetMagazordCategoryId: z.string().trim().min(1).optional(),
  targetMagazordCategoryName: z.string().trim().min(1).optional(),
  confirmationPhrase: z.string().trim().optional(),
});

const CameBrandMappingSchema = z.object({
  sourceBlingBrandId: z.string().trim().optional(),
  sourceBlingBrandName: z.string().trim().optional(),
  brandPolicy: z
    .enum([
      'USE_OPERATOR_SELECTED_MAGAZORD_BRAND',
      'USE_DEFAULT_CAME_BRAND_IF_CONFIGURED',
      'BLOCK_UNTIL_BRAND_PRESENT',
    ])
    .optional(),
  targetMagazordBrandId: z.string().trim().min(1).optional(),
  targetMagazordBrandName: z.string().trim().min(1).optional(),
  confirmationPhrase: z.string().trim().optional(),
});

@Controller('admin/came-catalog')
export class CameCatalogAdminController {
  constructor(
    private readonly cameCatalog: CameCatalogPrepService,
    private readonly stockMovementPrep: CameStockMovementPrepService,
    private readonly magazordCatalogSearch: CameMagazordCatalogSearchService,
  ) {}

  @Get('status')
  getStatus() {
    return this.cameCatalog.getStatus();
  }

  @Get('bling-products/candidates')
  listCandidates(@Query() query: unknown) {
    const parsed = parseInput(CandidatesQuerySchema, query);
    return this.cameCatalog.listCandidates(parsed.limit);
  }

  @Post('bling-products/:blingProductId/prepare-magazord-payload')
  prepareMagazordPayload(@Param('blingProductId') blingProductId: string) {
    return this.cameCatalog.prepareMagazordPayload(blingProductId);
  }

  @Get('bling-products/:blingProductId/mapping-readiness')
  getMappingReadiness(@Param('blingProductId') blingProductId: string) {
    return this.cameCatalog.getMappingReadiness(blingProductId);
  }

  @Get('bling-products/:blingProductId/mapping-plan')
  getMappingPlan(@Param('blingProductId') blingProductId: string) {
    return this.cameCatalog.getMappingPlan(blingProductId);
  }

  @Post('bling-products/:blingProductId/prepare-full-pilot-package')
  prepareFullPilotPackage(@Param('blingProductId') blingProductId: string, @Body() body: unknown) {
    const parsed = parseInput(FullPilotPackagePrepareSchema, body ?? {});
    return this.cameCatalog.prepareFullPilotPackage(blingProductId, parsed);
  }

  @Post('bling-products/:blingProductId/final-preflight')
  finalPreflight(@Param('blingProductId') blingProductId: string, @Body() body: unknown) {
    const parsed = parseInput(FinalPreflightSchema, body ?? {});
    return this.cameCatalog.finalPreflight(blingProductId, parsed);
  }

  @Post('bling-products/:blingProductId/stock-movement-real-contract-preview')
  stockMovementRealContractPreview(
    @Param('blingProductId') blingProductId: string,
    @Body() body: unknown,
  ) {
    const parsed = parseInput(FinalPreflightSchema, body ?? {});
    return this.cameCatalog.stockMovementRealContractPreview(blingProductId, parsed);
  }

  @Get('stock-movement/allowlist-status')
  getStockMovementAllowlistStatus() {
    return this.cameCatalog.getStockMovementAllowlistStatus();
  }

  @Post('bling-products/:blingProductId/stock-movement/execute-real-controlled')
  executeStockMovementRealControlled(
    @Param('blingProductId') blingProductId: string,
    @Body() body: unknown,
  ) {
    const parsed = parseInput(StockMovementExecuteRealControlledSchema, body ?? {});
    return this.cameCatalog.executeStockMovementRealControlled(blingProductId, parsed);
  }

  @Post('stock-movement/repair-uncertain-idempotency')
  repairUncertainStockMovementIdempotency(@Body() body: unknown) {
    const parsed = parseInput(StockMovementRepairUncertainIdempotencySchema, body ?? {});
    return this.cameCatalog.repairUncertainStockMovementIdempotency(parsed);
  }

  @Get('bling-products/:blingProductId/stock-movement/verification')
  getStockMovementVerification(@Param('blingProductId') blingProductId: string) {
    return this.cameCatalog.getStockMovementVerification(blingProductId);
  }

  @Get('product-real/allowlist-status')
  getProductRealAllowlistStatus() {
    return this.cameCatalog.getProductRealAllowlistStatus();
  }

  @Get('requirements-status')
  getRequirementsStatus() {
    return this.cameCatalog.getRequirementsStatus();
  }

  @Post('bling-products/:blingProductId/product-real-contract-preview')
  productRealContractPreview(
    @Param('blingProductId') blingProductId: string,
    @Body() body: unknown,
  ) {
    const parsed = parseInput(ProductRealControlledSchema, body ?? {});
    return this.cameCatalog.productRealContractPreview(blingProductId, parsed);
  }

  @Post('bling-products/:blingProductId/came-catalog-plan')
  cameCatalogPlan(@Param('blingProductId') blingProductId: string, @Body() body: unknown) {
    const parsed = parseInput(CameCatalogPlanSchema, body ?? {});
    return this.cameCatalog.cameCatalogPlan(blingProductId, parsed);
  }

  @Post('bling-products/:blingProductId/product/execute-real-controlled')
  executeProductRealControlled(
    @Param('blingProductId') blingProductId: string,
    @Body() body: unknown,
  ) {
    const parsed = parseInput(ProductRealControlledSchema, body ?? {});
    return this.cameCatalog.executeProductRealControlled(blingProductId, parsed);
  }

  @Post('bling-products/:blingProductId/parent-product/execute-real-controlled')
  executeParentProductRealControlled(
    @Param('blingProductId') blingProductId: string,
    @Body() body: unknown,
  ) {
    const parsed = parseInput(CameCatalogPlanSchema, body ?? {});
    return this.cameCatalog.executeParentProductRealControlled(blingProductId, parsed);
  }

  @Post('bling-products/:blingProductId/product-derivative/execute-real-controlled')
  executeProductDerivativeRealControlled(
    @Param('blingProductId') blingProductId: string,
    @Body() body: unknown,
  ) {
    const parsed = parseInput(CameCatalogPlanSchema, body ?? {});
    return this.cameCatalog.executeProductDerivativeRealControlled(blingProductId, parsed);
  }

  @Get('bling-products/:blingProductId/product-derivative/readiness')
  getProductDerivativeReadiness(@Param('blingProductId') blingProductId: string) {
    return this.cameCatalog.getProductDerivativeReadiness(blingProductId);
  }

  @Post('bling-products/:blingProductId/product-derivative/preflight')
  productDerivativePreflight(
    @Param('blingProductId') blingProductId: string,
    @Body() body: unknown,
  ) {
    const parsed = parseInput(CameCatalogPlanSchema, body ?? {});
    return this.cameCatalog.getProductDerivativeReadiness(blingProductId, parsed);
  }

  @Get('bling-products/:blingProductId/parent-product/verification')
  getParentProductVerification(@Param('blingProductId') blingProductId: string) {
    return this.cameCatalog.getParentProductVerification(blingProductId);
  }

  @Get('bling-products/:blingProductId/product-derivative/verification')
  getProductDerivativeVerification(@Param('blingProductId') blingProductId: string) {
    return this.cameCatalog.getProductDerivativeVerification(blingProductId);
  }

  @Get('bling-products/:blingProductId/post-derivative-readiness')
  getPostDerivativeReadiness(@Param('blingProductId') blingProductId: string) {
    return this.cameCatalog.getPostDerivativeReadiness(blingProductId);
  }

  @Get('bling-products/:blingProductId/final-pilot-report')
  getFinalPilotReport(@Param('blingProductId') blingProductId: string) {
    return this.cameCatalog.getFinalPilotReport(blingProductId);
  }

  @Get('bling-products/:blingProductId/lifecycle-status')
  getCameLifecycleStatus(@Param('blingProductId') blingProductId: string) {
    return this.cameCatalog.getCameLifecycleStatus(blingProductId);
  }

  @Get('bling-products/:blingProductId/candidate-readiness')
  getCameCandidateReadiness(@Param('blingProductId') blingProductId: string) {
    return this.cameCatalog.getCameCandidateReadiness(blingProductId);
  }

  @Post('bling-products/:blingProductId/candidate-mapping/validate')
  validateCameCandidateMapping(
    @Param('blingProductId') blingProductId: string,
    @Body() body: unknown,
  ) {
    const parsed = parseInput(CameCandidateMappingSchema, body ?? {});
    return this.cameCatalog.validateCameCandidateMapping(blingProductId, parsed);
  }

  @Post('bling-products/:blingProductId/candidate-mapping/confirm-local')
  confirmCameCandidateMappingLocal(
    @Param('blingProductId') blingProductId: string,
    @Body() body: unknown,
  ) {
    const parsed = parseInput(CameCandidateMappingSchema, body ?? {});
    return this.cameCatalog.confirmCameCandidateMappingLocal(blingProductId, parsed);
  }

  @Get('bling-products/:blingProductId/image/readiness')
  getCameImageReadiness(@Param('blingProductId') blingProductId: string) {
    return this.cameCatalog.getCameImageReadiness(blingProductId);
  }

  @Get('bling-products/:blingProductId/image/source-diagnostic')
  getCameImageSourceDiagnostic(@Param('blingProductId') blingProductId: string) {
    return this.cameCatalog.getCameImageSourceDiagnostic(blingProductId);
  }

  @Get('bling-products/:blingProductId/image/verification')
  getCameImageVerification(@Param('blingProductId') blingProductId: string) {
    return this.cameCatalog.getCameImageVerification(blingProductId);
  }

  @Post('bling-products/:blingProductId/image/preflight')
  getCameImagePreflight(@Param('blingProductId') blingProductId: string, @Body() body: unknown) {
    const parsed = parseInput(CameImagePreflightSchema, body ?? {});
    return this.cameCatalog.getCameImageReadiness(blingProductId, parsed);
  }

  @Post('bling-products/:blingProductId/image/execute-real-controlled')
  executeCameImageRealControlled(
    @Param('blingProductId') blingProductId: string,
    @Body() body: unknown,
  ) {
    const parsed = parseInput(CameImagePreflightSchema, body ?? {});
    return this.cameCatalog.executeCameImageRealControlled(blingProductId, parsed);
  }

  @Get('bling-products/:blingProductId/price/readiness')
  getCamePriceReadiness(@Param('blingProductId') blingProductId: string) {
    return this.cameCatalog.getCamePriceReadiness(blingProductId);
  }

  @Get('bling-products/:blingProductId/price/tables-diagnostic')
  getCamePriceTablesDiagnostic(@Param('blingProductId') blingProductId: string) {
    return this.cameCatalog.getCamePriceTablesDiagnostic(blingProductId);
  }

  @Post('bling-products/:blingProductId/price/preflight')
  getCamePricePreflight(@Param('blingProductId') blingProductId: string, @Body() body: unknown) {
    const parsed = parseInput(CamePricePreflightSchema, body ?? {});
    return this.cameCatalog.getCamePriceReadiness(blingProductId, parsed);
  }

  @Post('bling-products/:blingProductId/price/execute-real-controlled')
  executeCamePriceRealControlled(
    @Param('blingProductId') blingProductId: string,
    @Body() body: unknown,
  ) {
    const parsed = parseInput(CamePricePreflightSchema, body ?? {});
    return this.cameCatalog.executeCamePriceRealControlled(blingProductId, parsed);
  }

  @Get('bling-products/:blingProductId/stock/readiness')
  getCameStockReadiness(@Param('blingProductId') blingProductId: string) {
    return this.cameCatalog.getCameStockReadiness(blingProductId);
  }

  @Post('bling-products/:blingProductId/stock/preflight')
  getCameStockPreflight(@Param('blingProductId') blingProductId: string, @Body() body: unknown) {
    const parsed = parseInput(CameStockPreflightSchema, body ?? {});
    return this.cameCatalog.getCameStockReadiness(blingProductId, parsed);
  }

  @Post('bling-products/:blingProductId/stock/execute-real-controlled')
  executeCameStockRealControlled(
    @Param('blingProductId') blingProductId: string,
    @Body() body: unknown,
  ) {
    const parsed = parseInput(CameStockPreflightSchema, body ?? {});
    return this.cameCatalog.executeCameCurrentStockMovementRealControlled(blingProductId, parsed);
  }

  @Get('bling-products/:blingProductId/stock/uncertain-attempt-report')
  getCameStockUncertainAttemptReport(@Param('blingProductId') blingProductId: string) {
    return this.cameCatalog.getCameStockUncertainAttemptReport(blingProductId);
  }

  @Get('bling-products/:blingProductId/stock/legacy-uncertain-attempt-audit')
  getCameStockLegacyUncertainAttemptAudit(@Param('blingProductId') blingProductId: string) {
    return this.cameCatalog.getCameStockLegacyUncertainAttemptAudit(blingProductId);
  }

  @Post('bling-products/:blingProductId/stock/legacy-uncertain-attempt/resolve-local')
  resolveCameStockLegacyUncertainAttemptLocally(
    @Param('blingProductId') blingProductId: string,
    @Body() body: unknown,
  ) {
    const parsed = parseInput(CameStockLegacyResolveSchema, body ?? {});
    return this.cameCatalog.resolveCameStockLegacyUncertainAttemptLocally(blingProductId, parsed);
  }

  @Get('bling-products/:blingProductId/product/verification')
  getProductVerification(@Param('blingProductId') blingProductId: string) {
    return this.cameCatalog.getProductVerification(blingProductId);
  }

  @Get('bling-products/:blingProductId/product/uncertain-attempt-report')
  getProductUncertainAttemptReport(@Param('blingProductId') blingProductId: string) {
    return this.cameCatalog.getProductUncertainAttemptReport(blingProductId);
  }

  @Get('bling-products/:blingProductId/product/provider-lookup')
  lookupProductProviderByCode(@Param('blingProductId') blingProductId: string) {
    return this.cameCatalog.lookupProductProviderByCode(blingProductId);
  }

  @Post('category-mappings/preview')
  previewCategoryMapping(@Body() body: unknown) {
    return this.cameCatalog.previewCategoryMapping(
      parseInput(CameCategoryMappingSchema, body ?? {}),
    );
  }

  @Post('category-mappings/create-local')
  createLocalCategoryMapping(@Body() body: unknown) {
    return this.cameCatalog.createLocalCategoryMapping(
      parseInput(CameCategoryMappingSchema, body ?? {}),
    );
  }

  @Post('brand-mappings/preview')
  previewBrandMapping(@Body() body: unknown) {
    return this.cameCatalog.previewBrandMapping(parseInput(CameBrandMappingSchema, body ?? {}));
  }

  @Post('brand-mappings/create-local')
  createLocalBrandMapping(@Body() body: unknown) {
    return this.cameCatalog.createLocalBrandMapping(parseInput(CameBrandMappingSchema, body ?? {}));
  }

  @Get('magazord/categories/search')
  searchMagazordCategories(@Query() query: unknown) {
    const parsed = parseInput(SearchQuerySchema, query);
    return this.magazordCatalogSearch.searchCategories(
      'dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66',
      parsed.query,
      parsed.limit,
    );
  }

  @Get('magazord/brands/search')
  searchMagazordBrands(@Query() query: unknown) {
    const parsed = parseInput(SearchQuerySchema, query);
    return this.magazordCatalogSearch.searchBrands(
      'dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66',
      parsed.query,
      parsed.limit,
    );
  }

  @Get('magazord/stores/search')
  searchMagazordStores(@Query() query: unknown) {
    const parsed = parseInput(SearchQuerySchema, query);
    return this.magazordCatalogSearch.searchStores(
      'dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66',
      parsed.query,
      parsed.limit,
    );
  }

  @Get('magazord/documented-endpoints')
  getMagazordDocumentedEndpoints() {
    return this.magazordCatalogSearch.getDocumentedCatalogEndpointMap();
  }

  @Get('magazord/derivations/search')
  searchMagazordDerivations(@Query() query: unknown) {
    const parsed = parseInput(SearchQuerySchema, query);
    return this.magazordCatalogSearch.searchDerivations(
      'dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66',
      parsed.query,
      parsed.limit,
    );
  }

  @Get('magazord/derivations/:derivationId/items/search')
  searchMagazordDerivationItems(
    @Param('derivationId') derivationId: string,
    @Query() query: unknown,
  ) {
    const parsed = parseInput(SearchQuerySchema, query);
    return this.magazordCatalogSearch.searchDerivationItems(
      'dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66',
      derivationId,
      parsed.query,
      parsed.limit,
    );
  }

  @Get('magazord/category-brand-path-probe')
  probeMagazordCategoryBrandPaths(@Query() query: unknown) {
    const parsed = parseInput(CategoryBrandProbeQuerySchema, query);
    return this.magazordCatalogSearch.probeCategoryBrandPaths(
      'dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66',
      parsed,
    );
  }

  @Post('stock-movement/prepare')
  prepareStockMovement(@Body() body: unknown) {
    const parsed = parseInput(StockMovementPrepareSchema, body ?? {});
    return this.stockMovementPrep.prepare(parsed);
  }
}

function parseInput<T>(schema: z.ZodType<T>, value: unknown): T {
  try {
    return schema.parse(value);
  } catch (error) {
    if (error instanceof ZodError) {
      throw new ValidationDomainError('Invalid request payload', { issues: error.issues });
    }
    throw error;
  }
}
