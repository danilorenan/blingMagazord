import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { IntegrationAccountRepository } from '../accounts/integration-account.repository';
import { BlingInvoicePollingService } from './bling-invoice-polling.service';

@Injectable()
export class BlingInvoicePollingSchedulerService implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly config: AppConfigService,
    private readonly accounts: IntegrationAccountRepository,
    private readonly polling: BlingInvoicePollingService,
  ) {}

  onModuleInit(): void {
    if (!this.config.blingInvoicePollingScheduleEnabled) return;
    this.timer = setInterval(() => void this.runScheduled(), this.intervalMs());
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  private async runScheduled(): Promise<void> {
    if (!this.config.blingInvoicePollingEnabled) return;
    const accounts = await this.accounts.findMany({ active: true });
    const allowed = new Set(this.config.blingInvoicePollingAllowedAccountSlugs);
    for (const account of accounts) {
      if (this.config.blingInvoicePollingRequireAccountAllowlist && !allowed.has(account.slug)) {
        continue;
      }
      await this.polling.pollInvoicesOnce(account.id, { mode: 'SCHEDULED' }).catch(() => undefined);
    }
  }

  private intervalMs(): number {
    const first = this.config.blingInvoicePollingCron.split(' ')[0] ?? '*/15';
    const minutes = first.startsWith('*/') ? Number(first.slice(2)) : 15;
    return Math.max(Number.isFinite(minutes) ? minutes : 15, 1) * 60_000;
  }
}
