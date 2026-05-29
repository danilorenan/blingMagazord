import { Injectable } from '@nestjs/common';
import { IntegrationAccountService } from '../../domain/accounts/integration-account.service';
import { buildAssistantCurls, sanitizeAssistantData } from './real-pilot-assistant-safety.service';

@Injectable()
export class RealPilotOperatorGuideService {
  constructor(private readonly accounts: IntegrationAccountService) {}

  async getGuide(accountId: string) {
    const account = await this.accounts.getAccountById(accountId);
    return sanitizeAssistantData({
      accountId,
      accountSlug: account.slug,
      mode: 'DRY_RUN_ONLY',
      steps: [
        'Check status.',
        'Run setup-preview with SKU_PILOTO and MAGAZORD_ORDER_ID_PILOTO.',
        'Create DRY_RUN_ONLY PilotRun.',
        'Run dry sequence.',
        'Review blockers and warnings.',
        'Generate ready-for-real-controlled report.',
        'Abort if payload/readiness is not clean.',
      ],
      stopWhen: [
        'Any response includes blockers.',
        'Any payload looks unexpected.',
        'Any secret/XML appears in a response.',
        'Any step attempts real execution.',
      ],
      neverDo: [
        'Never paste tokens or secrets into chat.',
        'Never enable real flags from this assistant.',
        'Never run sync in mass.',
      ],
      abort: 'POST /admin/real-pilot/runs/{pilotRunId}/abort',
      report: 'GET /admin/real-pilot/runs/{pilotRunId}/report',
      curls: buildAssistantCurls(accountId),
      nextRecommendedAction: 'Start with setup-preview and keep all real flags disabled.',
    });
  }
}
