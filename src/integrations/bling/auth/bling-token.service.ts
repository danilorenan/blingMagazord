import { Injectable } from '@nestjs/common';
import { IntegrationAccountService } from '../../../domain/accounts/integration-account.service';
import { BlingAuthService } from './bling-auth.service';
import { BlingTokenMissingError } from './bling-auth.errors';

@Injectable()
export class BlingTokenService {
  constructor(
    private readonly accountService: IntegrationAccountService,
    private readonly blingAuthService: BlingAuthService,
  ) {}

  async getValidAccessToken(accountId: string): Promise<string> {
    const credentials = await this.accountService.getAccountCredentialsForInternalUse(accountId);

    if (!credentials.blingAccessToken || !credentials.blingRefreshToken) {
      throw new BlingTokenMissingError();
    }

    if (!this.blingAuthService.shouldRefreshToken(credentials.blingTokenExpiresAt)) {
      return credentials.blingAccessToken;
    }

    await this.blingAuthService.refreshAccessToken(accountId);
    const refreshed = await this.accountService.getAccountCredentialsForInternalUse(accountId);

    if (!refreshed.blingAccessToken) {
      throw new BlingTokenMissingError();
    }

    return refreshed.blingAccessToken;
  }
}
