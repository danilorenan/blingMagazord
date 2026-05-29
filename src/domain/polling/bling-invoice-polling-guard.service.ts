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
export class BlingInvoicePollingGuardService {
  constructor(
    private readonly config: AppConfigService,
    private readonly accounts: IntegrationAccountRepository,
  ) {}

  async assertPollingAllowed(accountId: string, mode: PollingMode): Promise<void> {
    if (!this.isPollingEnabled()) {
      throw new PollingDisabledError(
        'Bling invoice polling is disabled',
        'BLING_INVOICE_POLLING_DISABLED',
      );
    }
    if (mode === 'SCHEDULED' && !this.isScheduleEnabled()) {
      throw new PollingScheduleDisabledError(
        'Bling invoice polling schedule is disabled',
        'BLING_INVOICE_POLLING_SCHEDULE_DISABLED',
      );
    }

    const account = await this.accounts.findById(accountId);
    if (!account?.active || !this.isAccountAllowed(account.slug)) {
      throw new PollingAccountNotAllowedError(
        'Integration account is not allowed for Bling invoice polling',
        'BLING_INVOICE_POLLING_ACCOUNT_NOT_ALLOWED',
      );
    }
  }

  async getPollingGuardStatus(accountId: string) {
    const account = await this.accounts.findById(accountId);
    const accountAllowed = account ? this.isAccountAllowed(account.slug) : false;
    const blockers: string[] = [];
    if (!this.isPollingEnabled()) blockers.push('BLING_INVOICE_POLLING_DISABLED');
    if (!account?.active) blockers.push('ACCOUNT_INACTIVE_OR_NOT_FOUND');
    if (!accountAllowed) blockers.push('ACCOUNT_NOT_ALLOWLISTED');

    return {
      accountId,
      pollingEnabled: this.isPollingEnabled(),
      scheduleEnabled: this.isScheduleEnabled(),
      requireAccountAllowlist: this.config.blingInvoicePollingRequireAccountAllowlist,
      allowedAccountSlugs: this.config.blingInvoicePollingAllowedAccountSlugs,
      accountAllowed,
      blockers,
    };
  }

  isPollingEnabled(): boolean {
    return this.config.blingInvoicePollingEnabled;
  }

  isScheduleEnabled(): boolean {
    return this.config.blingInvoicePollingScheduleEnabled;
  }

  isAccountAllowed(slug: string): boolean {
    if (!this.config.blingInvoicePollingRequireAccountAllowlist) return true;
    return this.config.blingInvoicePollingAllowedAccountSlugs.includes(slug);
  }
}
