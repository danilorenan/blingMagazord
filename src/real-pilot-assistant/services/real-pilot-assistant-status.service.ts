import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { IntegrationAccountService } from '../../domain/accounts/integration-account.service';
import { RealPilotSetupPreviewService } from './real-pilot-setup-preview.service';
import { sanitizeAssistantData } from './real-pilot-assistant-safety.service';

@Injectable()
export class RealPilotAssistantStatusService {
  constructor(
    private readonly config: AppConfigService,
    private readonly accounts: IntegrationAccountService,
    private readonly setup: RealPilotSetupPreviewService,
  ) {}

  async getStatus() {
    const warnings: string[] = [];
    const blockers = [
      ...(!this.config.realPilotAssistantEnabled ? ['REAL_PILOT_ASSISTANT_DISABLED'] : []),
      ...(!this.config.realPilotAssistantBlockRealExecution
        ? ['REAL_EXECUTION_BLOCK_NOT_ENABLED']
        : []),
    ];
    let accountCandidate: unknown = null;
    try {
      const account = await this.accounts.getAccountBySlug(
        this.config.realPilotAssistantDefaultAccountSlug,
      );
      const preview = await this.setup.preview({
        accountId: account.id,
        mode: 'DRY_RUN_ONLY',
        allowedSkus: ['SKU_PILOTO'],
        allowedMagazordOrderIds: ['MAGAZORD_ORDER_ID_PILOTO'],
        allowedBlingInvoiceIds: ['BLING_INVOICE_ID_PILOTO'],
        allowedAccessKeys: ['ACCESS_KEY_PILOTO'],
      });
      accountCandidate = {
        accountId: account.id,
        slug: account.slug,
        active: account.active,
        previewReady: (preview as { ready?: boolean }).ready,
        blockers: (preview as { blockers?: string[] }).blockers ?? [],
        warnings: (preview as { warnings?: string[] }).warnings ?? [],
      };
    } catch {
      warnings.push('DEFAULT_ACCOUNT_CANDIDATE_NOT_READY');
    }
    return sanitizeAssistantData({
      enabled: this.config.realPilotAssistantEnabled,
      assistantMode: 'DRY_RUN_ONLY_ASSISTED',
      realExecutionBlocked: true,
      canCreateDryRunRuns: this.config.realPilotAssistantAllowCreateDryRunRuns,
      canExecuteDryRunSteps: this.config.realPilotAssistantAllowExecuteDryRunSteps,
      accountCandidate,
      safeConfigSummary: {
        defaultAccountSlug: this.config.realPilotAssistantDefaultAccountSlug,
        maxSkus: this.config.realPilotAssistantMaxSkus,
        maxOrders: this.config.realPilotAssistantMaxOrders,
        maxInvoices: this.config.realPilotAssistantMaxInvoices,
      },
      blockers,
      warnings,
      nextRecommendedAction:
        blockers.length === 0
          ? 'Run setup-preview with pilot placeholders.'
          : 'Fix assistant blockers.',
    });
  }
}
