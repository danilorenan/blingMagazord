import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { IntegrationAccountService } from '../../domain/accounts/integration-account.service';
import { BackupReadinessService } from '../../production-readiness/services/backup-readiness.service';
import {
  RealPilotConfirmationRequiredError,
  RealPilotDisabledError,
  RealPilotDryRunRequiredError,
  RealPilotGuardBlockedError,
} from '../real-pilot.errors';
import { RealPilotConfirmationInput, RealPilotGuardStatus } from '../real-pilot.types';

@Injectable()
export class RealPilotGuardService {
  constructor(
    private readonly config: AppConfigService,
    private readonly accounts: IntegrationAccountService,
    private readonly backups: BackupReadinessService,
  ) {}

  assertPilotEnabled(): void {
    if (!this.config.realPilotEnabled) {
      throw new RealPilotDisabledError();
    }
  }

  async assertAccountAllowed(accountId: string): Promise<void> {
    const account = await this.accounts.getAccountById(accountId);
    if (
      this.config.realPilotRequireAccountAllowlist &&
      !this.config.realPilotAllowedAccountSlugs.includes(account.slug)
    ) {
      throw new RealPilotGuardBlockedError(['ACCOUNT_NOT_ALLOWLISTED']);
    }
  }

  assertSkuAllowed(sku: string): void {
    if (
      this.config.realPilotAllowedSkus.length > 0 &&
      !this.config.realPilotAllowedSkus.includes(sku)
    ) {
      throw new RealPilotGuardBlockedError(['SKU_NOT_ALLOWLISTED']);
    }
  }

  assertMagazordOrderAllowed(magazordOrderId: string): void {
    if (
      this.config.realPilotAllowedMagazordOrderIds.length > 0 &&
      !this.config.realPilotAllowedMagazordOrderIds.includes(magazordOrderId)
    ) {
      throw new RealPilotGuardBlockedError(['MAGAZORD_ORDER_NOT_ALLOWLISTED']);
    }
  }

  assertBlingInvoiceAllowed(blingInvoiceId: string): void {
    if (
      this.config.realPilotAllowedBlingInvoiceIds.length > 0 &&
      !this.config.realPilotAllowedBlingInvoiceIds.includes(blingInvoiceId)
    ) {
      throw new RealPilotGuardBlockedError(['BLING_INVOICE_NOT_ALLOWLISTED']);
    }
  }

  assertAccessKeyAllowed(accessKey: string): void {
    if (
      this.config.realPilotAllowedAccessKeys.length > 0 &&
      !this.config.realPilotAllowedAccessKeys.includes(accessKey)
    ) {
      throw new RealPilotGuardBlockedError(['ACCESS_KEY_NOT_ALLOWLISTED']);
    }
  }

  assertConfirmation(input: RealPilotConfirmationInput): void {
    if (!this.config.realPilotRequireStepConfirmation) return;
    if (
      input.confirmRealPilot !== true ||
      input.confirmationPhrase !== this.config.realPilotConfirmationPhrase
    ) {
      throw new RealPilotConfirmationRequiredError();
    }
  }

  async assertRecentBackup(): Promise<void> {
    if (!this.config.realPilotRequireRecentBackup) return;
    const status = await this.backups.getStatus();
    if (
      status.blockers.length > 0 ||
      status.lastBackupAgeHours == null ||
      status.lastBackupAgeHours > this.config.realPilotMaxBackupAgeHours
    ) {
      throw new RealPilotGuardBlockedError(['RECENT_BACKUP_REQUIRED']);
    }
  }

  assertDryRunCompleted(passed: boolean): void {
    if (this.config.realPilotRequireDryRunBeforeWrite && !passed) {
      throw new RealPilotDryRunRequiredError();
    }
  }

  async getPilotGuardStatus(accountId?: string): Promise<RealPilotGuardStatus> {
    const blockers: string[] = [];
    const warnings: string[] = [];
    let accountAllowed = !this.config.realPilotRequireAccountAllowlist;
    if (!this.config.realPilotEnabled) blockers.push('REAL_PILOT_DISABLED');
    if (this.config.realPilotRequireAdminAuth && !this.config.adminAuthEnabled) {
      warnings.push('ADMIN_AUTH_DISABLED');
    }
    if (accountId) {
      const account = await this.accounts.getAccountById(accountId);
      accountAllowed =
        !this.config.realPilotRequireAccountAllowlist ||
        this.config.realPilotAllowedAccountSlugs.includes(account.slug);
      if (!accountAllowed) blockers.push('ACCOUNT_NOT_ALLOWLISTED');
    }
    return {
      enabled: this.config.realPilotEnabled,
      adminEndpointsEnabled: this.config.realPilotAdminEndpointsEnabled,
      requireAdminAuth: this.config.realPilotRequireAdminAuth,
      accountAllowed,
      blockers,
      warnings,
      limits: {
        maxProducts: this.config.realPilotMaxProducts,
        maxOrders: this.config.realPilotMaxOrders,
        maxInvoices: this.config.realPilotMaxInvoices,
        maxFiscalEvents: this.config.realPilotMaxFiscalEvents,
      },
      realOperations: {
        magazordWriteAllowed: this.config.realPilotAllowRealMagazordWrite,
        blingWriteAllowed: this.config.realPilotAllowRealBlingWrite,
        blingReadAllowed: this.config.realPilotAllowRealBlingRead,
        magazordReadAllowed: this.config.realPilotAllowRealMagazordRead,
      },
    };
  }
}
