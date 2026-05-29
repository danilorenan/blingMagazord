import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../../config/app-config.service';
import { IntegrationAccountPublicDto } from '../../../domain/accounts/integration-account.dto';
import { IntegrationAccountService } from '../../../domain/accounts/integration-account.service';
import { BlingAuthService } from '../auth/bling-auth.service';
import {
  BlingOAuthNotReadyError,
  BlingRealOperationAccountNotAllowedError,
  BlingRealOperationBlockedError,
  BlingRealReadDisabledError,
  BlingRealSyncDisabledError,
  BlingRealSyncOrderNotAllowedError,
  BlingRealSyncSkuNotAllowedError,
  BlingRealWriteConfirmationRequiredError,
} from './bling-homologation.errors';
import {
  BlingRealOperation,
  BlingRealOperationGuardEntity,
  BlingRealOperationGuardStatus,
  BlingRealWriteConfirmationInput,
  REAL_BLING_WRITE_CONFIRMATION_PHRASE,
} from './bling-homologation.types';

@Injectable()
export class BlingRealOperationGuardService {
  constructor(
    private readonly config: AppConfigService,
    private readonly accounts: IntegrationAccountService,
    private readonly auth: BlingAuthService,
  ) {}

  isRealReadEnabled(): boolean {
    return this.config.blingRealReadEnabled;
  }

  isRealSyncEnabled(): boolean {
    return this.config.blingRealSyncEnabled;
  }

  isAccountAllowed(account: IntegrationAccountPublicDto): boolean {
    return this.config.blingRealAllowedAccountSlugs.includes(account.slug);
  }

  isOrderAllowed(magazordOrderId?: string, externalReference?: string): boolean {
    const orderAllowed = magazordOrderId
      ? this.config.blingRealAllowedOrderIds.includes(magazordOrderId)
      : false;
    const referenceAllowed = externalReference
      ? this.config.blingRealAllowedOrderReferences.includes(externalReference)
      : false;
    return orderAllowed || referenceAllowed;
  }

  isSkuAllowed(sku?: string): boolean {
    if (!sku) return true;
    return this.config.blingRealAllowedSkus.includes(sku);
  }

  validateConfirmation(input: BlingRealWriteConfirmationInput): void {
    if (!this.config.blingRealSyncRequireConfirmation) return;
    if (
      !input.confirmRealBlingWrite ||
      input.confirmationPhrase !== REAL_BLING_WRITE_CONFIRMATION_PHRASE
    ) {
      throw new BlingRealWriteConfirmationRequiredError();
    }
  }

  async assertRealReadAllowed(accountId: string, operation: string): Promise<void> {
    const account = await this.accounts.getAccountById(accountId);
    const oauthStatus = await this.auth.getAuthStatus(accountId);

    if (!this.isRealReadEnabled()) throw new BlingRealReadDisabledError();
    if (!account.active || !this.isAccountAllowed(account)) {
      throw new BlingRealOperationAccountNotAllowedError(account.slug);
    }
    if (!oauthStatus.authorized) throw new BlingOAuthNotReadyError();
    void operation;
  }

  async assertRealWriteAllowed(
    accountId: string,
    input: BlingRealWriteConfirmationInput & BlingRealOperationGuardEntity,
  ): Promise<void> {
    const account = await this.accounts.getAccountById(accountId);
    const oauthStatus = await this.auth.getAuthStatus(accountId);

    if (!this.isRealSyncEnabled()) throw new BlingRealSyncDisabledError();
    if (!account.active || !this.isAccountAllowed(account)) {
      throw new BlingRealOperationAccountNotAllowedError(account.slug);
    }
    if (!this.isOrderAllowed(input.magazordOrderId, input.orderReference)) {
      throw new BlingRealSyncOrderNotAllowedError(input.magazordOrderId);
    }
    if (!this.isSkuAllowed(input.sku)) throw new BlingRealSyncSkuNotAllowedError(input.sku);
    this.validateConfirmation(input);
    if (!oauthStatus.authorized) throw new BlingOAuthNotReadyError();
  }

  async getGuardStatus(
    accountId?: string,
    entity: BlingRealOperationGuardEntity & { operation?: BlingRealOperation } = {},
  ): Promise<BlingRealOperationGuardStatus> {
    const blockers: string[] = [];
    const warnings: string[] = [];
    let account: IntegrationAccountPublicDto | undefined;
    let accountActive: boolean | undefined;
    let oauthReady: boolean | undefined;
    let accountAllowed = false;

    if (accountId) {
      account = await this.accounts.getAccountById(accountId);
      const oauthStatus = await this.auth.getAuthStatus(accountId);
      accountActive = account.active;
      oauthReady = oauthStatus.authorized;
      accountAllowed = this.isAccountAllowed(account);
      if (!account.active) blockers.push('ACCOUNT_INACTIVE');
      if (!oauthStatus.authorized) blockers.push('BLING_OAUTH_NOT_READY');
    }

    const orderAllowed = this.isOrderAllowed(entity.magazordOrderId, entity.orderReference);
    const skuAllowed = this.isSkuAllowed(entity.sku);
    if (entity.operation === 'READ' && !this.isRealReadEnabled()) {
      blockers.push('BLING_REAL_READ_DISABLED');
    }
    if (entity.operation === 'WRITE' && !this.isRealSyncEnabled()) {
      blockers.push('BLING_REAL_SYNC_DISABLED');
    }
    if (account && !accountAllowed) blockers.push('ACCOUNT_NOT_ALLOWLISTED');
    if (entity.operation === 'WRITE' && !orderAllowed) blockers.push('ORDER_NOT_ALLOWLISTED');
    if (entity.sku && !skuAllowed) blockers.push('SKU_NOT_ALLOWLISTED');
    if (entity.operation === 'WRITE' && this.config.blingRealSyncRequireConfirmation) {
      blockers.push('CONFIRMATION_REQUIRED');
    }
    if (this.config.blingRealAllowedAccountSlugs.length === 0)
      warnings.push('NO_ACCOUNTS_ALLOWLISTED');
    if (
      this.config.blingRealAllowedOrderIds.length === 0 &&
      this.config.blingRealAllowedOrderReferences.length === 0
    ) {
      warnings.push('NO_ORDERS_ALLOWLISTED');
    }

    return {
      accountId,
      operation: entity.operation,
      realReadEnabled: this.isRealReadEnabled(),
      realSyncEnabled: this.isRealSyncEnabled(),
      homologationMode: this.config.blingHomologationMode,
      reportsEnabled: this.config.blingHomologationReportsEnabled,
      requiresConfirmation: this.config.blingRealSyncRequireConfirmation,
      allowedAccountSlugs: this.config.blingRealAllowedAccountSlugs,
      allowedOrderIds: this.config.blingRealAllowedOrderIds,
      allowedOrderReferences: this.config.blingRealAllowedOrderReferences,
      allowedSkus: this.config.blingRealAllowedSkus,
      accountAllowed,
      accountActive,
      oauthReady,
      orderAllowed,
      skuAllowed,
      blocked: blockers.length > 0,
      blockers,
      warnings,
    };
  }

  throwIfBlocked(status: BlingRealOperationGuardStatus): void {
    if (status.blocked) throw new BlingRealOperationBlockedError(status.blockers);
  }
}
