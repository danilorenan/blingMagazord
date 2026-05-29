import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../../config/app-config.service';
import { ExternalHttpError } from '../../../http/external-http-client.errors';
import { ExternalHttpTransport, SleepFunction } from '../../../http/external-http-client.types';
import { MagazordHttpClientFactory } from '../http/magazord-http-client.factory';
import {
  MagazordProductLookupResponseSchema,
  MagazordProductResponseSchema,
  MagazordSimpleProductPayloadSchema,
} from './magazord-products.schemas';
import {
  MagazordProductLookupResult,
  MagazordProductResponse,
  MagazordSimpleProductPayload,
} from './magazord-products.types';
import {
  MagazordProductConflictError,
  MagazordProductExternalError,
  MagazordProductAuthOrPermissionError,
  MagazordProductNotFoundError,
  MagazordProductValidationError,
} from './magazord-products.errors';

export interface MagazordProductClientOptions {
  transport?: ExternalHttpTransport;
  sleep?: SleepFunction;
  retryEnabled?: boolean;
}

export interface MagazordProductUpsertResult {
  action: 'CREATED' | 'UPDATED';
  magazordProductId: string;
  response: MagazordProductResponse;
}

export interface MagazordParentProductPayload {
  codigo: string;
  nome: string;
  marca: number;
  tipo: number;
  origemFiscal: number;
  ativo: boolean;
  categorias: number[];
  derivacoes: number[];
  produtoLoja: { loja: number }[];
}

export interface MagazordParentProductReadResult {
  found: boolean;
  providerPath: string;
  statusCode?: number;
  response?: unknown;
  requestId?: string;
  durationMs?: number;
}

export interface MagazordProductDerivativeReadResult {
  found: boolean;
  providerPath: string;
  statusCode?: number;
  response?: unknown;
  requestId?: string;
  durationMs?: number;
}

export interface MagazordParentProductCreateResult {
  providerPath: string;
  statusCode: number;
  response: unknown;
  requestId: string;
  durationMs: number;
}

export interface MagazordProductDerivativePayload {
  codigo: string;
  nome: string;
  ativo: boolean;
  derivacoes: {
    derivacao: number;
    derivacaoItemId: number;
    valor: string;
  }[];
  lojas: number[];
}

export interface MagazordProductDerivativeCreateResult {
  providerPath: string;
  statusCode: number;
  response: unknown;
  requestId: string;
  durationMs: number;
}

export interface MagazordMediaUploadPayload {
  tipo: number;
  plataforma: number;
  tipoMidia: number;
  midiaFile: string;
  nomeArquivo: string;
}

export interface MagazordMediaUploadResult {
  providerPath: string;
  statusCode: number;
  response: unknown;
  requestId: string;
  durationMs: number;
}

export interface MagazordDerivativeMediaRelationResult {
  providerPath: string;
  statusCode: number;
  response: unknown;
  requestId: string;
  durationMs: number;
}

export interface MagazordDerivativeMediaReadResult {
  found: boolean;
  providerPath: string;
  statusCode?: number;
  response?: unknown;
  requestId?: string;
  durationMs?: number;
}

@Injectable()
export class MagazordProductsClient {
  constructor(
    private readonly config: AppConfigService,
    private readonly httpClientFactory: MagazordHttpClientFactory,
  ) {}

  async findProductBySku(
    accountId: string,
    sku: string,
    options: MagazordProductClientOptions = {},
  ): Promise<MagazordProductLookupResult> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    const path = this.config.magazordProductBySkuPath.replace('{sku}', encodeURIComponent(sku));

