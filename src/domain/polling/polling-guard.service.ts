import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { IntegrationAccountRepository } from '../accounts/integration-account.repository';
import {
  PollingAccountNotAllowedError,
  PollingDisabledError,
  PollingScheduleDisabledError,
} from './polling.errors';
import { PollingMode } from './polling.types';

@Injectable()
export class MagazordOrderPollingGuardService {
  constructor(
    private readonly config: AppConfigService,
    private readonly accounts: IntegrationAccountRepository,
  ) {}

  async assertPollingAllowed(accountId: string, mode: PollingMode): Promise<void> {
    if (!this.isPollingEnabled()) throw new PollingDisabledError();
    if (mode === 'SCHEDULED' && !this.isScheduleEnabled()) throw new PollingScheduleDisabledError();

    const account = await this.accounts.findById(accountId);
    if (!account?.active || !this.isAccountAllowed(account.slug)) {
      throw new PollingAccountNotAllowedError();
    }
  }

  async getPollingGuardStatus(accountId: string) {
    const account = await this.accounts.findById(accountId);
    const accountAllowed = account ? this.isAccountAllowed(account.slug) : false;
    const blockers: string[] = [];
    if (!this.isPollingEnabled()) blockers.push('MAGAZORD_ORDER_POLLING_DISABLED');
    if (!account?.active) blockers.push('ACCOUNT_INACTIVE_OR_NOT_FOUND');
    if (!accountAllowed) blockers.push('ACCOUNT_NOT_ALLOWLISTED');

    return {
      accountId,
      pollingEnabled: this.isPollingEnabled(),
      scheduleEnabled: this.isScheduleEnabled(),
      requireAccountAllowlist: this.config.magazordOrderPollingRequireAccountAllowlist,
      allowedAccountSlugs: this.config.magazordOrderPollingAllowedAccountSlugs,
      accountAllowed,
      blockers,
    };
  }

  isPollingEnabled(): boolean {
    return this.config.magazordOrderPollingEnabled;
  }

  isScheduleEnabled(): boolean {
    return this.config.magazordOrderPollingScheduleEnabled;
  }

  isAccountAllowed(slug: string): boolean {
    if (!this.config.magazordOrderPollingRequireAccountAllowlist) return true;
    return this.config.magazordOrderPollingAllowedAccountSlugs.includes(slug);
  }
}
