import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../../config/app-config.service';
import { ExternalHttpError } from '../../../http/external-http-client.errors';
import { ExternalHttpTransport, SleepFunction } from '../../../http/external-http-client.types';
import { MagazordHttpClientFactory } from '../http/magazord-http-client.factory';
import {
  MagazordOrderDetailResponseSchema,
  MagazordOrderRawSchema,
  MagazordOrdersListResponseSchema,
} from './magazord-orders.schemas';
import { MagazordOrderRaw, MagazordOrdersListParams } from './magazord-orders.types';
import { MagazordOrderApiError, MagazordOrderNotFoundError } from './magazord-orders.errors';

export interface MagazordOrdersClientOptions {
  transport?: ExternalHttpTransport;
  sleep?: SleepFunction;
}

@Injectable()
export class MagazordOrdersClient {
  constructor(
    private readonly config: AppConfigService,
    private readonly httpClientFactory: MagazordHttpClientFactory,
  ) {}

  async listOrders(
    accountId: string,
    params: MagazordOrdersListParams = {},
    options: MagazordOrdersClientOptions = {},
  ): Promise<MagazordOrderRaw[]> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    try {
      const response = await client.get<unknown>(this.config.magazordOrdersPath, {
        query: this.toQuery(params),
        retryEnabled: false,
        maxRetries: 0,
      });
      return this.parseListResponse(response.data);
    } catch (error) {
      throw this.toSafeError(error);
    }
  }

  async getOrderById(
    accountId: string,
    magazordOrderId: string,
    options: MagazordOrdersClientOptions = {},
  ): Promise<MagazordOrderRaw> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    const path = this.config.magazordOrderByIdPath.replace(
      '{id}',
      encodeURIComponent(magazordOrderId),
    );
    try {
      const response = await client.get<unknown>(path, { retryEnabled: false, maxRetries: 0 });
      return this.parseDetailResponse(response.data);
    } catch (error) {
      throw this.toSafeError(error);
    }
  }

  listOrdersUpdatedAfter(
    accountId: string,
    updatedAfter: Date | string,
    params: Omit<MagazordOrdersListParams, 'updatedAfter'> = {},
    options: MagazordOrdersClientOptions = {},
  ): Promise<MagazordOrderRaw[]> {
    return this.listOrders(accountId, { ...params, updatedAfter }, options);
  }

  parseListResponse(response: unknown): MagazordOrderRaw[] {
    const parsed = MagazordOrdersListResponseSchema.parse(response);
    if (Array.isArray(parsed)) return parsed;
    if ('data' in parsed) return MagazordOrderRawSchema.array().parse(parsed.data);
    if ('pedidos' in parsed) return MagazordOrderRawSchema.array().parse(parsed.pedidos);
    return MagazordOrderRawSchema.array().parse(parsed.items);
  }

  parseDetailResponse(response: unknown): MagazordOrderRaw {
    const parsed = MagazordOrderDetailResponseSchema.parse(response);
    if ('data' in parsed) return MagazordOrderRawSchema.parse(parsed.data);
    if ('pedido' in parsed) return MagazordOrderRawSchema.parse(parsed.pedido);
    return parsed;
  }

  private toQuery(params: MagazordOrdersListParams) {
    return {
      page: params.page,
      limit: params.limit,
      status: params.status,
      orderNumber: params.orderNumber,
      [this.config.magazordOrdersUpdatedAfterQueryParam]:
        params.updatedAfter instanceof Date
          ? params.updatedAfter.toISOString()
          : params.updatedAfter,
    };
  }

  private toSafeError(error: unknown): Error {
    if (error instanceof ExternalHttpError) {
      if (error.status === 404) return new MagazordOrderNotFoundError();
      return new MagazordOrderApiError(error.retryable);
    }
    return error instanceof Error ? error : new MagazordOrderApiError();
  }
}
