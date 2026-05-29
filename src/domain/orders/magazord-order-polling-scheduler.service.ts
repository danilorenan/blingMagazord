import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { IntegrationAccountRepository } from '../accounts/integration-account.repository';
import { MagazordOrderPollingService } from './magazord-order-polling.service';

@Injectable()
export class MagazordOrderPollingSchedulerService implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly config: AppConfigService,
    private readonly accounts: IntegrationAccountRepository,
    private readonly polling: MagazordOrderPollingService,
  ) {}

  onModuleInit(): void {
    if (!this.config.magazordOrderPollingScheduleEnabled) return;
    this.timer = setInterval(() => void this.runScheduled(), this.intervalMs());
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  private async runScheduled(): Promise<void> {
    if (!this.config.magazordOrderPollingEnabled) return;
    const accounts = await this.accounts.findMany({ active: true });
    const allowed = new Set(this.config.magazordOrderPollingAllowedAccountSlugs);
    for (const account of accounts) {
      if (this.config.magazordOrderPollingRequireAccountAllowlist && !allowed.has(account.slug)) {
        continue;
      }
      await this.polling.pollOrdersOnce(account.id, { mode: 'SCHEDULED' }).catch(() => undefined);
    }
  }

  private intervalMs(): number {
    const first = this.config.magazordOrderPollingCron.split(' ')[0] ?? '*/10';
    const minutes = first.startsWith('*/') ? Number(first.slice(2)) : 10;
    return Math.max(Number.isFinite(minutes) ? minutes : 10, 1) * 60_000;
  }
}
