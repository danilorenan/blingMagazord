export interface BlingAuthorizationUrlResult {
  authorizationUrl: string;
  expiresAt: Date;
}

export interface BlingAuthStatus {
  accountId: string;
  hasClientId: boolean;
  hasClientSecret: boolean;
  hasAccessToken: boolean;
  hasRefreshToken: boolean;
  tokenExpiresAt: Date | null;
  authorized: boolean;
  needsRefresh: boolean;
}

export interface BlingOAuthCallbackResult {
  accountId: string;
  authorized: boolean;
  tokenExpiresAt: Date;
}

export interface BlingRefreshResult {
  accountId: string;
  authorized: boolean;
  tokenExpiresAt: Date;
}
