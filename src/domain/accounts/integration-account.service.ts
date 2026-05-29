import { Injectable } from '@nestjs/common';
import { IntegrationAccount } from '@prisma/client';
import { ConflictDomainError, NotFoundDomainError } from '../../common/errors/domain-errors';
import { toOptionalPrismaJson } from '../../database/prisma-json';
import { CryptoService } from '../../security/crypto.service';
import { EncryptedSecret } from '../../security/types';
import {
  IntegrationAccountCredentials,
  IntegrationAccountPublicDto,
  IntegrationAccountReadiness,
  toIntegrationAccountPublicDto,
} from './integration-account.dto';
import {
  CreateIntegrationAccountInput,
  UpdateIntegrationAccountInput,
} from './integration-account.schemas';
import { IntegrationAccountRepository } from './integration-account.repository';
import { assertValidSlug, generateSlug } from './slug.util';

@Injectable()
export class IntegrationAccountService {
  constructor(
    private readonly repository: IntegrationAccountRepository,
    private readonly crypto: CryptoService,
  ) {}

  async createAccount(input: CreateIntegrationAccountInput): Promise<IntegrationAccountPublicDto> {
    const slug = input.slug ?? generateSlug(input.name);
    assertValidSlug(slug);
    await this.ensureSlugAvailable(slug);

    const account = await this.repository.create({
      name: input.name,
      slug,
      active: input.active ?? true,
      blingClientIdEncrypted: this.encryptSecretAsString(input.blingClientId),
      blingClientSecretEncrypted: this.encryptSecretAsString(input.blingClientSecret),
      blingAccessTokenEncrypted: this.encryptSecretAsString(input.blingAccessToken),
      blingRefreshTokenEncrypted: this.encryptSecretAsString(input.blingRefreshToken),
      blingTokenExpiresAt: input.blingTokenExpiresAt,
      magazordBaseUrl: input.magazordBaseUrl,
      magazordApiTokenEncrypted: this.encryptSecretAsString(input.magazordApiToken),
      magazordApiSecretEncrypted: this.encryptSecretAsString(input.magazordApiSecret),
      magazordAuthStrategy: input.magazordAuthStrategy,
      settings: toOptionalPrismaJson(input.settings),
    });

    return toIntegrationAccountPublicDto(account);
  }

  async updateAccount(
    id: string,
    input: UpdateIntegrationAccountInput,
  ): Promise<IntegrationAccountPublicDto> {
    await this.getAccountEntityById(id);
    const slug = input.slug;

    if (slug) {
      assertValidSlug(slug);
      await this.ensureSlugAvailable(slug, id);
    }

    const account = await this.repository.update(id, {
      name: input.name,
      slug,
      active: input.active,
      blingClientIdEncrypted: this.encryptSecretAsString(input.blingClientId),
      blingClientSecretEncrypted: this.encryptSecretAsString(input.blingClientSecret),
      blingAccessTokenEncrypted: this.encryptSecretAsString(input.blingAccessToken),
      blingRefreshTokenEncrypted: this.encryptSecretAsString(input.blingRefreshToken),
      blingTokenExpiresAt: input.blingTokenExpiresAt,
      magazordBaseUrl: input.magazordBaseUrl,
      magazordApiTokenEncrypted: this.encryptSecretAsString(input.magazordApiToken),
      magazordApiSecretEncrypted: this.encryptSecretAsString(input.magazordApiSecret),
      magazordAuthStrategy: input.magazordAuthStrategy,
      settings: toOptionalPrismaJson(input.settings),
    });

    return toIntegrationAccountPublicDto(account);
  }

  async deactivateAccount(id: string): Promise<IntegrationAccountPublicDto> {
    await this.getAccountEntityById(id);
    return toIntegrationAccountPublicDto(await this.repository.deactivate(id));
  }

  async reactivateAccount(id: string): Promise<IntegrationAccountPublicDto> {
    await this.getAccountEntityById(id);
    return toIntegrationAccountPublicDto(await this.repository.reactivate(id));
  }

  async getAccountById(id: string): Promise<IntegrationAccountPublicDto> {
    return toIntegrationAccountPublicDto(await this.getAccountEntityById(id));
  }

