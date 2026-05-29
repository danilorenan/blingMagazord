import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { FirstRealOrderPrepStatusService } from '../../first-real-order-prep/services/first-real-order-prep-status.service';
import { FirstRealOrderOperationSafetyService } from './first-real-order-operation-safety.service';

@Injectable()
export class FirstRealOrderOperationStatusService {
  constructor(
    private readonly config: AppConfigService,
    private readonly prepStatus: FirstRealOrderPrepStatusService,
    private readonly safety: FirstRealOrderOperationSafetyService,
  ) {}

  async getStatus() {
    const prep = await this.prepStatus.getStatus();
    const blockers: string[] = [];
    const warnings: string[] = ['BLING_WRITE_BLOCKED_BY_DESIGN'];
    if (!this.config.firstRealOrderOperationEnabled)
      blockers.push('FIRST_REAL_ORDER_OPERATION_DISABLED');
    if (!this.config.firstRealOrderPrepEnabled) blockers.push('FIRST_REAL_ORDER_PREP_DISABLED');
    if (!this.config.firstRealOrderPrepAllowMagazordRead) warnings.push('MAGAZORD_READ_DISABLED');
    if (!this.config.firstRealOrderOperationBlockBlingWrite)
      blockers.push('BLING_WRITE_NOT_BLOCKED');
    if (!this.config.firstRealOrderPrepBlockBlingWrite)
      blockers.push('PREP_BLING_WRITE_NOT_BLOCKED');

    return this.safety.sanitizeOutput({
      enabled: this.config.firstRealOrderOperationEnabled,
      blockBlingWrite: true,
      accountCandidate: (prep as { accountCandidate?: unknown }).accountCandidate,
      prepStatus: prep,
      limits: {
        maxOrders: this.config.firstRealOrderOperationMaxOrders,
        maxItems: this.config.firstRealOrderOperationMaxItems,
      },
      requiredChecks: {
        prep: this.config.firstRealOrderOperationRequirePrep,
        readPreview: this.config.firstRealOrderOperationRequireReadPreview,
        skuAnalysis: this.config.firstRealOrderOperationRequireSkuAnalysis,
        mappingReady: this.config.firstRealOrderOperationRequireMappingReady,
        dryRun: this.config.firstRealOrderOperationRequireDryRun,
      },
      requiredEnvs: [
        'FIRST_REAL_ORDER_OPERATION_ENABLED=true',
        'FIRST_REAL_ORDER_PREP_ALLOW_MAGAZORD_READ=true',
        'FIRST_REAL_ORDER_PREP_ALLOWED_ACCOUNT_SLUGS=loja-real-oauth',
        'FIRST_REAL_ORDER_PREP_ALLOWED_MAGAZORD_ORDER_IDS=MAGAZORD_ORDER_ID_PILOTO',
        'FIRST_REAL_ORDER_PREP_ALLOWED_SKUS=SKU_PILOTO',
      ],
      envsThatMustRemainOff: [
        'BLING_REAL_SYNC_ENABLED=false',
        'REAL_ORDER_PILOT_ALLOW_BLING_WRITE=false',
        'REAL_CONTROLLED_ENABLEMENT_ENABLED=false',
      ],
      blockers,
      warnings,
      nextRecommendedAction:
        blockers.length > 0
          ? 'Enable only the safe read/prep envs locally, then use plan and read-and-analyze.'
          : 'Use read-and-analyze for one explicit Magazord order id.',
    });
  }
}
