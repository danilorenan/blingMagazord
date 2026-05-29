import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../../config/app-config.service';
import { ExternalHttpError } from '../../../http/external-http-client.errors';
import { BlingTokenService } from '../auth/bling-token.service';
import { BlingHttpClientFactory } from '../http/bling-http-client.factory';
import {
  BlingOrderDetailResponseSchema,
  BlingOrderListResponseSchema,
  BlingOrderPayloadSchema,
} from './bling-orders.schemas';
import {
  BlingOrderClientOptions,
  BlingOrderDetailReadResult,
  BlingOrderListReadResult,
  BlingOrderLookupResult,
  BlingOrderPayload,
  BlingOrderResponse,
  BlingOrderUpsertResult,
} from './bling-orders.types';
import {
  BlingOrderApiError,
  BlingOrderConflictError,
  BlingOrderNotFoundError,
  BlingOrderProviderSuccessIdMissingError,
  BlingOrderValidationError,
} from './bling-orders.errors';

@Injectable()
export class BlingOrdersClient {
  constructor(
    private readonly config: AppConfigService,
    private readonly tokenService: BlingTokenService,
    private readonly httpClientFactory: BlingHttpClientFactory,
  ) {}

  async findOrderByExternalReference(
    accountId: string,
    externalReference: string,
    options: BlingOrderClientOptions = {},
  ): Promise<BlingOrderLookupResult> {
    const { client, headers } = await this.createAuthenticatedClient(accountId, options);
    const path = this.config.blingOrderByExternalReferencePath.replace(
      '{externalReference}',
      encodeURIComponent(externalReference),
    );

    try {
      const response = await client.get<unknown>(path, {
        headers,
        retryEnabled: false,
        maxRetries: 0,
      });
      const expectedReference = normalizeExternalReference(externalReference);
      const orders = BlingOrderListResponseSchema.parse(response.data);
      const exactOrder = orders.find(
        (order) => normalizeExternalReference(order.numeroLoja) === expectedReference,
      );
      if (!exactOrder) return { found: false };
      return {
        found: true,
        blingOrderId: exactOrder.id,
        externalReference: exactOrder.numeroLoja,
        rawPayload: exactOrder.rawPayload,
      };
    } catch (error) {
      if (error instanceof ExternalHttpError && error.status === 404) {
        return { found: false };
      }
      throw this.toSafeError(error);
    }
  }

  async getOrderById(
    accountId: string,
    blingOrderId: string,
    options: BlingOrderClientOptions = {},
  ): Promise<BlingOrderResponse> {
    const { client, headers } = await this.createAuthenticatedClient(accountId, options);
    const path = this.config.blingOrderByIdPath.replace('{id}', encodeURIComponent(blingOrderId));

    try {
      const response = await client.get<unknown>(path, {
        headers,
        retryEnabled: false,
        maxRetries: 0,
      });
      return BlingOrderDetailResponseSchema.parse(response.data);
    } catch (error) {
      throw this.toSafeError(error);
    }
  }

  async listOrdersByExternalReference(
    accountId: string,
    externalReference: string,
    options: BlingOrderClientOptions = {},
  ): Promise<BlingOrderListReadResult> {
    const { client, headers } = await this.createAuthenticatedClient(accountId, options);
    const path = this.config.blingOrderByExternalReferencePath.replace(
      '{externalReference}',
      encodeURIComponent(externalReference),
    );

    try {
      const response = await client.get<unknown>(path, {
        headers,
        retryEnabled: false,
        maxRetries: 0,
      });
      const orders = BlingOrderListResponseSchema.parse(response.data);
      return {
        found: orders.length > 0,
        count: orders.length,
        orders,
        request: {
          providerName: 'BLING',
          status: response.status,
          durationMs: response.durationMs,
        },
      };
    } catch (error) {
      if (error instanceof ExternalHttpError && error.status === 404) {
        return {
          found: false,
          count: 0,
          orders: [],
          request: {
            providerName: 'BLING',
            status: 404,
            durationMs: error.durationMs,
          },
        };
      }
      throw this.toSafeError(error);
    }
  }

