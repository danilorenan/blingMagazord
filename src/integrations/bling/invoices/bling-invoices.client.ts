import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../../config/app-config.service';
import { ExternalHttpError } from '../../../http/external-http-client.errors';
import { BlingTokenService } from '../auth/bling-token.service';
import { BlingHttpClientFactory } from '../http/bling-http-client.factory';
import {
  BlingInvoiceListResponseSchema,
  BlingInvoiceResponseSchema,
  BlingInvoiceXmlResponseSchema,
} from './bling-invoices.schemas';
import {
  BlingInvoiceClientOptions,
  BlingInvoiceListParams,
  BlingInvoiceRaw,
  BlingInvoiceXmlResponse,
} from './bling-invoices.types';
import {
  BlingInvoiceApiError,
  BlingInvoiceNotFoundError,
  BlingInvoiceXmlError,
} from './bling-invoices.errors';

@Injectable()
export class BlingInvoicesClient {
  constructor(
    private readonly config: AppConfigService,
    private readonly tokenService: BlingTokenService,
    private readonly httpClientFactory: BlingHttpClientFactory,
  ) {}

  async listInvoices(
    accountId: string,
    params: BlingInvoiceListParams = {},
    options: BlingInvoiceClientOptions = {},
  ): Promise<BlingInvoiceRaw[]> {
    const { client, headers } = await this.createAuthenticatedClient(accountId, options);
    const response = await client.get<unknown>(this.config.blingInvoicesPath, {
      headers,
      query: { ...params },
      retryEnabled: false,
      maxRetries: 0,
    });
    return BlingInvoiceListResponseSchema.parse(response.data).map((item) =>
      BlingInvoiceResponseSchema.parse(item),
    );
  }

  listInvoicesUpdatedAfter(
    accountId: string,
    updatedAfter: Date,
    params: BlingInvoiceListParams = {},
    options: BlingInvoiceClientOptions = {},
  ): Promise<BlingInvoiceRaw[]> {
    return this.listInvoices(
      accountId,
      {
        ...params,
        [this.config.blingInvoicesUpdatedAfterQueryParam]: updatedAfter.toISOString(),
        [this.config.blingInvoicesPageQueryParam]: params.page,
        [this.config.blingInvoicesLimitQueryParam]: params.limit,
      },
      options,
    );
  }

  async getInvoiceById(
    accountId: string,
    blingInvoiceId: string,
    options: BlingInvoiceClientOptions = {},
  ): Promise<BlingInvoiceRaw> {
    const { client, headers } = await this.createAuthenticatedClient(accountId, options);
    const path = this.config.blingInvoiceByIdPath.replace(
      '{id}',
      encodeURIComponent(blingInvoiceId),
    );
    try {
      const response = await client.get<unknown>(path, {
        headers,
        retryEnabled: false,
        maxRetries: 0,
      });
      return BlingInvoiceResponseSchema.parse(response.data);
    } catch (error) {
      throw this.toSafeError(error);
    }
  }

  async getInvoiceXml(
    accountId: string,
    blingInvoiceId: string,
    options: BlingInvoiceClientOptions = {},
  ): Promise<BlingInvoiceXmlResponse> {
    const { client, headers } = await this.createAuthenticatedClient(accountId, options);
    const path = this.config.blingInvoiceXmlPath.replace(
      '{id}',
      encodeURIComponent(blingInvoiceId),
    );
    try {
      const response = await client.get<unknown>(path, {
        headers,
        retryEnabled: false,
        maxRetries: 0,
      });
      return BlingInvoiceXmlResponseSchema.parse(response.data);
    } catch (error) {
      throw this.toSafeXmlError(error);
    }
  }

  async listInvoicesByBlingOrderId(
    accountId: string,
    blingOrderId: string,
    options: BlingInvoiceClientOptions = {},
  ): Promise<BlingInvoiceRaw[]> {
    const { client, headers } = await this.createAuthenticatedClient(accountId, options);
    const path = this.config.blingInvoiceByOrderIdPath.replace(
      '{blingOrderId}',
      encodeURIComponent(blingOrderId),
    );
    const response = await client.get<unknown>(path, {
      headers,
      retryEnabled: false,
      maxRetries: 0,
    });
    return BlingInvoiceListResponseSchema.parse(response.data).map((item) =>
      BlingInvoiceResponseSchema.parse(item),
    );
  }

  parseListResponse(response: unknown): BlingInvoiceRaw[] {
    return BlingInvoiceListResponseSchema.parse(response).map((item) =>
      BlingInvoiceResponseSchema.parse(item),
    );
  }

  parseDetailResponse(response: unknown): BlingInvoiceRaw {
    return BlingInvoiceResponseSchema.parse(response);
  }

  parseXmlResponse(response: unknown): BlingInvoiceXmlResponse {
    return BlingInvoiceXmlResponseSchema.parse(response);
  }

  private async createAuthenticatedClient(accountId: string, options: BlingInvoiceClientOptions) {
    const token = await this.tokenService.getValidAccessToken(accountId);
    return {
      client: this.httpClientFactory.createApiClient(options.transport, options.sleep),
      headers: { authorization: `Bearer ${token}` },
    };
  }

  private toSafeError(error: unknown): Error {
    if (error instanceof ExternalHttpError) {
      if (error.status === 404) return new BlingInvoiceNotFoundError();
      return new BlingInvoiceApiError('Bling invoice request failed', error.retryable);
    }
    return error instanceof Error ? error : new BlingInvoiceApiError();
  }

  private toSafeXmlError(error: unknown): Error {
    if (error instanceof ExternalHttpError) {
      if (error.status === 404) return new BlingInvoiceNotFoundError();
      return new BlingInvoiceXmlError('Bling invoice XML request failed', error.retryable);
    }
    return error instanceof Error ? error : new BlingInvoiceXmlError();
  }
}