    try {
      const response = await client.get<unknown>(path, { retryEnabled: false, maxRetries: 0 });
      return MagazordProductLookupResponseSchema.parse(response.data);
    } catch (error) {
      if (error instanceof ExternalHttpError && error.status === 404) {
        return { found: false };
      }
      throw this.toSafeError(error);
    }
  }

  async getProductById(
    accountId: string,
    magazordProductId: string,
    options: MagazordProductClientOptions = {},
  ): Promise<MagazordProductResponse> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    const path = this.config.magazordProductByIdPath.replace(
      '{id}',
      encodeURIComponent(magazordProductId),
    );

    try {
      const response = await client.get<unknown>(path, { retryEnabled: false, maxRetries: 0 });
      return MagazordProductResponseSchema.parse(response.data);
    } catch (error) {
      throw this.toSafeError(error);
    }
  }

  async createSimpleProduct(
    accountId: string,
    payload: MagazordSimpleProductPayload,
    options: MagazordProductClientOptions = {},
  ): Promise<MagazordProductResponse> {
    const parsedPayload = MagazordSimpleProductPayloadSchema.parse(payload);
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );

    try {
      const response = await client.post<unknown>(this.config.magazordProductsPath, parsedPayload, {
        retryEnabled: options.retryEnabled ?? true,
      });
      return MagazordProductResponseSchema.parse(response.data);
    } catch (error) {
      throw this.toSafeError(error);
    }
  }

  async findParentProductByCode(
    accountId: string,
    parentProductCode: string,
    options: MagazordProductClientOptions = {},
  ): Promise<MagazordParentProductReadResult> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    const path = `/api/v2/site/produto/${encodeURIComponent(parentProductCode)}`;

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

  async createParentProduct(
    accountId: string,
    payload: MagazordParentProductPayload,
    options: MagazordProductClientOptions = {},
  ): Promise<MagazordParentProductCreateResult> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    const path = '/api/v2/site/produto';

    try {
      const response = await client.post<unknown>(path, payload, {
        retryEnabled: options.retryEnabled ?? false,
        maxRetries: 0,
      });
      return {
        providerPath: path,
        statusCode: response.status,
        response: response.data,
        requestId: response.requestId,
        durationMs: response.durationMs,
      };
    } catch (error) {
      throw this.toSafeError(error);
    }
  }

  async findProductDerivativeByCode(
    accountId: string,
    parentProductCode: string,
    derivativeProductCode: string,
    options: MagazordProductClientOptions = {},
  ): Promise<MagazordProductDerivativeReadResult> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    const path = `/api/v2/site/produto/${encodeURIComponent(
      parentProductCode,
    )}/derivacao/${encodeURIComponent(derivativeProductCode)}`;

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

  async createProductDerivative(
    accountId: string,
    parentProductCode: string,
    payload: MagazordProductDerivativePayload,
    options: MagazordProductClientOptions = {},
  ): Promise<MagazordProductDerivativeCreateResult> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    const path = `/api/v2/site/produto/${encodeURIComponent(parentProductCode)}/derivacao`;

    try {
      const response = await client.post<unknown>(path, payload, {
        retryEnabled: options.retryEnabled ?? false,
        maxRetries: 0,
      });
      return {
        providerPath: path,
        statusCode: response.status,
        response: response.data,
        requestId: response.requestId,
        durationMs: response.durationMs,
      };
    } catch (error) {
      throw this.toSafeError(error);
    }
  }

  async uploadMedia(
    accountId: string,
    payload: MagazordMediaUploadPayload,
    options: MagazordProductClientOptions = {},
  ): Promise<MagazordMediaUploadResult> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    const path = '/api/v2/site/midia/upload';

    try {
      const response = await client.post<unknown>(path, payload, {
        retryEnabled: options.retryEnabled ?? false,
        maxRetries: 0,
      });
      return {
        providerPath: path,
        statusCode: response.status,
        response: response.data,
        requestId: response.requestId,
        durationMs: response.durationMs,
      };
    } catch (error) {
      throw this.toSafeError(error);
    }
  }

  async relateDerivativeMedia(
    accountId: string,
    parentProductCode: string,
    derivativeProductCode: string,
    payload: { midiaId: (number | string)[] },
    options: MagazordProductClientOptions = {},
  ): Promise<MagazordDerivativeMediaRelationResult> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    const path = `/api/v2/site/produto/${encodeURIComponent(
      parentProductCode,
    )}/derivacao/${encodeURIComponent(derivativeProductCode)}/midia`;

    try {
      const response = await client.post<unknown>(path, payload, {
        retryEnabled: options.retryEnabled ?? false,
        maxRetries: 0,
      });
      return {
        providerPath: path,
        statusCode: response.status,
        response: response.data,
        requestId: response.requestId,
        durationMs: response.durationMs,
      };
    } catch (error) {
      throw this.toSafeError(error);
    }
  }

  async listDerivativeMedia(
    accountId: string,
    parentProductCode: string,
    derivativeProductCode: string,
    options: MagazordProductClientOptions = {},
  ): Promise<MagazordDerivativeMediaReadResult> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    const path = `/api/v2/site/produto/${encodeURIComponent(
      parentProductCode,
    )}/derivacao/${encodeURIComponent(derivativeProductCode)}/midia`;

    try {
      const response = await client.get<unknown>(path, {
        retryEnabled: false,
        maxRetries: 0,
        query: { limit: 20 },
      });
      return {
        found: hasProviderData(response.data),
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

  async updateSimpleProduct(
    accountId: string,
    magazordProductId: string,
    payload: MagazordSimpleProductPayload,
    options: MagazordProductClientOptions = {},
  ): Promise<MagazordProductResponse> {
    const parsedPayload = MagazordSimpleProductPayloadSchema.parse(payload);
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    const path = this.config.magazordProductByIdPath.replace(
      '{id}',
      encodeURIComponent(magazordProductId),
    );

    try {
      const response = await client.put<unknown>(path, parsedPayload, { retryEnabled: true });
      return MagazordProductResponseSchema.parse(response.data);
    } catch (error) {
      throw this.toSafeError(error);
    }
  }

  async upsertSimpleProduct(
    accountId: string,
    payload: MagazordSimpleProductPayload,
    options: MagazordProductClientOptions & { existingMagazordProductId?: string } = {},
  ): Promise<MagazordProductUpsertResult> {
    if (options.existingMagazordProductId) {
      const response = await this.updateSimpleProduct(
        accountId,
        options.existingMagazordProductId,
        payload,
        options,
      );
      return {
        action: 'UPDATED',
        magazordProductId: response.id,
        response,
      };
    }

    const lookup = await this.findProductBySku(accountId, payload.codigo, options);
    if (lookup.found && lookup.magazordProductId) {
      const response = await this.updateSimpleProduct(
        accountId,
        lookup.magazordProductId,
        payload,
        options,
      );
      return { action: 'UPDATED', magazordProductId: response.id, response };
    }

    try {
      const response = await this.createSimpleProduct(accountId, payload, options);
      return { action: 'CREATED', magazordProductId: response.id, response };
    } catch (error) {
      if (error instanceof MagazordProductConflictError) {
        const conflictLookup = await this.findProductBySku(accountId, payload.codigo, options);
        if (conflictLookup.found && conflictLookup.magazordProductId) {
          const response = await this.updateSimpleProduct(
            accountId,
            conflictLookup.magazordProductId,
            payload,
            options,
          );
          return { action: 'UPDATED', magazordProductId: response.id, response };
        }
      }

      throw error;
    }
  }

  private toSafeError(error: unknown): Error {
    if (error instanceof ExternalHttpError) {
      const details = toProviderErrorDetails(error);
      if (error.status === 400 || error.status === 422) {
        return new MagazordProductValidationError('Magazord product payload rejected', details);
      }
      if (error.status === 401 || error.status === 403) {
        return new MagazordProductAuthOrPermissionError(details);
      }
      if (error.status === 404) return new MagazordProductNotFoundError(details);
      if (error.status === 409) return new MagazordProductConflictError(details);
      return new MagazordProductExternalError(
        'Magazord product request failed',
        error.retryable,
        details,
      );
    }

    if (error instanceof Error) {
      return error;
    }

    return new MagazordProductExternalError();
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

function hasProviderData(value: unknown): boolean {
  if (Array.isArray(value)) return value.length > 0;
  if (!isRecord(value)) return value !== null && value !== undefined;
  const data = value.data;
  if (Array.isArray(data)) return data.length > 0;
  if (isRecord(data)) return Object.keys(data).length > 0;
  if (data !== null && data !== undefined) return true;
  const total = value.total ?? value.totalRegistros ?? value.count;
  if (typeof total === 'number') return total > 0;
  if (typeof total === 'string') return Number(total) > 0;
  return false;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
