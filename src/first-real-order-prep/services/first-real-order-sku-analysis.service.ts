import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { DatabaseService } from '../../database/database.service';
import { FirstRealOrderPrepAnalyzeSkusInput } from '../first-real-order-prep.schemas';
import { FirstRealOrderMappingGuideService } from './first-real-order-mapping-guide.service';
import { FirstRealOrderPrepSafetyService } from './first-real-order-prep-safety.service';

@Injectable()
export class FirstRealOrderSkuAnalysisService {
  constructor(
    private readonly config: AppConfigService,
    private readonly db: DatabaseService,
    private readonly mappingGuide: FirstRealOrderMappingGuideService,
    private readonly safety: FirstRealOrderPrepSafetyService,
  ) {}

  async analyze(accountId: string, input: FirstRealOrderPrepAnalyzeSkusInput) {
    const orderPreview = input.orderPreview ?? {};
    this.safety.assertNoSecrets(orderPreview);
    this.safety.assertNoXml(orderPreview);
    const detectedSkus = this.safety.extractSkus(orderPreview);
    this.safety.assertMaxItems(detectedSkus.length);
    const allowedSkus = this.config.firstRealOrderPrepAllowedSkus;
    const missingAllowedSkus = detectedSkus.filter(
      (sku) => this.config.firstRealOrderPrepRequireSkuAllowlist && !allowedSkus.includes(sku),
    );
    const [products, variations] = await Promise.all([
      this.db.productMapping.findMany({
        where: { accountId, sku: { in: detectedSkus } },
        select: {
          id: true,
          sku: true,
          blingProductId: true,
          magazordProductId: true,
          syncStatus: true,
        },
      }),
      this.db.productVariationMapping.findMany({
        where: { accountId, variationSku: { in: detectedSkus } },
        select: {
          id: true,
          parentSku: true,
          variationSku: true,
          blingVariationId: true,
          magazordVariationId: true,
          syncStatus: true,
        },
      }),
    ]);
    const mapped = new Set([
      ...products.map((item) => item.sku),
      ...variations.map((item) => item.variationSku),
    ]);
    const missingMappings = detectedSkus.filter((sku) => !mapped.has(sku));
    const blockers = [
      ...missingAllowedSkus.map((sku) => `SKU_NOT_ALLOWLISTED:${sku}`),
      ...missingMappings.map((sku) => `SKU_MAPPING_MISSING:${sku}`),
    ];

    return this.safety.sanitizeSkuAnalysis({
      magazordOrderId: input.magazordOrderId,
      detectedSkus,
      allowedSkus,
      missingAllowedSkus,
      productMappingsFound: products,
      variationMappingsFound: variations,
      missingMappings,
      readyForPrepare: blockers.length === 0,
      mappingCommands: this.mappingGuide.buildMappingCommands(accountId, missingMappings),
      blockers,
      warnings: detectedSkus.length === 0 ? ['NO_SKUS_DETECTED'] : [],
      nextRecommendedAction:
        blockers.length === 0
          ? 'Create the wizard session and prepare the order from the real read.'
          : 'Fix allowlist and ProductMapping/VariationMapping before prepare-from-real-read.',
    });
  }
}
