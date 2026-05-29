import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../../config/app-config.service';
import { DatabaseService } from '../../../database/database.service';
import { IntegrationAccountService } from '../../../domain/accounts/integration-account.service';
import { JobAttemptService } from '../../../domain/sync/job-attempt.service';
import { SyncLogService } from '../../../domain/sync/sync-log.service';
import { ProductImageMappingService } from '../../../domain/products/product-image-mapping.service';
import { ProductImageReadinessService } from '../../../domain/products/product-image-readiness.service';
import { ProductImageSyncService } from '../../../domain/products/product-image-sync.service';
import { ProductMappingService } from '../../../domain/products/product-mapping.service';
import { ProductPriceHistoryService } from '../../../domain/products/product-price-history.service';
import { ProductPriceReadinessService } from '../../../domain/products/product-price-readiness.service';
import { ProductPriceSyncService } from '../../../domain/products/product-price-sync.service';
import { ProductReadinessService } from '../../../domain/products/product-readiness.service';
import { ProductSimpleSyncService } from '../../../domain/products/product-simple-sync.service';
import { ProductStockHistoryService } from '../../../domain/products/product-stock-history.service';
import { ProductStockReadinessService } from '../../../domain/products/product-stock-readiness.service';
import { ProductStockSyncService } from '../../../domain/products/product-stock-sync.service';
import { ProductVariationMappingService } from '../../../domain/products/product-variation-mapping.service';
import { ProductVariationReadinessService } from '../../../domain/products/product-variation-readiness.service';
import { ProductVariationSyncService } from '../../../domain/products/product-variation-sync.service';
import { MagazordDiagnosticsService } from '../diagnostics/magazord-diagnostics.service';
import { MagazordHomologationNotReadyError } from './magazord-homologation.errors';
import {
  MagazordHomologationDryRunInput,
  MagazordRealWriteConfirmation,
} from './magazord-homologation.schemas';
import { MagazordHomologationReport } from './magazord-homologation.types';
import { MagazordRealSyncGuardService } from './magazord-real-sync-guard.service';

interface SafeResult {
  ok: boolean;
  data?: unknown;
  error?: string;
}

@Injectable()
export class MagazordHomologationService {
  constructor(
    private readonly config: AppConfigService,
    private readonly accounts: IntegrationAccountService,
    private readonly diagnostics: MagazordDiagnosticsService,
    private readonly guard: MagazordRealSyncGuardService,
    private readonly productMappings: ProductMappingService,
    private readonly imageMappings: ProductImageMappingService,
    private readonly variationMappings: ProductVariationMappingService,
    private readonly productReadiness: ProductReadinessService,
    private readonly imageReadiness: ProductImageReadinessService,
    private readonly priceReadiness: ProductPriceReadinessService,
    private readonly stockReadiness: ProductStockReadinessService,
    private readonly variationReadiness: ProductVariationReadinessService,
    private readonly simpleSync: ProductSimpleSyncService,
    private readonly imageSync: ProductImageSyncService,
    private readonly priceSync: ProductPriceSyncService,
    private readonly stockSync: ProductStockSyncService,
    private readonly variationSync: ProductVariationSyncService,
    private readonly priceHistory: ProductPriceHistoryService,
    private readonly stockHistory: ProductStockHistoryService,
    private readonly jobAttempts: JobAttemptService,
    private readonly syncLogs: SyncLogService,
    private readonly database: DatabaseService,
  ) {}

