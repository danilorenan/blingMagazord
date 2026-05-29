import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { FirstRealOrderWizardMappingRequiredError } from '../first-real-order-wizard.errors';
import { FirstRealOrderSafetyService } from './first-real-order-safety.service';
import { FirstRealOrderSessionService } from './first-real-order-session.service';

@Injectable()
export class FirstRealOrderSkuMappingService {
  constructor(
    private readonly db: DatabaseService,
    private readonly sessions: FirstRealOrderSessionService,
    private readonly safety: FirstRealOrderSafetyService,
  ) {}

  async getChecklist(sessionId: string) {
    const session = await this.sessions.getRawSession(sessionId);
    const detectedSkus = toStringArray(session.detectedSkus);
    const allowedSkus = toStringArray(session.allowedSkus);
    const skus = Array.from(new Set([...detectedSkus, ...allowedSkus]));
    const [products, variations] = await Promise.all([
      this.db.productMapping.findMany({
        where: { accountId: session.accountId, sku: { in: skus } },
        select: { sku: true, id: true, magazordProductId: true, blingProductId: true },
      }),
      this.db.productVariationMapping.findMany({
        where: { accountId: session.accountId, variationSku: { in: skus } },
        select: { variationSku: true, id: true, magazordVariationId: true, blingVariationId: true },
      }),
    ]);
    const mapped = new Set([
      ...products.map((item) => item.sku),
      ...variations.map((item) => item.variationSku),
    ]);
    const missingMappings = skus.filter((sku) => !mapped.has(sku));
    const missingAllowedSkus = detectedSkus.filter(
      (sku) => allowedSkus.length > 0 && !allowedSkus.includes(sku),
    );
    return this.safety.sanitizeOutput({
      detectedSkus,
      allowedSkus,
      missingAllowedSkus,
      productMappingsFound: products,
      variationMappingsFound: variations,
      missingMappings,
      suggestedManualMappingCommands: missingMappings.map((sku) => ({
        sku,
        command:
          'Use the secure admin mapping endpoint locally with placeholders; never paste credentials in chat.',
      })),
      readyForPrepareLocal: missingMappings.length === 0 && missingAllowedSkus.length === 0,
      nextRecommendedAction:
        missingMappings.length === 0
          ? 'Run prepare-local.'
          : 'Create or fix ProductMapping/VariationMapping for the missing SKUs.',
    });
  }

  async assertReady(sessionId: string): Promise<void> {
    const checklist = (await this.getChecklist(sessionId)) as { missingMappings?: string[] };
    if ((checklist.missingMappings ?? []).length > 0) {
      throw new FirstRealOrderWizardMappingRequiredError();
    }
  }
}

export function toStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}
