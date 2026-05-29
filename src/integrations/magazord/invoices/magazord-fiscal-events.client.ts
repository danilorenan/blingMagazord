import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../../config/app-config.service';
import { ExternalHttpError } from '../../../http/external-http-client.errors';
import { MagazordHttpClientFactory } from '../http/magazord-http-client.factory';
import {
  MagazordFiscalEventLookupResponseSchema,
  MagazordFiscalEventPayloadSchema,
  MagazordFiscalEventResponseSchema,
} from './magazord-fiscal-events.schemas';
import {
  MagazordFiscalEventClientOptions,
  MagazordFiscalEventLookupResult,
  MagazordFiscalEventPayload,
  MagazordFiscalEventResponse,
  MagazordFiscalEventUpsertResult,
} from './magazord-fiscal-events.types';
import {
  MagazordFiscalEventApiError,
  MagazordFiscalEventConflictError,
  MagazordFiscalEventValidationError,
} from './magazord-fiscal-events.errors';

@Injectable()
export class MagazordFiscalEventsClient {
  constructor(
    private readonly config: AppConfigService,
    private readonly httpClientFactory: MagazordHttpClientFactory,
  ) {}

  async findFiscalEventByAccessKey(
    accountId: string,
    accessKey: string,
    options: MagazordFiscalEventClientOptions = {},
  ): Promise<MagazordFiscalEventLookupResult> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    const path = this.config.magazordInvoiceFiscalEventByAccessKeyPath.replace(
      '{accessKey}',
      encodeURIComponent(accessKey),
    );
    try {
      const response = await client.get<unknown>(path, { retryEnabled: false, maxRetries: 0 });
      return MagazordFiscalEventLookupResponseSchema.parse(response.data);
    } catch (error) {
      if (error instanceof ExternalHttpError && error.status === 404) return { found: false };
      throw this.toSafeError(error);
    }
  }

  async sendFiscalEvent(
    accountId: string,
    payload: MagazordFiscalEventPayload,
    options: MagazordFiscalEventClientOptions = {},
  ): Promise<MagazordFiscalEventResponse> {
    const parsedPayload = MagazordFiscalEventPayloadSchema.parse(payload);
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    const path = parsedPayload.invoiceId
      ? this.config.magazordInvoiceFiscalEventPath.replace(
          '{invoiceId}',
          encodeURIComponent(parsedPayload.invoiceId),
        )
      : this.config.magazordInvoiceFiscalEventByAccessKeyPath.replace(
          '{accessKey}',
          encodeURIComponent(parsedPayload.accessKey),
        );
    try {
      const response = await client.post<unknown>(path, parsedPayload, { retryEnabled: true });
      return MagazordFiscalEventResponseSchema.parse(response.data);
    } catch (error) {
      throw this.toSafeError(error);
    }
  }

  async sendInvoiceCancellation(
    accountId: string,
    invoiceId: string,
    payload: MagazordFiscalEventPayload,
    options: MagazordFiscalEventClientOptions = {},
  ): Promise<MagazordFiscalEventResponse> {
    const parsedPayload = MagazordFiscalEventPayloadSchema.parse({ ...payload, invoiceId });
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    const path = this.config.magazordInvoiceCancelPath.replace(
      '{invoiceId}',
      encodeURIComponent(invoiceId),
    );
    try {
      const response = await client.post<unknown>(path, parsedPayload, { retryEnabled: true });
      return MagazordFiscalEventResponseSchema.parse(response.data);
    } catch (error) {
      throw this.toSafeError(error);
    }
  }

  async upsertFiscalEvent(
    accountId: string,
    payload: MagazordFiscalEventPayload,
    options: MagazordFiscalEventClientOptions = {},
  ): Promise<MagazordFiscalEventUpsertResult> {
    const parsedPayload = MagazordFiscalEventPayloadSchema.parse(payload);
    const lookup = await this.findFiscalEventByAccessKey(
      accountId,
      parsedPayload.accessKey,
      options,
    );
    if (lookup.found) return { action: 'SKIPPED', eventId: lookup.eventId, response: lookup };

    try {
      const response =
        parsedPayload.eventType === 'INVOICE_CANCELED' && parsedPayload.invoiceId
          ? await this.sendInvoiceCancellation(
              accountId,
              parsedPayload.invoiceId,
              parsedPayload,
              options,
            )
          : await this.sendFiscalEvent(accountId, parsedPayload, options);
      return { action: 'SENT', eventId: response.id, response };
    } catch (error) {
      if (error instanceof MagazordFiscalEventConflictError) {
        const conflictLookup = await this.findFiscalEventByAccessKey(
          accountId,
          parsedPayload.accessKey,
          options,
        );
        if (conflictLookup.found) {
          return { action: 'SKIPPED', eventId: conflictLookup.eventId, response: conflictLookup };
        }
      }
      throw error;
    }
  }

  private toSafeError(error: unknown): Error {
    if (error instanceof ExternalHttpError) {
      if (error.status === 400) return new MagazordFiscalEventValidationError();
      if (error.status === 409) return new MagazordFiscalEventConflictError();
      if (error.status === 401 || error.status === 403) {
        return new MagazordFiscalEventApiError(
          'Magazord fiscal event authentication failed',
          false,
        );
      }
      return new MagazordFiscalEventApiError(
        'Magazord fiscal event request failed',
        error.retryable,
      );
    }
    return error instanceof Error ? error : new MagazordFiscalEventApiError();
  }
}
