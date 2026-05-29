import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { DatabaseService } from '../../database/database.service';
import { FirstRealOrderSafetyService } from './first-real-order-safety.service';

@Injectable()
export class FirstRealOrderWizardStatusService {
  constructor(
    private readonly config: AppConfigService,
    private readonly db: DatabaseService,
    private readonly safety: FirstRealOrderSafetyService,
  ) {}

  async getStatus() {
    const account = await this.db.integrationAccount.findFirst({
      where: { active: true },
      orderBy: { createdAt: 'desc' },
    });
    const blockers = [
      ...(!this.config.firstRealOrderWizardEnabled ? ['FIRST_REAL_ORDER_WIZARD_DISABLED'] : []),
      ...(this.config.firstRealOrderWizardBlockRealExecutionByDefault
        ? ['FIRST_REAL_ORDER_WIZARD_BLOCK_REAL_EXECUTION_BY_DEFAULT']
        : []),
    ];
    return this.safety.sanitizeOutput({
      enabled: this.config.firstRealOrderWizardEnabled,
      realExecutionBlockedByDefault: this.config.firstRealOrderWizardBlockRealExecutionByDefault,
      limits: {
        maxOrders: this.config.firstRealOrderWizardMaxOrders,
        maxItems: this.config.firstRealOrderWizardMaxItems,
      },
      requiredChecks: {
        backup: this.config.firstRealOrderWizardRequireBackup,
        blingOAuth: this.config.firstRealOrderWizardRequireBlingOAuth,
        magazordConnection: this.config.firstRealOrderWizardRequireMagazordConnection,
        skuMapping: this.config.firstRealOrderWizardRequireSkuMapping,
        dryRun: this.config.firstRealOrderWizardRequireDryRun,
        realControlled: this.config.firstRealOrderWizardRequireRealControlled,
        manualVerify: this.config.firstRealOrderWizardRequireManualVerify,
      },
      featureFlags: {
        realOrderPilotEnabled: this.config.realOrderPilotEnabled,
        realOrderPilotAllowBlingWrite: this.config.realOrderPilotAllowBlingWrite,
        realControlledEnabled: this.config.realControlledEnabled,
        blingRealSyncEnabled: this.config.blingRealSyncEnabled,
      },
      accountCandidate: account
        ? { accountId: account.id, slug: account.slug, active: account.active }
        : null,
      blockers,
      warnings: [
        'Wizard read/checklist endpoints are safe; real execution stays blocked by default.',
      ],
      nextRecommendedAction:
        'Create a session for exactly one Magazord order and use MANUAL_PAYLOAD unless protected read is enabled locally.',
    });
  }
}
