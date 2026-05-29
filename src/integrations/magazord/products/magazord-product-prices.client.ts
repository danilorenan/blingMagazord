import { Injectable } from '@nestjs/common';
import { ApplicationError } from '../../../common/errors/application-error';
import { AppConfigService } from '../../../config/app-config.service';
import { ExternalHttpError } from '../../../http/external-http-client.errors';
import { ExternalHttpTransport, SleepFunction } from '../../../http/external-http-client.types';
import { MagazordHttpClientFactory } from '../http/magazord-http-client.factory';
import { MagazordPriceResponseSchema, MagazordPricePayloadSchema } from './magazord-prices.schemas';
import { MagazordPricePayload, MagazordPriceResponse } from './magazord-prices.types';
import {
  MagazordPriceApiError,
  MagazordPriceNotFoundError,
  MagazordPriceValidationError,
} from './magazord-prices.errors';

export interface MagazordPriceClientOptions {
  transport?: ExternalHttpTransport;
  sleep?: SleepFunction;
}

export interface MagazordPriceListReadResult {
  found: boolean;
  providerPath: string;
  statusCode?: number;
  response?: unknown;
  requestId?: string;
  durationMs?: number;
}

export interface MagazordPriceTableReadResult {
  found: boolean;
  providerPath: string;
  statusCode?: number;
  response?: unknown;
  requestId?: string;
  durationMs?: number;
}

export interface MagazordCamePricePayloadItem {
  produto: string;
  tabelaPreco: number;
  precoVenda: number;
}

export interface MagazordCamePriceUpdateResult {
  providerPath: string;
  statusCode: number;
  response: unknown;
  requestId?: string;
  durationMs?: number;
}

@Injectable()
export class MagazordProductPricesClient {
  constructor(
    private readonly config: AppConfigService,
    private readonly httpClientFactory: MagazordHttpClientFactory,
  ) {}

