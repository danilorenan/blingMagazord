import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { DatabaseService } from '../../database/database.service';
import { ObservabilityAccountNotFoundError } from '../observability.errors';
import { HomologationReadiness } from '../observability.types';
import { chooseNextAction } from './observability-safety';
import { QueueObservabilityService } from './queue-observability.service';

@Injectable()
export class HomologationReadinessObservabilityService {
  constructor(
    private readonly config: AppConfigService,
    private readonly database: DatabaseService,
    private readonly queues: QueueObservabilityService,
  ) {}

  async getRealOperationReadiness(accountId: string): Promise<HomologationReadiness> {
    const account = await this.database.integrationAccount.findUnique({
      where: { id: accountId },
      select: {
        id: true,
        active: true,
        blingAccessTokenEncrypted: true,
        blingRefreshTokenEncrypted: true,
        blingTokenExpiresAt: true,
        magazordBaseUrl: true,
        magazordApiTokenEncrypted: true,
        magazordApiSecretEncrypted: true,
      },
    });

    if (!account) {
      throw new ObservabilityAccountNotFoundError(accountId);
    }

    const queues = await this.queues.getQueuesStatus();
    const criticalQueueErrors = queues.filter((queue) => queue.failed > 0).length;
    const checklist = [
      {
        code: 'ACCOUNT_ACTIVE',
        ready: account.active,
        message: account.active ? 'Account is active' : 'Account is inactive',
      },
      {
        code: 'ADMIN_AUTH_ENABLED',
        ready: this.config.adminAuthEnabled,
        message: this.config.adminAuthEnabled ? 'Admin auth is enabled' : 'Admin auth is disabled',
      },
      {
        code: 'BLING_OAUTH_READY',
        ready: Boolean(account.blingAccessTokenEncrypted && account.blingRefreshTokenEncrypted),
        message: 'Bling OAuth encrypted token fields are present locally',
      },
      {
        code: 'MAGAZORD_CONFIG_READY',
        ready: Boolean(
          account.magazordBaseUrl &&
          (account.magazordApiTokenEncrypted ?? account.magazordApiSecretEncrypted),
        ),
        message: 'Magazord credential fields are present locally',
      },
      {
        code: 'QUEUES_HEALTHY',
        ready: criticalQueueErrors === 0,
        message:
          criticalQueueErrors === 0
            ? 'No failed jobs are visible in queue counters'
            : `${String(criticalQueueErrors)} queue(s) have failed jobs`,
      },
    ];

    const warnings = checklist.filter((item) => !item.ready).map((item) => item.code);
    const blockers = checklist
      .filter((item) => !item.ready && ['ACCOUNT_ACTIVE', 'BLING_OAUTH_READY'].includes(item.code))
      .map((item) => item.code);

    return {
      accountId,
      ready: blockers.length === 0,
      checklist,
      warnings,
      blockers,
      nextRecommendedAction: chooseNextAction(blockers, warnings),
    };
  }
}
