import { Injectable } from '@nestjs/common';
import { IntegrationAccount, Prisma } from '@prisma/client';
import { DatabaseService } from '../../database/database.service';
import { toOptionalPrismaJson } from '../../database/prisma-json';

@Injectable()
export class IntegrationAccountRepository {
  constructor(private readonly database: DatabaseService) {}

  create(params: Prisma.IntegrationAccountUncheckedCreateInput): Promise<IntegrationAccount> {
    return this.database.integrationAccount.create({
      data: { ...params, settings: toOptionalPrismaJson(params.settings) },
    });
  }

  update(
    id: string,
    data: Prisma.IntegrationAccountUncheckedUpdateInput,
  ): Promise<IntegrationAccount> {
    return this.database.integrationAccount.update({
      where: { id },
      data:
        data.settings === undefined
          ? data
          : { ...data, settings: toOptionalPrismaJson(data.settings) },
    });
  }

  findById(id: string): Promise<IntegrationAccount | null> {
    return this.database.integrationAccount.findUnique({ where: { id } });
  }

  findBySlug(slug: string): Promise<IntegrationAccount | null> {
    return this.database.integrationAccount.findUnique({ where: { slug } });
  }

  findMany(filters: { active?: boolean } = {}): Promise<IntegrationAccount[]> {
    return this.database.integrationAccount.findMany({
      where: { active: filters.active },
      orderBy: { createdAt: 'desc' },
    });
  }

  async existsBySlug(slug: string, ignoreId?: string): Promise<boolean> {
    const account = await this.findBySlug(slug);
    return Boolean(account && account.id !== ignoreId);
  }

  deactivate(id: string): Promise<IntegrationAccount> {
    return this.update(id, { active: false });
  }

  reactivate(id: string): Promise<IntegrationAccount> {
    return this.update(id, { active: true });
  }

  updateBlingTokens(
    id: string,
    data: {
      accessTokenEncrypted: string;
      refreshTokenEncrypted: string;
      tokenExpiresAt: Date;
      tokenType?: string;
      scopes?: string;
      refreshedAt?: Date;
    },
  ): Promise<IntegrationAccount> {
    return this.update(id, {
      blingAccessTokenEncrypted: data.accessTokenEncrypted,
      blingRefreshTokenEncrypted: data.refreshTokenEncrypted,
      blingTokenExpiresAt: data.tokenExpiresAt,
      blingTokenType: data.tokenType,
      blingScopes: data.scopes,
      blingAuthorizedAt: data.refreshedAt ? undefined : new Date(),
      blingLastRefreshAt: data.refreshedAt,
    });
  }

  clearBlingTokens(id: string): Promise<IntegrationAccount> {
    return this.update(id, {
      blingAccessTokenEncrypted: null,
      blingRefreshTokenEncrypted: null,
      blingTokenExpiresAt: null,
      blingTokenType: null,
      blingScopes: null,
      blingAuthorizedAt: null,
      blingLastRefreshAt: null,
    });
  }
}
