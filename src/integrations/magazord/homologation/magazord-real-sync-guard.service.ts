import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../../config/app-config.service';
import { IntegrationAccountPublicDto } from '../../../domain/accounts/integration-account.dto';
import { IntegrationAccountService } from '../../../domain/accounts/integration-account.service';
import {
  MagazordHomologationNotReadyError,
  MagazordRealSyncAccountNotAllowedError,
  MagazordRealSyncDisabledError,
  MagazordRealSyncSkuNotAllowedError,
  MagazordRealWriteConfirmationRequiredError,
} from './magazord-homologation.errors';
import {
  MagazordRealSyncGuardStatus,
  MagazordRealWriteConfirmationInput,
  REAL_MAGAZORD_WRITE_CONFIRMATION_PHRASE,
} from './magazord-homologation.types';

@Injectable()
export class MagazordRealSyncGuardService {
  constructor(
    private readonly config: AppConfigService,
    private readonly accounts: IntegrationAccountService,
  ) {}

  isRealSyncEnabled(): boolean {
    return this.config.magazordRealSyncEnabled;
  }

  isSkuAllowed(sku: string): boolean {
    return this.config.magazordRealSyncAllowedSkus.includes(sku);
  }

  isAccountAllowed(account: IntegrationAccountPublicDto): boolean {
    return this.config.magazordRealSyncAllowedAccountSlugs.includes(account.slug);
  }

  validateConfirmation(input: MagazordRealWriteConfirmationInput): void {
    if (!this.config.magazordRealSyncRequireConfirmation) return;
    if (
      !input.confirmRealMagazordWrite ||
      input.confirmationPhrase !== REAL_MAGAZORD_WRITE_CONFIRMATION_PHRASE
    ) {
      throw new MagazordRealWriteConfirmationRequiredError();
    }
  }

  async assertRealSyncAllowed(
    accountId: string,
    sku: string,
    input: MagazordRealWriteConfirmationInput,
  ): Promise<void> {
    const account = await this.accounts.getAccountById(accountId);
    const readiness = await this.accounts.validateAccountReadiness(accountId);

    if (!this.isRealSyncEnabled()) throw new MagazordRealSyncDisabledError();
    if (!this.isSkuAllowed(sku)) throw new MagazordRealSyncSkuNotAllowedError(sku);
    if (!this.isAccountAllowed(account)) {
      throw new MagazordRealSyncAccountNotAllowedError(account.slug);
    }
    this.validateConfirmation(input);
    if (!account.active || !readiness.readyForMagazordApi) {
      throw new MagazordHomologationNotReadyError([
        ...(!account.active ? ['ACCOUNT_INACTIVE'] : []),
        ...(!readiness.readyForMagazordApi ? ['MAGAZORD_ACCOUNT_NOT_READY'] : []),
      ]);
    }
  }

  async getGuardStatus(accountId?: string, sku?: string): Promise<MagazordRealSyncGuardStatus> {
    const blockers: string[] = [];
    const warnings: string[] = [];
    let account: IntegrationAccountPublicDto | undefined;
    let accountActive: boolean | undefined;
    let magazordReady: boolean | undefined;
    let accountAllowed = false;

    if (accountId) {
      account = await this.accounts.getAccountById(accountId);
      const readiness = await this.accounts.validateAccountReadiness(accountId);
      accountActive = account.active;
      magazordReady = readiness.readyForMagazordApi;
      accountAllowed = this.isAccountAllowed(account);
      if (!account.active) blockers.push('ACCOUNT_INACTIVE');
      if (!readiness.readyForMagazordApi) blockers.push('MAGAZORD_ACCOUNT_NOT_READY');
      warnings.push(...readiness.warnings);
    }

    const realSyncEnabled = this.isRealSyncEnabled();
    const skuAllowed = sku ? this.isSkuAllowed(sku) : false;
    const allowedSkus = this.config.magazordRealSyncAllowedSkus;
    const allowedAccountSlugs = this.config.magazordRealSyncAllowedAccountSlugs;

    if (!realSyncEnabled) blockers.push('REAL_SYNC_DISABLED');
    if (sku && !skuAllowed) blockers.push('SKU_NOT_ALLOWLISTED_FOR_REAL_SYNC');
    if (account && !accountAllowed) blockers.push('ACCOUNT_NOT_ALLOWLISTED_FOR_REAL_SYNC');
    if (this.config.magazordRealSyncRequireConfirmation) blockers.push('CONFIRMATION_REQUIRED');
    if (allowedSkus.length === 0) warnings.push('NO_SKUS_ALLOWLISTED');
    if (allowedAccountSlugs.length === 0) warnings.push('NO_ACCOUNTS_ALLOWLISTED');

    return {
      accountId,
      sku,
      realSyncEnabled,
      homologationMode: this.config.magazordHomologationMode,
      reportsEnabled: this.config.magazordHomologationReportsEnabled,
      requiresConfirmation: this.config.magazordRealSyncRequireConfirmation,
      allowedSkus,
      allowedAccountSlugs,
      skuAllowed,
      accountAllowed,
      accountActive,
      magazordReady,
      blocked: blockers.length > 0,
      blockers,
      warnings,
    };
  }
}