  async getProductPrice(
    accountId: string,
    productId: string,
    options: MagazordPriceClientOptions = {},
  ): Promise<MagazordPriceResponse> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    try {
      const response = await client.get<unknown>(this.buildProductPricePath(productId), {
        retryEnabled: false,
        maxRetries: 0,
      });
      return MagazordPriceResponseSchema.parse(response.data);
    } catch (error) {
      throw this.toSafeError(error);
    }
  }

  async getVariationPrice(
    accountId: string,
    productId: string,
    variationId: string,
    options: MagazordPriceClientOptions = {},
  ): Promise<MagazordPriceResponse> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    try {
      const response = await client.get<unknown>(
        this.buildVariationPricePath(productId, variationId),
        {
          retryEnabled: false,
          maxRetries: 0,
        },
      );
      return MagazordPriceResponseSchema.parse(response.data);
    } catch (error) {
      throw this.toSafeError(error);
    }
  }

  async listPrices(
    accountId: string,
    query: { tabelaPreco?: string | number; produto?: string; produtoPai?: string; limit?: number },
    options: MagazordPriceClientOptions = {},
  ): Promise<MagazordPriceListReadResult> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    const params = new URLSearchParams();
    if (query.tabelaPreco !== undefined && query.tabelaPreco !== '') {
      params.set('tabelaPreco', String(query.tabelaPreco));
    }
    if (query.produto) params.set('produto', query.produto);
    if (query.produtoPai) params.set('produtoPai', query.produtoPai);
    params.set('limit', String(query.limit ?? 20));
    const path = `/api/v1/listPreco${params.toString() ? `?${params.toString()}` : ''}`;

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

  async listPriceTables(
    accountId: string,
    query: { active?: boolean; limit?: number; page?: number } = {},
    options: MagazordPriceClientOptions = {},
  ): Promise<MagazordPriceTableReadResult> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    const params = new URLSearchParams();
    if (query.active !== undefined) params.set('ativo', query.active ? '1' : '0');
    if (query.limit !== undefined) params.set('limit', String(query.limit));
    if (query.page !== undefined) params.set('page', String(query.page));
    const path = `/api/v2/site/tabelaPreco${params.toString() ? `?${params.toString()}` : ''}`;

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

  async listPriceTableItems(
    accountId: string,
    query: { tabelaPrecoId?: string | number; produto?: string; limit?: number; page?: number },
    options: MagazordPriceClientOptions = {},
  ): Promise<MagazordPriceTableReadResult> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    const params = new URLSearchParams();
    if (query.tabelaPrecoId !== undefined && query.tabelaPrecoId !== '') {
      params.set('tabela_preco_id', String(query.tabelaPrecoId));
    }
    if (query.produto) params.set('produto', query.produto);
    if (query.limit !== undefined) params.set('limit', String(query.limit));
    if (query.page !== undefined) params.set('page', String(query.page));
    const path = `/api/v2/site/tabelaPrecoItem${params.toString() ? `?${params.toString()}` : ''}`;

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

  async updateCamePrice(
    accountId: string,
    payload: MagazordCamePricePayloadItem[],
    options: MagazordPriceClientOptions = {},
  ): Promise<MagazordCamePriceUpdateResult> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    const providerPath = '/api/v1/preco';

    try {
      const response = await client.post<unknown>(providerPath, payload, {
        retryEnabled: false,
        maxRetries: 0,
      });
      return {
        providerPath,
        statusCode: response.status,
        response: response.data,
        requestId: response.requestId,
        durationMs: response.durationMs,
      };
    } catch (error) {
      throw this.toCamePriceError(error);
    }
  }

  async updateProductPrice(
    accountId: string,
    productId: string,
    payload: MagazordPricePayload,
    options: MagazordPriceClientOptions = {},
  ): Promise<MagazordPriceResponse> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    try {
      const response = await client.put<unknown>(
        this.buildProductPricePath(productId),
        MagazordPricePayloadSchema.parse(payload),
        { retryEnabled: true },
      );
      return MagazordPriceResponseSchema.parse(response.data);
    } catch (error) {
      throw this.toSafeError(error);
    }
  }

  async updateVariationPrice(
    accountId: string,
    productId: string,
    variationId: string,
    payload: MagazordPricePayload,
    options: MagazordPriceClientOptions = {},
  ): Promise<MagazordPriceResponse> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    try {
      const response = await client.put<unknown>(
        this.buildVariationPricePath(productId, variationId),
        MagazordPricePayloadSchema.parse(payload),
        { retryEnabled: true },
      );
      return MagazordPriceResponseSchema.parse(response.data);
    } catch (error) {
      throw this.toSafeError(error);
    }
  }

  async upsertPrice(
    accountId: string,
    payload: MagazordPricePayload,
    options: MagazordPriceClientOptions = {},
  ): Promise<MagazordPriceResponse> {
    if (payload.variationId) {
      return this.updateVariationPrice(
        accountId,
        payload.productId,
        payload.variationId,
        payload,
        options,
      );
    }
    return this.updateProductPrice(accountId, payload.productId, payload, options);
  }

  private buildProductPricePath(productId: string): string {
    return this.config.magazordProductPricePath.replace(
      '{productId}',
      encodeURIComponent(productId),
    );
  }

  private buildVariationPricePath(productId: string, variationId: string): string {
    return this.config.magazordProductVariationPricePath
      .replace('{productId}', encodeURIComponent(productId))
      .replace('{variationId}', encodeURIComponent(variationId));
  }

  private toSafeError(error: unknown): Error {
    if (error instanceof ExternalHttpError) {
      if (error.status === 400) return new MagazordPriceValidationError();
      if (error.status === 404) return new MagazordPriceNotFoundError();
      return new MagazordPriceApiError(error.retryable);
    }
    return error instanceof Error ? error : new MagazordPriceApiError();
  }

  private toCamePriceError(error: unknown): Error {
    if (error instanceof ExternalHttpError) {
      const details = toProviderErrorDetails(error);
      if (error.status === 400 || error.status === 422) {
        return new ApplicationError(
          'MAGAZORD_PRICE_VALIDATION_ERROR',
          'Magazord price payload rejected',
          422,
          details,
        );
      }
      if (error.status === 401 || error.status === 403) {
        return new ApplicationError(
          'MAGAZORD_PRICE_AUTH_OR_PERMISSION_ERROR',
          'Magazord price request denied by auth or permission',
          403,
          details,
        );
      }
      if (error.status === 404) {
        return new ApplicationError(
          'MAGAZORD_PRICE_NOT_FOUND',
          'Magazord price endpoint not found',
          404,
          details,
        );
      }
      if (error.status === 409) {
        return new ApplicationError(
          'MAGAZORD_PRICE_CONFLICT',
          'Magazord price request conflict',
          409,
          details,
        );
      }
      return new ApplicationError(
        'MAGAZORD_PRICE_EXTERNAL_ERROR',
        'Magazord price request failed',
        502,
        details,
      );
    }
    return error instanceof Error ? error : new MagazordPriceApiError();
  }
}

function toProviderErrorDetails(error: ExternalHttpError) {
  return {
    providerStatusCode: error.status,
    providerErrorCode: error.code,
    providerErrorMessage: error.message,
    providerPath: extractPathFromUrl(error.url),
    method: error.method,
    requestId: error.requestId,
    durationMs: error.durationMs,
    retryable: error.retryable,
    sanitizedProviderBody: error.responseBodyMasked,
  };
}

function extractPathFromUrl(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return url;
  }
}
