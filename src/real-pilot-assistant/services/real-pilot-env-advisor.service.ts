import { Injectable } from '@nestjs/common';
import { IntegrationAccountService } from '../../domain/accounts/integration-account.service';
import {
  buildAssistantCurls,
  placeholderEnv,
  sanitizeAssistantData,
} from './real-pilot-assistant-safety.service';

@Injectable()
export class RealPilotEnvAdvisorService {
  constructor(private readonly accounts: IntegrationAccountService) {}

  async getAdvice(accountId: string) {
    const account = await this.accounts.getAccountById(accountId);
    return sanitizeAssistantData({
      accountId,
      accountSlug: account.slug,
      doesNotApplyAutomatically: true,
      stage30Recommendation: [
        'Keep REAL_PILOT_ENABLED=false during assisted dry-run.',
        'Keep BLING_REAL_SYNC_ENABLED=false.',
        'Keep MAGAZORD_REAL_SYNC_ENABLED=false.',
        'Run DRY_RUN_ONLY first and review the report.',
      ],
      envPreviewForLater: placeholderEnv(account.slug),
      curlsToRun: buildAssistantCurls(accountId),
      nextRecommendedAction: 'Do not enable real writes until the DRY_RUN_ONLY report is clean.',
    });
  }
}
