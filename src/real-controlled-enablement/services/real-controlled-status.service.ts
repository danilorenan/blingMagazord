import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { RealControlledSafetyService } from './real-controlled-safety.service';

@Injectable()
export class RealControlledStatusService {
  constructor(
    private readonly config: AppConfigService,
    private readonly safety: RealControlledSafetyService,
  ) {}

  getStatus() {
    return this.safety.sanitizeOutput({
      enabled: this.config.realControlledEnabled,
      adminEndpointsEnabled: this.config.realControlledAdminEndpointsEnabled,
      executionBlockedByDefault: true,
      maxLimits: {
        skus: this.config.realControlledMaxSkus,
        orders: this.config.realControlledMaxOrders,
        invoices: this.config.realControlledMaxInvoices,
        fiscalEvents: this.config.realControlledMaxFiscalEvents,
      },
      requiredChecks: {
        existingDryRun: this.config.realControlledRequireExistingDryRun,
        promotionPreview: this.config.realControlledRequirePromotionPreview,
        backup: this.config.realControlledRequireBackup,
        productionReadiness: this.config.realControlledRequireProductionReadiness,
        observability: this.config.realControlledRequireObservability,
        reconciliation: this.config.realControlledRequireReconciliation,
        accountAllowlist: this.config.realControlledRequireAccountAllowlist,
        entityAllowlist: this.config.realControlledRequireEntityAllowlist,
        confirmation: this.config.realControlledRequireConfirmation,
      },
      categoryBlocks: {
        catalog: this.config.realControlledBlockCatalogRealSyncByDefault,
        orders: this.config.realControlledBlockOrderRealSyncByDefault,
        invoices: this.config.realControlledBlockInvoiceRealSyncByDefault,
        fiscalEvents: this.config.realControlledBlockFiscalEventRealSyncByDefault,
      },
      blockers: this.config.realControlledEnabled ? [] : ['REAL_CONTROLLED_ENABLEMENT_DISABLED'],
      warnings: [
        'Promotion preview and checklist are safe/read-only.',
        'Promotion and execute-real are blocked unless enablement is explicitly configured.',
      ],
      nextRecommendedAction: 'Run promotion-preview against a completed DRY_RUN_ONLY PilotRun.',
    });
  }
}
