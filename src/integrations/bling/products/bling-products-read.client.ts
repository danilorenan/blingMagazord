import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../../config/app-config.service';
import { ExternalHttpClient } from '../../../http/external-http-client';
import { ExternalHttpTransport, SleepFunction } from '../../../http/external-http-client.types';
import { BlingTokenService } from '../auth/bling-token.service';
import { BlingHttpClientFactory } from '../http/bling-http-client.factory';
import {
  BlingProductRaw,
  parseBlingProductDetailResponse,
  parseBlingProductListResponse,
} from './bling-products.schemas';
import { BlingProductReadParams } from './bling-products.types';

@Injectable()
export class BlingProductsReadClient {
  constructor(
    private readonly config: AppConfigService,
    private readonly tokenService: BlingTokenService,
    private readonly httpClientFactory: BlingHttpClientFactory,
  ) {}

  async listProducts(
    accountId: string,
    params: BlingProductReadParams = {},
    transport?: ExternalHttpTransport,
    sleep?: SleepFunction,
  ): Promise<BlingProductRaw[]> {
    const { client, headers } = await this.createAuthenticatedClient(accountId, transport, sleep);
    const response = await client.get<unknown>(this.config.blingProductsPath, {
      headers,
      requestId: params.requestId,
      query: this.toQuery(params),
    });
    return this.parseListResponse(response.data);
  }

  async getProductById(
    accountId: string,
    blingProductId: string,
    transport?: ExternalHttpTransport,
    sleep?: SleepFunction,
  ): Promise<BlingProductRaw> {
    const { client, headers } = await this.createAuthenticatedClient(accountId, transport, sleep);
    const response = await client.get<unknown>(
      this.config.blingProductByIdPath.replace('{id}', encodeURIComponent(blingProductId)),
      { headers, retryEnabled: false },
    );
    return this.parseDetailResponse(response.data);
  }

  async getProductBySku(
    accountId: string,
    sku: string,
    transport?: ExternalHttpTransport,
    sleep?: SleepFunction,
  ): Promise<BlingProductRaw | null> {
    const products = await this.listProducts(accountId, { sku }, transport, sleep);
    return products[0] ?? null;
  }

  parseListResponse(response: unknown): BlingProductRaw[] {
    return parseBlingProductListResponse(response);
  }

  parseDetailResponse(response: unknown): BlingProductRaw {
    return parseBlingProductDetailResponse(response);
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

  private toQuery(params: BlingProductReadParams) {
    return {
      pagina: params.page,
      limite: params.limit,
      dataAlteracaoInicial: params.updatedAfter,
      situacao: params.situation,
      codigo: params.sku,
    };
  }
}
