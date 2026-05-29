import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../../config/app-config.service';
import { ExternalHttpClient } from '../../../http/external-http-client';
import { ExternalHttpTransport, SleepFunction } from '../../../http/external-http-client.types';
import { BlingTokenService } from '../auth/bling-token.service';
import { BlingHttpClientFactory } from '../http/bling-http-client.factory';

export interface CatalogClientParams {
  query?: Record<string, string | number | boolean | null | undefined>;
  requestId?: string;
}

@Injectable()
export class BlingCatalogClient {
  constructor(
    private readonly config: AppConfigService,
    private readonly tokenService: BlingTokenService,
    private readonly httpClientFactory: BlingHttpClientFactory,
  ) {}

  async listCategories<T = unknown>(
    accountId: string,
    params: CatalogClientParams = {},
    transport?: ExternalHttpTransport,
    sleep?: SleepFunction,
  ) {
    const { client, headers } = await this.createAuthenticatedClient(accountId, transport, sleep);
    return client.get<T>(this.config.blingCatalogCategoriesPath, {
      query: params.query,
      headers,
      requestId: params.requestId,
      retryEnabled: false,
    });
  }

  async getCategory<T = unknown>(
    accountId: string,
    externalId: string,
    transport?: ExternalHttpTransport,
    sleep?: SleepFunction,
  ) {
    const { client, headers } = await this.createAuthenticatedClient(accountId, transport, sleep);
    return client.get<T>(
      `${this.config.blingCatalogCategoriesPath}/${encodeURIComponent(externalId)}`,
      {
        headers,
        retryEnabled: false,
      },
    );
  }

  async listBrands<T = unknown>(
    accountId: string,
    params: CatalogClientParams = {},
    transport?: ExternalHttpTransport,
    sleep?: SleepFunction,
  ) {
    const { client, headers } = await this.createAuthenticatedClient(accountId, transport, sleep);
    return client.get<T>(this.config.blingCatalogBrandsPath, {
      query: params.query,
      headers,
      requestId: params.requestId,
      retryEnabled: false,
    });
  }

  async listAttributes<T = unknown>(
    accountId: string,
    params: CatalogClientParams = {},
    transport?: ExternalHttpTransport,
    sleep?: SleepFunction,
  ) {
    const { client, headers } = await this.createAuthenticatedClient(accountId, transport, sleep);
    return client.get<T>(this.config.blingCatalogAttributesPath, {
      query: params.query,
      headers,
      requestId: params.requestId,
      retryEnabled: false,
    });
  }

  private async createAuthenticatedClient(
    accountId: string,
    transport?: ExternalHttpTransport,
    sleep?: SleepFunction,
  ): Promise<{ client: ExternalHttpClient; headers: Record<string, string> }> {
    const token = await this.tokenService.getValidAccessToken(accountId);
    return {
      client: this.httpClientFactory.createApiClient(transport, sleep),
      headers: { authorization: `Bearer ${token}` },
    };
  }
}
