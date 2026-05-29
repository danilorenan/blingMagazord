import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../../config/app-config.service';
import { ExternalHttpError } from '../../../http/external-http-client.errors';
import { MagazordHttpClientFactory } from '../http/magazord-http-client.factory';
import {
  MagazordInvoiceLookupResponseSchema,
  MagazordInvoicePayloadSchema,
  MagazordInvoiceResponseSchema,
} from './magazord-invoices.schemas';
import {
  MagazordInvoiceClientOptions,
  MagazordInvoiceLookupResult,
  MagazordInvoicePayload,
  MagazordInvoiceResponse,
  MagazordInvoiceUpsertResult,
} from './magazord-invoices.types';
import {
  MagazordInvoiceApiError,
  MagazordInvoiceConflictError,
  MagazordInvoiceNotFoundError,
  MagazordInvoiceValidationError,
} from './magazord-invoices.errors';

@Injectable()
export class MagazordInvoicesClient {
  constructor(
    private readonly config: AppConfigService,
    private readonly httpClientFactory: MagazordHttpClientFactory,
  ) {}

  async findInvoiceByAccessKey(
    accountId: string,
    accessKey: string,
    options: MagazordInvoiceClientOptions = {},
  ): Promise<MagazordInvoiceLookupResult> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    const path = this.config.magazordInvoiceByAccessKeyPath.replace(
      '{accessKey}',
      encodeURIComponent(accessKey),
    );
    try {
      const response = await client.get<unknown>(path, { retryEnabled: false, maxRetries: 0 });
      return MagazordInvoiceLookupResponseSchema.parse(response.data);
    } catch (error) {
      if (error instanceof ExternalHttpError && error.status === 404) return { found: false };
      throw this.toSafeError(error);
    }
  }

  async getInvoiceById(
    accountId: string,
    magazordInvoiceId: string,
    options: MagazordInvoiceClientOptions = {},
  ): Promise<MagazordInvoiceResponse> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    const path = this.config.magazordInvoiceByIdPath.replace(
      '{id}',
      encodeURIComponent(magazordInvoiceId),
    );
    try {
      const response = await client.get<unknown>(path, { retryEnabled: false, maxRetries: 0 });
      return MagazordInvoiceResponseSchema.parse(response.data);
    } catch (error) {
      throw this.toSafeError(error);
    }
  }

  async sendInvoice(
    accountId: string,
    payload: MagazordInvoicePayload,
    options: MagazordInvoiceClientOptions = {},
  ): Promise<MagazordInvoiceResponse> {
    const parsedPayload = MagazordInvoicePayloadSchema.parse(payload);
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    try {
      const path = parsedPayload.orderId
        ? this.config.magazordOrderInvoicePath.replace(
            '{orderId}',
            encodeURIComponent(parsedPayload.orderId),
          )
        : this.config.magazordInvoicesPath;
      const response = await client.post<unknown>(path, parsedPayload, { retryEnabled: true });
      return MagazordInvoiceResponseSchema.parse(response.data);
    } catch (error) {
      throw this.toSafeError(error);
    }
  }

  async upsertInvoice(
    accountId: string,
    payload: MagazordInvoicePayload,
    options: MagazordInvoiceClientOptions = {},
  ): Promise<MagazordInvoiceUpsertResult> {
    const parsedPayload = MagazordInvoicePayloadSchema.parse(payload);
    const lookup = await this.findInvoiceByAccessKey(accountId, parsedPayload.accessKey, options);
    if (lookup.found) {
      return { action: 'SKIPPED', magazordInvoiceId: lookup.magazordInvoiceId, response: lookup };
    }

    try {
      const response = await this.sendInvoice(accountId, parsedPayload, options);
      return { action: 'SENT', magazordInvoiceId: response.id, response };
    } catch (error) {
      if (error instanceof MagazordInvoiceConflictError) {
        const conflictLookup = await this.findInvoiceByAccessKey(
          accountId,
          parsedPayload.accessKey,
          options,
        );
        if (conflictLookup.found) {
          return {
            action: 'SKIPPED',
            magazordInvoiceId: conflictLookup.magazordInvoiceId,
            response: conflictLookup,
          };
        }
      }
      throw error;
    }
  }

  private toSafeError(error: unknown): Error {
    if (error instanceof ExternalHttpError) {
      if (error.status === 400) return new MagazordInvoiceValidationError();
      if (error.status === 404) return new MagazordInvoiceNotFoundError();
      if (error.status === 409) return new MagazordInvoiceConflictError();
      if (error.status === 401 || error.status === 403) {
        return new MagazordInvoiceApiError('Magazord invoice authentication failed', false);
      }
      return new MagazordInvoiceApiError('Magazord invoice request failed', error.retryable);
    }
    return error instanceof Error ? error : new MagazordInvoiceApiError();
  }
}
