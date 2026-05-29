import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { DatabaseService } from '../../database/database.service';
import { FirstRealOrderPrepSafetyService } from './first-real-order-prep-safety.service';

@Injectable()
export class FirstRealOrderPrepStatusService {
  constructor(
    private readonly config: AppConfigService,
    private readonly db: DatabaseService,
    private readonly safety: FirstRealOrderPrepSafetyService,
  ) {}

  async getStatus() {
    const account = await this.db.integrationAccount.findFirst({
      where: {
        slug: { in: ['loja-real-oauth', ...this.config.firstRealOrderPrepAllowedAccountSlugs] },
      },
      select: { id: true, slug: true, active: true },
    });
    const blockers: string[] = [];
    const warnings: string[] = [];
    if (!this.config.firstRealOrderPrepEnabled) blockers.push('FIRST_REAL_ORDER_PREP_DISABLED');
    if (!this.config.firstRealOrderPrepAllowMagazordRead) warnings.push('MAGAZORD_READ_DISABLED');
    if (!this.config.firstRealOrderPrepBlockBlingWrite) blockers.push('BLING_WRITE_NOT_BLOCKED');
    if (
      this.config.firstRealOrderPrepRequireAccountAllowlist &&
      this.config.firstRealOrderPrepAllowedAccountSlugs.length === 0
    ) {
      blockers.push('ACCOUNT_ALLOWLIST_EMPTY');
    }
    if (
      this.config.firstRealOrderPrepRequireOrderAllowlist &&
      this.config.firstRealOrderPrepAllowedMagazordOrderIds.length === 0
    ) {
      warnings.push('ORDER_ALLOWLIST_EMPTY');
    }
    if (
      this.config.firstRealOrderPrepRequireSkuAllowlist &&
      this.config.firstRealOrderPrepAllowedSkus.length === 0
    ) {
      warnings.push('SKU_ALLOWLIST_EMPTY');
    }

    return this.safety.sanitizeOutput({
      enabled: this.config.firstRealOrderPrepEnabled,
      allowMagazordRead: this.config.firstRealOrderPrepAllowMagazordRead,
      blockBlingWrite: true,
      limits: {
        maxOrders: this.config.firstRealOrderPrepMaxOrders,
        maxItems: this.config.firstRealOrderPrepMaxItems,
      },
      requiredChecks: {
        backup: this.config.firstRealOrderPrepRequireBackup,
        blingOAuth: this.config.firstRealOrderPrepRequireBlingOAuth,
        magazordConnection: this.config.firstRealOrderPrepRequireMagazordConnection,
        skuMapping: this.config.firstRealOrderPrepRequireSkuMapping,
        accountAllowlist: this.config.firstRealOrderPrepRequireAccountAllowlist,
        orderAllowlist: this.config.firstRealOrderPrepRequireOrderAllowlist,
        skuAllowlist: this.config.firstRealOrderPrepRequireSkuAllowlist,
      },
      accountCandidate: account ?? undefined,
      safeConfigSummary: {
        allowedAccountSlugsConfigured: this.config.firstRealOrderPrepAllowedAccountSlugs.length,
        allowedOrderIdsConfigured: this.config.firstRealOrderPrepAllowedMagazordOrderIds.length,
        allowedSkusConfigured: this.config.firstRealOrderPrepAllowedSkus.length,
      },
      blockers,
      warnings,
      nextRecommendedAction:
        blockers.length > 0
          ? 'Configure FIRST_REAL_ORDER_PREP_* allowlists locally, then read a single order by ID.'
          : 'Use read-one-preview for one allowlisted Magazord order.',
    });
  }
}
