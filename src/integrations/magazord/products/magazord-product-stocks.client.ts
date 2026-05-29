import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../../config/app-config.service';
import { ExternalHttpError } from '../../../http/external-http-client.errors';
import { ExternalHttpTransport, SleepFunction } from '../../../http/external-http-client.types';
import { MagazordHttpClientFactory } from '../http/magazord-http-client.factory';
import {
  MagazordStockMovementPayloadSchema,
  MagazordStockMovementResponseSchema,
  MagazordStockPayloadSchema,
  MagazordStockResponseSchema,
} from './magazord-stocks.schemas';
import {
  MagazordStockMovementPayload,
  MagazordStockMovementResponse,
  MagazordStockPayload,
  MagazordStockResponse,
} from './magazord-stocks.types';
import {
  MagazordStockAuthOrPermissionError,
  MagazordStockApiError,
  MagazordStockNotFoundError,
  MagazordStockValidationError,
} from './magazord-stocks.errors';

export interface MagazordStockClientOptions {
  transport?: ExternalHttpTransport;
  sleep?: SleepFunction;
}

export interface MagazordStockListReadResult {
  found: boolean;
  providerPath: string;
  statusCode?: number;
  response?: unknown;
  requestId?: string;
  durationMs?: number;
}

@Injectable()
export class MagazordProductStocksClient {
  constructor(
    private readonly config: AppConfigService,
    private readonly httpClientFactory: MagazordHttpClientFactory,
  ) {}

  async getProductStock(
    accountId: string,
    productId: string,
    options: MagazordStockClientOptions = {},
  ): Promise<MagazordStockResponse> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    try {
      const response = await client.get<unknown>(this.buildProductStockPath(productId), {
        retryEnabled: false,
        maxRetries: 0,
      });
      return MagazordStockResponseSchema.parse(response.data);
    } catch (error) {
      throw this.toSafeError(error);
    }
  }

  async getVariationStock(
    accountId: string,
    productId: string,
    variationId: string,
    options: MagazordStockClientOptions = {},
  ): Promise<MagazordStockResponse> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    try {
      const response = await client.get<unknown>(
        this.buildVariationStockPath(productId, variationId),
        { retryEnabled: false, maxRetries: 0 },
      );
      return MagazordStockResponseSchema.parse(response.data);
    } catch (error) {
      throw this.toSafeError(error);
    }
  }

  async updateProductStock(
    accountId: string,
    productId: string,
    payload: MagazordStockPayload,
    options: MagazordStockClientOptions = {},
  ): Promise<MagazordStockResponse> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    try {
      const response = await client.put<unknown>(
        this.buildProductStockPath(productId),
        MagazordStockPayloadSchema.parse(payload),
        { retryEnabled: true },
      );
      return MagazordStockResponseSchema.parse(response.data);
    } catch (error) {
      throw this.toSafeError(error);
    }
  }

  async updateVariationStock(
    accountId: string,
    productId: string,
    variationId: string,
    payload: MagazordStockPayload,
    options: MagazordStockClientOptions = {},
  ): Promise<MagazordStockResponse> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    try {
      const response = await client.put<unknown>(
        this.buildVariationStockPath(productId, variationId),
        MagazordStockPayloadSchema.parse(payload),
        { retryEnabled: true },
      );
      return MagazordStockResponseSchema.parse(response.data);
    } catch (error) {
      throw this.toSafeError(error);
    }
  }

  async upsertStock(
    accountId: string,
    payload: MagazordStockPayload,
    options: MagazordStockClientOptions = {},
  ): Promise<MagazordStockResponse> {
    if (payload.variationId) {
      return this.updateVariationStock(
        accountId,
        payload.productId,
        payload.variationId,
        payload,
        options,
      );
    }
    return this.updateProductStock(accountId, payload.productId, payload, options);
  }

  async listStock(
    accountId: string,
    query: { produto?: string; deposito?: string | number; produtoPai?: string; limit?: number },
    options: MagazordStockClientOptions = {},
  ): Promise<MagazordStockListReadResult> {
    return this.readStockListPath(accountId, '/api/v1/listEstoque', query, options);
  }

  async listStockMovements(
    accountId: string,
    query: { produto?: string; deposito?: string | number; produtoPai?: string; limit?: number },
    options: MagazordStockClientOptions = {},
  ): Promise<MagazordStockListReadResult> {
    return this.readStockListPath(accountId, '/api/v1/listMovimentacaoEstoque', query, options);
  }

  async moveStock(
    accountId: string,
    payload: MagazordStockMovementPayload,
    idempotencyKey: string,
    options: MagazordStockClientOptions = {},
  ): Promise<MagazordStockMovementResponse> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    try {
      const response = await client.post<unknown>(
        '/api/v1/estoque',
        MagazordStockMovementPayloadSchema.parse(payload),
        {
          retryEnabled: false,
          maxRetries: 0,
          idempotencyKey,
        },
      );
      return MagazordStockMovementResponseSchema.parse(response.data);
    } catch (error) {
      throw this.toSafeError(error);
    }
  }

  private buildProductStockPath(productId: string): string {
    return this.config.magazordProductStockPath.replace(
      '{productId}',
      encodeURIComponent(productId),
    );
  }

  private async readStockListPath(
    accountId: string,
    basePath: string,
    query: { produto?: string; deposito?: string | number; produtoPai?: string; limit?: number },
    options: MagazordStockClientOptions,
  ): Promise<MagazordStockListReadResult> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    const params = new URLSearchParams();
    if (query.produto) params.set('produto', query.produto);
    if (query.produtoPai) params.set('produtoPai', query.produtoPai);
    if (query.deposito !== undefined && query.deposito !== '') {
      params.set('deposito', String(query.deposito));
    }
    params.set('limit', String(query.limit ?? 20));
    const path = `${basePath}${params.toString() ? `?${params.toString()}` : ''}`;

    try {
      const response = await client.get<unknown>(path, { retryEnabled: false, maxRetries: 0 });
      return {
        found: true,
        providerPath: path,
        statusCode: response.status,
        response: response.data,
        requestId: response.requestId,
        durationMs: response.durationMs,
      };
    } catch (error) {
      if (error instanceof ExternalHttpError && error.status === 404) {
        return {
          found: false,
          providerPath: path,
          statusCode: 404,
          requestId: error.requestId,
          durationMs: error.durationMs,
        };
      }
      throw this.toSafeError(error);
    }
  }

  private buildVariationStockPath(productId: string, variationId: string): string {
    return this.config.magazordProductVariationStockPath
      .replace('{productId}', encodeURIComponent(productId))
      .replace('{variationId}', encodeURIComponent(variationId));
  }

  private toSafeError(error: unknown): Error {
    if (error instanceof ExternalHttpError) {
      if (error.status === 400 || error.status === 422) return new MagazordStockValidationError();
      if (error.status === 401 || error.status === 403)
        return new MagazordStockAuthOrPermissionError();
      if (error.status === 404) return new MagazordStockNotFoundError();
      return new MagazordStockApiError(error.retryable);
    }
    return error instanceof Error ? error : new MagazordStockApiError();
  }
}