  async getHomologationStatus(accountId: string): Promise<unknown> {
    const [account, readiness, authStatus, guardStatus] = await Promise.all([
      this.accounts.getAccountById(accountId),
      this.accounts.validateAccountReadiness(accountId),
      safeCall(() => this.diagnostics.getAuthStatus(accountId)),
      this.guard.getGuardStatus(accountId),
    ]);

    return {
      accountId,
      accountSlug: account.slug,
      realSyncEnabled: this.config.magazordRealSyncEnabled,
      homologationMode: this.config.magazordHomologationMode,
      reportsEnabled: this.config.magazordHomologationReportsEnabled,
      requiresConfirmation: this.config.magazordRealSyncRequireConfirmation,
      allowedSkus: this.config.magazordRealSyncAllowedSkus,
      accountAllowed: guardStatus.accountAllowed,
      magazordReady: readiness.readyForMagazordApi,
      authStatus,
      guardStatus,
      warnings: [...readiness.warnings, ...guardStatus.warnings],
    };
  }

  validateRealConnection(accountId: string): Promise<unknown> {
    return this.diagnostics.testConnection(accountId);
  }

  validateCatalogPaths(accountId: string): unknown {
    return {
      accountId,
      paths: [
        pathStatus('products', this.config.magazordProductsPath, 'GET_SAFE_IF_SUPPORTED'),
        pathStatus(
          'variations',
          this.config.magazordProductVariationsPath,
          'NOT_VALIDATED_REQUIRES_REAL_WRITE_TEST',
        ),
        pathStatus(
          'images',
          this.config.magazordProductImagesPath,
          'NOT_VALIDATED_REQUIRES_REAL_WRITE_TEST',
        ),
        pathStatus(
          'price',
          this.config.magazordProductPricePath,
          'NOT_VALIDATED_REQUIRES_REAL_WRITE_TEST',
        ),
        pathStatus(
          'stock',
          this.config.magazordProductStockPath,
          'NOT_VALIDATED_REQUIRES_REAL_WRITE_TEST',
        ),
      ],
      writesPerformed: false,
    };
  }

  async dryRunFullCatalogPayload(
    accountId: string,
    sku: string,
    input: MagazordHomologationDryRunInput,
  ): Promise<unknown> {
    const guardStatus = await this.guard.getGuardStatus(accountId, sku);
    const product = await safeCall(() =>
      this.simpleSync.dryRunSyncSimpleProduct(accountId, sku, { force: false }),
    );
    const productReady = await safeCall(() =>
      this.productReadiness.getProductReadiness(accountId, sku),
    );
    const variations = input.includeVariations
      ? await safeCall(() =>
          this.variationSync.dryRunSyncVariations(accountId, sku, {
            force: false,
            allowMissingAttributes: true,
          }),
        )
      : skipped('variations skipped by request');
    const images = input.includeImages
      ? await safeCall(() => this.imageSync.dryRunSyncImages(accountId, sku, { force: false }))
      : skipped('images skipped by request');
    const price = input.includePrice
      ? await safeCall(() =>
          this.priceSync.dryRunSyncProductPrice(accountId, sku, { force: false }),
        )
      : skipped('price skipped by request');
    const stock = input.includeStock
      ? await safeCall(() =>
          this.stockSync.dryRunSyncProductStock(accountId, sku, { force: false }),
        )
      : skipped('stock skipped by request');
    const blockers = [
      ...guardStatus.blockers.filter((blocker) => blocker !== 'CONFIRMATION_REQUIRED'),
      ...resultBlockers('PRODUCT', product),
      ...resultBlockers('PRICE', price),
      ...resultBlockers('STOCK', stock),
    ];
    const warnings = [
      ...guardStatus.warnings,
      ...(!variations.ok ? [`VARIATIONS_DRY_RUN_WARNING: ${variations.error ?? 'failed'}`] : []),
      ...(!images.ok ? [`IMAGES_DRY_RUN_WARNING: ${images.error ?? 'failed'}`] : []),
    ];

    return {
      accountId,
      sku,
      writesPerformed: false,
      readyForControlledRealSync: blockers.length === 0 && !guardStatus.blocked,
      guardStatus,
      readiness: { product: productReady },
      payloads: { product, variations, images, price, stock },
      blockers,
      warnings,
    };
  }