  async readOrderById(
    accountId: string,
    blingOrderId: string,
    options: BlingOrderClientOptions = {},
  ): Promise<BlingOrderDetailReadResult> {
    const { client, headers } = await this.createAuthenticatedClient(accountId, options);
    const path = this.config.blingOrderByIdPath.replace('{id}', encodeURIComponent(blingOrderId));

    try {
      const response = await client.get<unknown>(path, {
        headers,
        retryEnabled: false,
        maxRetries: 0,
      });
      return {
        found: true,
        order: BlingOrderDetailResponseSchema.parse(response.data),
        request: {
          providerName: 'BLING',
          status: response.status,
          durationMs: response.durationMs,
        },
      };
    } catch (error) {
      if (error instanceof ExternalHttpError && error.status === 404) {
        return {
          found: false,
          request: {
            providerName: 'BLING',
            status: 404,
            durationMs: error.durationMs,
          },
        };
      }
      throw this.toSafeError(error);
    }
  }

  async createOrder(
    accountId: string,
    payload: BlingOrderPayload,
    options: BlingOrderClientOptions = {},
  ): Promise<BlingOrderResponse> {
    const parsedPayload = BlingOrderPayloadSchema.parse(payload);
    const { client, headers } = await this.createAuthenticatedClient(accountId, options);

    try {
      const response = await client.post<unknown>(this.config.blingOrdersPath, parsedPayload, {
        headers: { ...headers, 'content-type': 'application/json' },
        retryEnabled: true,
      });
      return this.parseCreateOrderResponse(response.data, parsedPayload.numeroLoja);
    } catch (error) {
      throw this.toSafeError(error);
    }
  }

  async upsertOrder(
    accountId: string,
    payload: BlingOrderPayload,
    options: BlingOrderClientOptions = {},
  ): Promise<BlingOrderUpsertResult> {
    const parsedPayload = BlingOrderPayloadSchema.parse(payload);
    const lookup = await this.findOrderByExternalReference(
      accountId,
      parsedPayload.numeroLoja,
      options,
    );

    if (lookup.found && lookup.blingOrderId) {
      return { action: 'SKIPPED', blingOrderId: lookup.blingOrderId, response: lookup };
    }

    try {
      const response = await this.createOrder(accountId, parsedPayload, options);
      return { action: 'CREATED', blingOrderId: response.id, response };
    } catch (error) {
      if (error instanceof BlingOrderProviderSuccessIdMissingError) {
        const successLookup = await this.findOrderByExternalReference(
          accountId,
          parsedPayload.numeroLoja,
          options,
        );
        if (successLookup.found && successLookup.blingOrderId) {
          return {
            action: 'LINKED_AFTER_PROVIDER_SUCCESS',
            blingOrderId: successLookup.blingOrderId,
            response: successLookup,
          };
        }

        throw new BlingOrderProviderSuccessIdMissingError({
          ...asRecord(error.details),
          postSucceeded: true,
          lookupByNumeroLojaFound: false,
          numeroLoja: parsedPayload.numeroLoja,
          nextRecommendedAction:
            'Do not re-execute automatically; verify the Bling order manually by numeroLoja before retry.',
        });
      }

      if (error instanceof BlingOrderConflictError) {
        const conflictLookup = await this.findOrderByExternalReference(
          accountId,
          parsedPayload.numeroLoja,
          options,
        );
        if (conflictLookup.found && conflictLookup.blingOrderId) {
          return {
            action: 'SKIPPED',
            blingOrderId: conflictLookup.blingOrderId,
            response: conflictLookup,
          };
        }
      }

      throw error;
    }
  }

  private async createAuthenticatedClient(accountId: string, options: BlingOrderClientOptions) {
    const token = await this.tokenService.getValidAccessToken(accountId);
    return {
      client: this.httpClientFactory.createApiClient(options.transport, options.sleep),
      headers: { authorization: `Bearer ${token}` },
    };
  }

