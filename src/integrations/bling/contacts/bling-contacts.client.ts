import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../../config/app-config.service';
import { ExternalHttpError } from '../../../http/external-http-client.errors';
import { BlingTokenService } from '../auth/bling-token.service';
import { BlingHttpClientFactory } from '../http/bling-http-client.factory';
import {
  BlingContactListResponseSchema,
  BlingContactPayloadSchema,
  BlingContactResponseSchema,
} from './bling-contacts.schemas';
import {
  BlingContactReadMetadata,
  BlingContactResponse,
  BlingContactLookupResult,
  BlingContactPayload,
  BlingContactUpsertResult,
} from './bling-contacts.types';
import {
  BlingContactApiError,
  BlingContactConflictError,
  BlingContactValidationError,
} from './bling-contacts.errors';

@Injectable()
export class BlingContactsClient {
  constructor(
    private readonly config: AppConfigService,
    private readonly tokenService: BlingTokenService,
    private readonly httpClientFactory: BlingHttpClientFactory,
  ) {}

  async findContactByDocument(
    accountId: string,
    document: string,
  ): Promise<BlingContactLookupResult> {
    const documentDigits = onlyDigits(document);
    if (!documentDigits) {
      return {
        found: false,
        count: 0,
        contacts: [],
        request: { providerName: 'BLING' },
      };
    }

    const token = await this.tokenService.getValidAccessToken(accountId);
    const client = this.httpClientFactory.createApiClient();
    const path = this.config.blingContactsByDocumentPath.replace(
      '{document}',
      encodeURIComponent(documentDigits),
    );

    try {
      const response = await client.get<unknown>(path, {
        headers: { authorization: `Bearer ${token}` },
        retryEnabled: false,
        maxRetries: 0,
      });
      const contacts = BlingContactListResponseSchema.parse(response.data);
      const exactContact = contacts.find(
        (contact) => onlyDigits(contact.numeroDocumento) === documentDigits,
      );

      return {
        found: Boolean(exactContact),
        count: contacts.length,
        contacts,
        exactContact,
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
          contacts: [],
          request: { providerName: 'BLING', status: 404, durationMs: error.durationMs },
        };
      }
      throw this.toSafeError(error);
    }
  }

  async createContact(
    accountId: string,
    payload: BlingContactPayload,
  ): Promise<{ contact: BlingContactResponse; request: BlingContactReadMetadata }> {
    const parsedPayload = BlingContactPayloadSchema.parse(payload);
    const token = await this.tokenService.getValidAccessToken(accountId);
    const client = this.httpClientFactory.createApiClient();
    try {
      const response = await client.post<unknown>(this.config.blingContactsPath, parsedPayload, {
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        retryEnabled: false,
        maxRetries: 0,
      });

      return {
        contact: BlingContactResponseSchema.parse(extractContactPayload(response.data)),
        request: {
          providerName: 'BLING',
          status: response.status,
          durationMs: response.durationMs,
        },
      };
    } catch (error) {
      throw this.toSafeError(error);
    }
  }

  async upsertContactByDocument(
    accountId: string,
    payload: BlingContactPayload,
  ): Promise<BlingContactUpsertResult> {
    const parsedPayload = BlingContactPayloadSchema.parse(payload);
    const lookup = await this.findContactByDocument(accountId, parsedPayload.numeroDocumento);
    if (lookup.exactContact) {
      return {
        action: 'SKIPPED',
        foundBeforeCreate: true,
        blingContactId: lookup.exactContact.id,
        contact: lookup.exactContact,
        lookup,
        request: lookup.request,
      };
    }

    const created = await this.createContact(accountId, parsedPayload);
    return {
      action: 'CREATED',
      foundBeforeCreate: false,
      blingContactId: created.contact.id,
      contact: created.contact,
      lookup,
      request: created.request,
    };
  }

  private toSafeError(error: unknown): Error {
    if (error instanceof ExternalHttpError) {
      if (error.status === 400 || error.status === 422) {
        return new BlingContactValidationError('Bling contact validation failed', {
          providerName: error.providerName,
          providerStatus: error.status,
          providerErrorCode: extractProviderErrorCode(error.responseBodyMasked),
          providerMessage: extractProviderMessage(error.responseBodyMasked),
          providerValidationErrors: extractProviderValidationErrors(error.responseBodyMasked),
          externalRequestId: error.requestId,
          providerPath: extractPath(error.url),
          operation: error.method === 'POST' ? 'CREATE_BLING_CONTACT' : 'READ_BLING_CONTACT',
          responseBody: sanitizeProviderBody(error.responseBodyMasked),
        });
      }
      if (error.status === 409) return new BlingContactConflictError();
      if (error.status === 401 || error.status === 403) {
        return new BlingContactApiError('Bling contact authentication failed', false);
      }
      return new BlingContactApiError('Bling contact request failed', error.retryable);
    }
    return error instanceof Error ? error : new BlingContactApiError();
  }
}

function onlyDigits(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number'
    ? String(value).replace(/\D/g, '')
    : '';
}

function extractContactPayload(value: unknown): unknown {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
  const record = value as Record<string, unknown>;
  if (record.data && typeof record.data === 'object' && !Array.isArray(record.data)) {
    return record.data;
  }
  if (record.contato && typeof record.contato === 'object' && !Array.isArray(record.contato)) {
    return record.contato;
  }
  return value;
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