  async runRealSimpleProductSync(
    accountId: string,
    sku: string,
    input: MagazordRealWriteConfirmation,
  ): Promise<unknown> {
    await this.assertAllowedAndPreflight(accountId, sku, input);
    const result = await this.simpleSync.syncSimpleProduct(accountId, sku, {
      force: input.force,
    });
    await this.logHomologationSuccess(accountId, sku, 'magazord_real_simple_product_sync', result);
    return { writesPerformed: true, result };
  }

  async runRealPriceSync(
    accountId: string,
    sku: string,
    input: MagazordRealWriteConfirmation,
  ): Promise<unknown> {
    await this.assertAllowedAndPreflight(accountId, sku, input);
    const result = await this.priceSync.syncProductPrice(accountId, sku, { force: input.force });
    await this.logHomologationSuccess(accountId, sku, 'magazord_real_price_sync', result);
    return { writesPerformed: true, result };
  }

  async runRealStockSync(
    accountId: string,
    sku: string,
    input: MagazordRealWriteConfirmation,
  ): Promise<unknown> {
    await this.assertAllowedAndPreflight(accountId, sku, input);
    const result = await this.stockSync.syncProductStock(accountId, sku, { force: input.force });
    await this.logHomologationSuccess(accountId, sku, 'magazord_real_stock_sync', result);
    return { writesPerformed: true, result };
  }

  async runRealImageSync(
    accountId: string,
    sku: string,
    input: MagazordRealWriteConfirmation,
  ): Promise<unknown> {
    await this.assertAllowedAndPreflight(accountId, sku, input);
    await this.assertImageLimit(accountId, sku);
    const result = await this.imageSync.syncImages(accountId, sku, { force: input.force });
    await this.logHomologationSuccess(accountId, sku, 'magazord_real_image_sync', result);
    return { writesPerformed: true, result };
  }

  async runRealVariationSync(
    accountId: string,
    parentSku: string,
    input: MagazordRealWriteConfirmation,
  ): Promise<unknown> {
    await this.assertAllowedAndPreflight(accountId, parentSku, input);
    const result = await this.variationSync.syncVariations(accountId, parentSku, {
      force: input.force,
      allowMissingAttributes: true,
    });
    await this.logHomologationSuccess(accountId, parentSku, 'magazord_real_variation_sync', result);
    return { writesPerformed: true, result };
  }

  async generateHomologationReport(
    accountId: string,
    sku: string,
  ): Promise<MagazordHomologationReport> {
    const productMapping = await this.productMappings.findBySku(accountId, sku);
    const [accountReadiness, magazordAuthStatus, productReadiness, priceReadiness, stockReadiness] =
      await Promise.all([
        this.accounts.validateAccountReadiness(accountId),
        safeCall(() => this.diagnostics.getAuthStatus(accountId)),
        safeCall(() => this.productReadiness.getProductReadiness(accountId, sku)),
        safeCall(() => this.priceReadiness.getProductPriceReadiness(accountId, sku)),
        safeCall(() => this.stockReadiness.getProductStockReadiness(accountId, sku)),
      ]);
    const [variationReadiness, imageReadiness] = await Promise.all([
      this.collectVariationReadiness(accountId, productMapping?.id),
      this.collectImageReadiness(accountId, productMapping?.id),
    ]);
    const [guardStatus, lastProductSyncLog, lastPriceHistory, lastStockHistory, lastJobAttempts] =
      await Promise.all([
        this.guard.getGuardStatus(accountId, sku),
        this.database.syncLog.findFirst({
          where: { accountId, entityId: sku },
          orderBy: { createdAt: 'desc' },
        }),
        this.priceHistory.findLatest(accountId, sku),
        this.stockHistory.findLatest(accountId, sku),
        this.jobAttempts.findByEntity(accountId, 'ProductMapping', sku),
      ]);
    const blockers = [...guardStatus.blockers];
    const warnings = [...guardStatus.warnings];

    return {
      accountId,
      sku,
      generatedAt: new Date().toISOString(),
      accountReadiness,
      magazordAuthStatus,
      productReadiness,
      variationReadiness,
      imageReadiness,
      priceReadiness,
      stockReadiness,
      guardStatus,
      lastProductSyncLog,
      lastPriceHistory,
      lastStockHistory,
      lastJobAttempts: lastJobAttempts.slice(0, 20),
      warnings,
      blockers,
      nextRecommendedAction: nextAction(blockers),
    };
  }