  private toSafeError(error: unknown): Error {
    if (error instanceof ExternalHttpError) {
      if (error.status === 400 || error.status === 422) {
        return new BlingOrderValidationError('Bling order validation failed', {
          providerName: error.providerName,
          providerStatus: error.status,
          providerErrorCode: extractProviderErrorCode(error.responseBodyMasked),
          providerMessage: extractProviderMessage(error.responseBodyMasked),
          providerValidationErrors: extractProviderValidationErrors(error.responseBodyMasked),
          externalRequestId: error.requestId,
          providerPath: extractPath(error.url),
          operation: error.method === 'POST' ? 'CREATE_BLING_ORDER' : 'READ_BLING_ORDER',
          responseBody: sanitizeProviderBody(error.responseBodyMasked),
        });
      }
      if (error.status === 404) return new BlingOrderNotFoundError();
      if (error.status === 409) return new BlingOrderConflictError();
      if (error.status === 401 || error.status === 403) {
        return new BlingOrderApiError('Bling order authentication failed', false);
      }
      return new BlingOrderApiError('Bling order request failed', error.retryable);
    }

    if (error instanceof Error) {
      return error;
    }

    return new BlingOrderApiError();
  }

  private parseCreateOrderResponse(responseData: unknown, numeroLoja: string): BlingOrderResponse {
    try {
      return BlingOrderDetailResponseSchema.parse(responseData);
    } catch {
      throw new BlingOrderProviderSuccessIdMissingError({
        providerPath: this.config.blingOrdersPath,
        operation: 'CREATE_BLING_ORDER',
        numeroLoja,
        providerResponseShape: describeResponseShape(responseData),
        responseBody: sanitizeProviderBody(responseData),
        nextRecommendedAction:
          'Lookup the order by exact numeroLoja before deciding whether a retry is safe.',
      });
    }
  }
}

function normalizeExternalReference(value: string | undefined): string {
  return value?.trim() ?? '';
}

function extractPath(url: string): string {
  try {
    return new URL(url).pathname;
  } catch {
    return url;
  }
}

function extractProviderErrorCode(body: unknown): string | undefined {
  const record = asRecord(body);
  const error = asRecord(record.error);
  return toText(error.type ?? error.code ?? record.type ?? record.code ?? record.codigo);
}

function extractProviderMessage(body: unknown): string | undefined {
  const record = asRecord(body);
  const error = asRecord(record.error);
  return toText(
    error.message ??
      error.description ??
      record.message ??
      record.error_description ??
      record.descricao ??
      record.description,
  );
}

function extractProviderValidationErrors(body: unknown): unknown[] {
  const record = asRecord(body);
  const error = asRecord(record.error);
  const candidates = [
    error.fields,
    error.details,
    error.validationErrors,
    record.errors,
    record.campos,
    asRecord(record.data).errors,
  ];
  const value = candidates.find((candidate) => Array.isArray(candidate));
  return Array.isArray(value) ? value.map((item) => sanitizeProviderBody(item)) : [];
}

function sanitizeProviderBody(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => sanitizeProviderBody(item));
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, item]) => {
      const lower = key.toLowerCase();
      if (
        lower.includes('document') ||
        lower.includes('cpf') ||
        lower.includes('cnpj') ||
        lower.includes('email') ||
        lower.includes('telefone') ||
        lower.includes('phone') ||
        lower.includes('endereco') ||
        lower.includes('address') ||
        lower.includes('cep')
      ) {
        return [key, '[REDACTED]'];
      }
      return [key, sanitizeProviderBody(item)];
    }),
  );
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function toText(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return undefined;
}

function describeResponseShape(value: unknown): unknown {
  if (Array.isArray(value)) {
    return { type: 'array', length: value.length };
  }
  if (!value || typeof value !== 'object') {
    return { type: typeof value };
  }
  const record = value as Record<string, unknown>;
  const data = asRecord(record.data);
  return {
    type: 'object',
    topLevelKeys: Object.keys(record).slice(0, 30),
    dataKeys: Object.keys(data).slice(0, 30),
    hasTopLevelId: 'id' in record,
    hasDataId: 'id' in data,
    hasDataPedidoId: 'id' in asRecord(data.pedido),
  };
}
