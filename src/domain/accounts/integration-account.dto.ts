import { IntegrationAccount, MagazordAuthStrategy } from '@prisma/client';

export interface IntegrationAccountPublicDto {
  id: string;
  name: string;
  slug: string;
  active: boolean;
  hasBlingClientId: boolean;
  hasBlingClientSecret: boolean;
  hasBlingAccessToken: boolean;
  hasBlingRefreshToken: boolean;
  blingTokenExpiresAt: Date | null;
  hasMagazordBaseUrl: boolean;
  hasMagazordApiToken: boolean;
  hasMagazordApiSecret: boolean;
  magazordAuthStrategy: MagazordAuthStrategy;
  settings: unknown;
  createdAt: Date;
  updatedAt: Date;
}

export interface IntegrationAccountCredentials {
  id: string;
  slug: string;
  blingClientId?: string;
  blingClientSecret?: string;
  blingAccessToken?: string;
  blingRefreshToken?: string;
  blingTokenExpiresAt: Date | null;
  magazordBaseUrl?: string;
  magazordApiToken?: string;
  magazordApiSecret?: string;
  magazordAuthStrategy: MagazordAuthStrategy;
}

export interface IntegrationAccountReadiness {
  accountId: string;
  readyForBlingAuth: boolean;
  readyForMagazordApi: boolean;
  missing: string[];
  warnings: string[];
}

export function toIntegrationAccountPublicDto(
  account: IntegrationAccount,
): IntegrationAccountPublicDto {
  return {
    id: account.id,
    name: account.name,
    slug: account.slug,
    active: account.active,
    hasBlingClientId: Boolean(account.blingClientIdEncrypted),
    hasBlingClientSecret: Boolean(account.blingClientSecretEncrypted),
    hasBlingAccessToken: Boolean(account.blingAccessTokenEncrypted),
    hasBlingRefreshToken: Boolean(account.blingRefreshTokenEncrypted),
    blingTokenExpiresAt: account.blingTokenExpiresAt,
    hasMagazordBaseUrl: Boolean(account.magazordBaseUrl),
    hasMagazordApiToken: Boolean(account.magazordApiTokenEncrypted),
    hasMagazordApiSecret: Boolean(account.magazordApiSecretEncrypted),
    magazordAuthStrategy: account.magazordAuthStrategy,
    settings: account.settings,
    createdAt: account.createdAt,
    updatedAt: account.updatedAt,
  };
}
