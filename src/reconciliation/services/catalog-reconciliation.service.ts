import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { AppConfigService } from '../../config/app-config.service';
import { ReconciliationFinding } from '../reconciliation.types';
import { ReconciliationSafetyService } from './reconciliation-safety.service';

@Injectable()
export class CatalogReconciliationService {
  constructor(
    private readonly db: DatabaseService,
    private readonly config: AppConfigService,
    private readonly safety: ReconciliationSafetyService,
  ) {}

  async findFindings(accountId?: string): Promise<ReconciliationFinding[]> {
    const [products, variations, images, priceErrors, stockErrors, categoryCount, brandCount] =
      await Promise.all([
        this.db.productMapping.findMany({
          where: {
            accountId,
            OR: [
              { magazordProductId: null },
              { lastError: { not: null } },
              { syncStatus: 'ERROR' },
            ],
          },
          take: this.config.reconciliationMaxFindingsPerEntity,
        }),
        this.db.productVariationMapping.findMany({
          where: {
            accountId,
            OR: [
              { magazordVariationId: null },
              { lastError: { not: null } },
              { syncStatus: 'ERROR' },
            ],
          },
          include: { productMapping: true },
          take: this.config.reconciliationMaxFindingsPerEntity,
        }),
        this.db.productImageMapping.findMany({
          where: {
            accountId,
            OR: [{ magazordImageId: null }, { lastError: { not: null } }, { syncStatus: 'ERROR' }],
          },
          take: this.config.reconciliationMaxFindingsPerEntity,
        }),
        this.db.priceSyncHistory.findMany({
          where: { accountId, OR: [{ status: 'ERROR' }, { error: { not: null } }] },
          orderBy: { createdAt: 'desc' },
          take: this.config.reconciliationMaxFindingsPerEntity,
        }),
        this.db.stockSyncHistory.findMany({
          where: { accountId, OR: [{ status: 'ERROR' }, { error: { not: null } }] },
          orderBy: { createdAt: 'desc' },
          take: this.config.reconciliationMaxFindingsPerEntity,
        }),
        this.db.categoryMapping.count({ where: { accountId, magazordCategoryId: { not: null } } }),
        this.db.brandMapping.count({ where: { accountId, magazordBrandId: { not: null } } }),
      ]);

    const findings: ReconciliationFinding[] = [];

    for (const product of products) {
      if (!product.magazordProductId) {
        findings.push(
          this.safety.buildFinding({
            accountId: product.accountId,
            entityType: 'PRODUCT',
            entityId: product.sku,
            code: 'PRODUCT_NOT_SYNCED_TO_MAGAZORD',
            severity: 'WARNING',
            title: 'Product is not synced to Magazord',
            message: `Product ${product.sku} has no Magazord product id.`,
            warnings:
              categoryCount === 0 ? ['No synced category mapping was found for this account'] : [],
            suggestedActions: [
              this.safety.suggestedAction({
                actionType: 'ENQUEUE_CATALOG_PRODUCT_SYNC',
                label: 'Enqueue product sync to Magazord',
                reason: 'Product mapping exists but target id is missing.',
                jobPayloadPreview: { accountId: product.accountId, sku: product.sku, force: false },
              }),
            ],
            safeMetadata: { syncStatus: product.syncStatus, lastError: product.lastError },
          }),
        );
      }

      if (product.lastError || product.syncStatus === 'ERROR') {
        findings.push(
          this.safety.buildFinding({
            accountId: product.accountId,
            entityType: 'PRODUCT',
            entityId: product.sku,
            code: 'PRODUCT_SYNC_FAILED',
            severity: 'ERROR',
            title: 'Product sync has an error',
            message: product.lastError ?? 'Product mapping is in ERROR status.',
            suggestedActions: [
              this.safety.suggestedAction({
                actionType: 'ENQUEUE_CATALOG_PRODUCT_SYNC',
                label: 'Re-enqueue product sync',
                reason: 'The stored product sync error can be retried through the catalog queue.',
                jobPayloadPreview: { accountId: product.accountId, sku: product.sku, force: false },
              }),
            ],
            safeMetadata: { syncStatus: product.syncStatus },
          }),
        );
      }

      if (brandCount === 0 && this.config.reconciliationIncludeLowSeverity) {
        findings.push(
          this.safety.buildFinding({
            accountId: product.accountId,
            entityType: 'PRODUCT',
            entityId: product.sku,
            code: 'PRODUCT_BRAND_MAPPING_MISSING',
            severity: 'INFO',
            title: 'No synced brand mapping found',
            message: 'Brand mapping may be optional, but none is synced for this account.',
            suggestedActions: [
              this.safety.suggestedAction({
                actionType: 'MANUAL_MAPPING_REQUIRED',
                label: 'Review brand mappings',
                reason: 'Brand mapping cannot be inferred safely by reconciliation.',
                riskLevel: 'MEDIUM',
              }),
            ],
          }),
        );
      }
    }

    for (const variation of variations) {
      const code = variation.productMapping.magazordProductId
        ? 'VARIATION_NOT_SYNCED'
        : 'VARIATION_PARENT_NOT_SYNCED';
      findings.push(
        this.safety.buildFinding({
          accountId: variation.accountId,
          entityType: 'VARIATION',
          entityId: variation.variationSku,
          code,
          severity: variation.productMapping.magazordProductId ? 'WARNING' : 'ERROR',
          title:
            code === 'VARIATION_PARENT_NOT_SYNCED'
              ? 'Variation parent is not synced'
              : 'Variation is not synced',
          message: variation.lastError ?? `Variation ${variation.variationSku} is incomplete.`,
          blockers: variation.productMapping.magazordProductId
            ? []
            : ['Parent product has no Magazord product id'],
          suggestedActions: [
            this.safety.suggestedAction({
              actionType: 'ENQUEUE_VARIATION_SYNC',
              label: 'Enqueue variation sync',
              reason: 'Variation mapping can be retried by SKU.',
              jobPayloadPreview: {
                accountId: variation.accountId,
                variationSku: variation.variationSku,
                force: false,
              },
            }),
          ],
          relatedEntities: [{ entityType: 'PRODUCT', entityId: variation.parentSku }],
          safeMetadata: { syncStatus: variation.syncStatus, lastError: variation.lastError },
        }),
      );
    }

    for (const image of images) {
      findings.push(
        this.safety.buildFinding({
          accountId: image.accountId,
          entityType: 'IMAGE',
          entityId: image.id,
          code: 'IMAGE_NOT_SYNCED',
          severity: image.lastError || image.syncStatus === 'ERROR' ? 'ERROR' : 'WARNING',
          title: 'Product image is not synced',
          message: image.lastError ?? 'Product image has no Magazord image id or is incomplete.',
          suggestedActions: [
            this.safety.suggestedAction({
              actionType: 'ENQUEUE_IMAGE_SYNC',
              label: 'Enqueue image sync',
              reason: 'Image mapping can be retried by mapping id.',
              jobPayloadPreview: {
                accountId: image.accountId,
                imageMappingId: image.id,
                force: false,
              },
            }),
          ],
          relatedEntities: [{ entityType: 'PRODUCT', entityId: image.productMappingId }],
          safeMetadata: { syncStatus: image.syncStatus, sourceUrl: image.normalizedSourceUrl },
        }),
      );
    }

    for (const price of priceErrors) {
      findings.push(
        this.safety.buildFinding({
          accountId: price.accountId,
          entityType: 'PRICE',
          entityId: price.sku,
          code: 'PRICE_SYNC_FAILED',
          severity: 'ERROR',
          title: 'Price sync failed',
          message: price.error ?? 'Price sync history is in ERROR status.',
          suggestedActions: [
            this.safety.suggestedAction({
              actionType: 'ENQUEUE_PRICE_SYNC',
              label: 'Enqueue price sync',
              reason: 'Price sync failed and can be retried by SKU.',
              jobPayloadPreview: { accountId: price.accountId, sku: price.sku, force: false },
            }),
          ],
        }),
      );
    }

    for (const stock of stockErrors) {
      findings.push(
        this.safety.buildFinding({
          accountId: stock.accountId,
          entityType: 'STOCK',
          entityId: stock.sku,
          code: 'STOCK_SYNC_FAILED',
          severity: 'ERROR',
          title: 'Stock sync failed',
          message: stock.error ?? 'Stock sync history is in ERROR status.',
          suggestedActions: [
            this.safety.suggestedAction({
              actionType: 'ENQUEUE_STOCK_SYNC',
              label: 'Enqueue stock sync',
              reason: 'Stock sync failed and can be retried by SKU.',
              jobPayloadPreview: { accountId: stock.accountId, sku: stock.sku, force: false },
            }),
          ],
        }),
      );
    }

    return findings;
  }
}
