import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { FirstRealOrderOperationValidateMappingsInput } from '../first-real-order-operation.schemas';
import { FirstRealOrderOperationSafetyService } from './first-real-order-operation-safety.service';

@Injectable()
export class FirstRealOrderMappingValidationService {
  constructor(
    private readonly db: DatabaseService,
    private readonly safety: FirstRealOrderOperationSafetyService,
  ) {}

  async validateMappings(accountId: string, input: FirstRealOrderOperationValidateMappingsInput) {
    this.safety.assertNoSecrets(input);
    this.safety.assertAllowedOrder(input.magazordOrderId);
    this.safety.assertAllowedSkus(input.skus);
    this.safety.assertSingleOrder(1);
    this.safety.assertMaxItems(input.skus.length);

    const [products, variations] = await Promise.all([
      this.db.productMapping.findMany({
        where: { accountId, sku: { in: input.skus } },
        select: {
          id: true,
          sku: true,
          blingProductId: true,
          magazordProductId: true,
          syncStatus: true,
        },
      }),
      this.db.productVariationMapping.findMany({
        where: { accountId, variationSku: { in: input.skus } },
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
    const mappedSkus = Array.from(
      new Set([
        ...products.map((item) => item.sku),
        ...variations.map((item) => item.variationSku),
      ]),
    );
    const missingSkus = input.skus.filter((sku) => !mappedSkus.includes(sku));

    return this.safety.sanitizeOutput({
      accountId,
      magazordOrderId: input.magazordOrderId,
      allMapped: missingSkus.length === 0,
      mappedSkus,
      missingSkus,
      productMappingsFound: products,
      variationMappingsFound: variations,
      blockers: missingSkus.map((sku) => `SKU_MAPPING_MISSING:${sku}`),
      warnings: products
        .filter((item) => !item.blingProductId)
        .map((item) => `PRODUCT_WITHOUT_BLING_ID:${item.sku}`),
      nextRecommendedAction:
        missingSkus.length === 0
          ? 'Create the wizard session for this order.'
          : 'Create manual ProductMapping/VariationMapping records before starting the session.',
    });
  }
}
