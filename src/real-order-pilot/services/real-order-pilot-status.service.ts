import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { DatabaseService } from '../../database/database.service';
import { RealOrderPilotSafetyService } from './real-order-pilot-safety.service';

@Injectable()
export class RealOrderPilotStatusService {
  constructor(
    private readonly config: AppConfigService,
    private readonly db: DatabaseService,
    private readonly safety: RealOrderPilotSafetyService,
  ) {}

  async getStatus() {
    const account =
      this.config.realOrderPilotAllowedAccountSlugs.length > 0
        ? await this.db.integrationAccount.findFirst({
            where: { slug: { in: this.config.realOrderPilotAllowedAccountSlugs } },
          })
        : null;
    const blockers = [
      ...(!this.config.realOrderPilotEnabled ? ['REAL_ORDER_PILOT_DISABLED'] : []),
      ...(this.config.realOrderPilotBlockExecutionByDefault
        ? ['REAL_ORDER_PILOT_BLOCK_EXECUTION_BY_DEFAULT']
        : []),
      ...(!this.config.realOrderPilotAllowMagazordRead ? ['MAGAZORD_REAL_READ_DISABLED'] : []),
      ...(!this.config.realOrderPilotAllowBlingWrite ? ['BLING_REAL_WRITE_DISABLED'] : []),
    ];
    return this.safety.sanitizeOutput({
      enabled: this.config.realOrderPilotEnabled,
      adminEndpointsEnabled: this.config.realOrderPilotAdminEndpointsEnabled,
      executionBlockedByDefault: this.config.realOrderPilotBlockExecutionByDefault,
      allowMagazordRead: this.config.realOrderPilotAllowMagazordRead,
      allowBlingWrite: this.config.realOrderPilotAllowBlingWrite,
      limits: {
        maxOrders: this.config.realOrderPilotMaxOrders,
        maxItems: this.config.realOrderPilotMaxItems,
      },
      requiredChecks: {
        backup: this.config.realOrderPilotRequireBackup,
        blingOAuth: this.config.realOrderPilotRequireBlingOAuth,
        magazordConnection: this.config.realOrderPilotRequireMagazordConnection,
        productMappings: this.config.realOrderPilotRequireProductMappings,
        dryRun: this.config.realOrderPilotRequireDryRun,
        realControlledRun: this.config.realOrderPilotRequireRealControlledRun,
        confirmation: this.config.realOrderPilotRequireConfirmation,
      },
      accountCandidate: account
        ? { accountId: account.id, slug: account.slug, active: account.active }
        : null,
      safeConfigSummary: {
        allowedAccountSlugsConfigured: this.config.realOrderPilotAllowedAccountSlugs.length > 0,
        allowedMagazordOrderIdsConfigured:
          this.config.realOrderPilotAllowedMagazordOrderIds.length > 0,
        allowedSkusConfigured: this.config.realOrderPilotAllowedSkus.length > 0,
      },
      blockers,
      warnings: ['Execution remains blocked until local flags and allowlists are set manually.'],
      nextRecommendedAction:
        'Prepare a manual payload dry-run first; do not enable real write flags until preview is clean.',
    });
  }
}
