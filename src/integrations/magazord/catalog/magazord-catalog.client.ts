import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../../config/app-config.service';
import { ExternalHttpTransport, SleepFunction } from '../../../http/external-http-client.types';
import { MagazordHttpClientFactory } from '../http/magazord-http-client.factory';

export interface MagazordCatalogClientParams {
  query?: Record<string, string | number | boolean | null | undefined>;
  requestId?: string;
}

@Injectable()
export class MagazordCatalogClient {
  constructor(
    private readonly config: AppConfigService,
    private readonly httpClientFactory: MagazordHttpClientFactory,
  ) {}

  async listCategories<T = unknown>(
    accountId: string,
    params: MagazordCatalogClientParams = {},
    transport?: ExternalHttpTransport,
    sleep?: SleepFunction,
  ) {
    const client = await this.httpClientFactory.createForAccount(accountId, transport, sleep);
    return client.get<T>(this.config.magazordCatalogCategoriesPath, {
      query: params.query,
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
    const client = await this.httpClientFactory.createForAccount(accountId, transport, sleep);
    return client.get<T>(
      `${this.config.magazordCatalogCategoriesPath}/${encodeURIComponent(externalId)}`,
      { retryEnabled: false },
    );
  }

  async listBrands<T = unknown>(
    accountId: string,
    params: MagazordCatalogClientParams = {},
    transport?: ExternalHttpTransport,
    sleep?: SleepFunction,
  ) {
    const client = await this.httpClientFactory.createForAccount(accountId, transport, sleep);
    return client.get<T>(this.config.magazordCatalogBrandsPath, {
      query: params.query,
      requestId: params.requestId,
      retryEnabled: false,
    });
  }

  async listAttributes<T = unknown>(
    accountId: string,
    params: MagazordCatalogClientParams = {},
    transport?: ExternalHttpTransport,
    sleep?: SleepFunction,
  ) {
    const client = await this.httpClientFactory.createForAccount(accountId, transport, sleep);
    return client.get<T>(this.config.magazordCatalogAttributesPath, {
      query: params.query,
      requestId: params.requestId,
      retryEnabled: false,
    });
  }

  async listAttributesByCategory<T = unknown>(
    accountId: string,
    categoryExternalId: string,
    params: MagazordCatalogClientParams = {},
    transport?: ExternalHttpTransport,
    sleep?: SleepFunction,
  ) {
    const client = await this.httpClientFactory.createForAccount(accountId, transport, sleep);
    return client.get<T>(
      `${this.config.magazordCatalogCategoriesPath}/${encodeURIComponent(
        categoryExternalId,
      )}/caracteristicas`,
      { query: params.query, requestId: params.requestId, retryEnabled: false },
    );
  }
}