  private async assertAllowedAndPreflight(
    accountId: string,
    sku: string,
    input: MagazordRealWriteConfirmation,
  ) {
    if (input.sku !== sku) {
      throw new MagazordHomologationNotReadyError(['REQUEST_SKU_MISMATCH']);
    }
    await this.guard.assertRealSyncAllowed(accountId, sku, input);
    await this.simpleSync.dryRunSyncSimpleProduct(accountId, sku, { force: false });
  }

  private async assertImageLimit(accountId: string, sku: string) {
    const product = await this.productMappings.findBySku(accountId, sku);
    if (!product) return;
    const images = await this.imageMappings.findByProductMapping(product.id, {
      limit: this.config.magazordRealSyncMaxImagesPerRun + 1,
    });
    if (images.length > this.config.magazordRealSyncMaxImagesPerRun) {
      throw new MagazordHomologationNotReadyError(['MAGAZORD_REAL_SYNC_MAX_IMAGES_EXCEEDED']);
    }
  }

  private async collectVariationReadiness(accountId: string, productMappingId?: string) {
    if (!productMappingId) return [];
    const variations = await this.variationMappings.listByProductMapping(productMappingId);
    return Promise.all(
      variations.map((variation) =>
        this.variationReadiness.getVariationReadiness(accountId, variation.variationSku),
      ),
    );
  }

  private async collectImageReadiness(accountId: string, productMappingId?: string) {
    if (!productMappingId) return [];
    const images = await this.imageMappings.findByProductMapping(productMappingId);
    return Promise.all(
      images.map((image) => this.imageReadiness.getImageReadiness(accountId, image.id)),
    );
  }

  private logHomologationSuccess(accountId: string, sku: string, action: string, result: unknown) {
    return this.syncLogs.logSuccess({
      accountId,
      entity: 'MagazordHomologation',
      entityId: sku,
      action,
      direction: 'BLING_TO_MAGAZORD',
      message: 'Controlled real Magazord homologation write completed',
      responsePayload: result,
    });
  }
}

async function safeCall<T>(factory: () => Promise<T>): Promise<SafeResult> {
  try {
    return { ok: true, data: await factory() };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

function skipped(message: string): SafeResult {
  return { ok: true, data: { skipped: true, message } };
}

function pathStatus(name: string, path: string, status: string) {
  return { name, path, status, writesPerformed: false };
}

function resultBlockers(prefix: string, result: SafeResult): string[] {
  return result.ok ? [] : [`${prefix}_NOT_READY`];
}

function nextAction(blockers: string[]): string {
  if (blockers.includes('REAL_SYNC_DISABLED'))
    return 'Enable MAGAZORD_REAL_SYNC_ENABLED only when ready';
  if (blockers.includes('SKU_NOT_ALLOWLISTED_FOR_REAL_SYNC'))
    return 'Add the SKU to MAGAZORD_REAL_SYNC_ALLOWED_SKUS';
  if (blockers.includes('ACCOUNT_NOT_ALLOWLISTED_FOR_REAL_SYNC')) {
    return 'Add the account slug to MAGAZORD_REAL_SYNC_ALLOWED_ACCOUNT_SLUGS';
  }
  if (blockers.includes('CONFIRMATION_REQUIRED'))
    return 'Run dry-run-full, then send explicit confirmation for one SKU';
  return 'Review dry-run-full and proceed with a controlled single-SKU real sync';
}