  async getAccountBySlug(slug: string): Promise<IntegrationAccountPublicDto> {
    const account = await this.repository.findBySlug(slug);

    if (!account) {
      throw new NotFoundDomainError('Integration account not found');
    }

    return toIntegrationAccountPublicDto(account);
  }

  async listAccounts(filters: { active?: boolean } = {}): Promise<IntegrationAccountPublicDto[]> {
    const accounts = await this.repository.findMany(filters);
    return accounts.map(toIntegrationAccountPublicDto);
  }

  async getAccountCredentialsForInternalUse(id: string): Promise<IntegrationAccountCredentials> {
    const account = await this.getAccountEntityById(id);

    return {
      id: account.id,
      slug: account.slug,
      blingClientId: this.decryptSecretFromString(account.blingClientIdEncrypted),
      blingClientSecret: this.decryptSecretFromString(account.blingClientSecretEncrypted),
      blingAccessToken: this.decryptSecretFromString(account.blingAccessTokenEncrypted),
      blingRefreshToken: this.decryptSecretFromString(account.blingRefreshTokenEncrypted),
      blingTokenExpiresAt: account.blingTokenExpiresAt,
      magazordBaseUrl: account.magazordBaseUrl ?? undefined,
      magazordApiToken: this.decryptSecretFromString(account.magazordApiTokenEncrypted),
      magazordApiSecret: this.decryptSecretFromString(account.magazordApiSecretEncrypted),
      magazordAuthStrategy: account.magazordAuthStrategy,
    };
  }

  async validateAccountReadiness(id: string): Promise<IntegrationAccountReadiness> {
    const account = await this.getAccountEntityById(id);
    const missing: string[] = [];
    const warnings: string[] = [];

    if (!account.blingClientIdEncrypted) missing.push('blingClientId');
    if (!account.blingClientSecretEncrypted) missing.push('blingClientSecret');
    if (!account.magazordBaseUrl) missing.push('magazordBaseUrl');
    if (!account.magazordApiTokenEncrypted) missing.push('magazordApiToken');
    if (
      ['BASIC_AUTH', 'TOKEN_SECRET'].includes(account.magazordAuthStrategy) &&
      !account.magazordApiSecretEncrypted
    ) {
      missing.push('magazordApiSecret');
    }
    if (!account.active) warnings.push('accountInactive');
    if (!account.blingAccessTokenEncrypted) warnings.push('blingAccessTokenMissing');
    if (!account.blingRefreshTokenEncrypted) warnings.push('blingRefreshTokenMissing');
    if (account.blingTokenExpiresAt && account.blingTokenExpiresAt.getTime() < Date.now()) {
      warnings.push('blingTokenExpired');
    }
    if (account.magazordBaseUrl && !account.magazordBaseUrl.startsWith('https://')) {
      warnings.push('magazordBaseUrlShouldUseHttps');
    }

    return {
      accountId: account.id,
      readyForBlingAuth: Boolean(
        account.blingClientIdEncrypted && account.blingClientSecretEncrypted,
      ),
      readyForMagazordApi: Boolean(
        account.magazordBaseUrl &&
        account.magazordApiTokenEncrypted &&
        (!['BASIC_AUTH', 'TOKEN_SECRET'].includes(account.magazordAuthStrategy) ||
          account.magazordApiSecretEncrypted),
      ),
      missing,
      warnings,
    };
  }

  private async getAccountEntityById(id: string): Promise<IntegrationAccount> {
    const account = await this.repository.findById(id);

    if (!account) {
      throw new NotFoundDomainError('Integration account not found');
    }

    return account;
  }

  private async ensureSlugAvailable(slug: string, ignoreId?: string): Promise<void> {
    if (await this.repository.existsBySlug(slug, ignoreId)) {
      throw new ConflictDomainError('Integration account slug already exists');
    }
  }

  private encryptSecretAsString(value: string | undefined): string | undefined {
    return value ? JSON.stringify(this.crypto.encryptPlainText(value)) : undefined;
  }

  private decryptSecretFromString(value: string | null): string | undefined {
    if (!value) {
      return undefined;
    }

    return this.crypto.decryptToPlainText(JSON.parse(value) as EncryptedSecret);
  }
}
