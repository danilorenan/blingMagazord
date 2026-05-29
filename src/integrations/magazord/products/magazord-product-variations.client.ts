import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../../config/app-config.service';
import { ExternalHttpError } from '../../../http/external-http-client.errors';
import { ExternalHttpTransport, SleepFunction } from '../../../http/external-http-client.types';
import { MagazordHttpClientFactory } from '../http/magazord-http-client.factory';
import {
  MagazordProductVariationPayloadSchema,
  MagazordProductVariationResponseSchema,
  MagazordVariationLookupResponseSchema,
} from './magazord-variations.schemas';
import {
  MagazordProductVariationPayload,
  MagazordProductVariationResponse,
  MagazordVariationLookupResult,
} from './magazord-variations.types';
import {
  MagazordVariationConflictError,
  MagazordVariationExternalError,
  MagazordVariationNotFoundError,
  MagazordVariationValidationError,
} from './magazord-variations.errors';

export interface MagazordVariationClientOptions {
  transport?: ExternalHttpTransport;
  sleep?: SleepFunction;
  existingMagazordVariationId?: string;
}

export interface MagazordVariationUpsertResult {
  action: 'CREATED' | 'UPDATED';
  magazordVariationId: string;
  response: MagazordProductVariationResponse;
}

@Injectable()
export class MagazordProductVariationsClient {
  constructor(
    private readonly config: AppConfigService,
    private readonly httpClientFactory: MagazordHttpClientFactory,
  ) {}

  async findVariationBySku(
    accountId: string,
    parentMagazordProductId: string,
    variationSku: string,
    options: MagazordVariationClientOptions = {},
  ): Promise<MagazordVariationLookupResult> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    const path = this.config.magazordProductVariationBySkuPath
      .replace('{productId}', encodeURIComponent(parentMagazordProductId))
      .replace('{sku}', encodeURIComponent(variationSku));
    try {
      const response = await client.get<unknown>(path, { retryEnabled: false, maxRetries: 0 });
      return MagazordVariationLookupResponseSchema.parse(response.data);
    } catch (error) {
      if (error instanceof ExternalHttpError && error.status === 404) return { found: false };
      throw this.toSafeError(error);
    }
  }

  async getVariationById(
    accountId: string,
    parentMagazordProductId: string,
    magazordVariationId: string,
    options: MagazordVariationClientOptions = {},
  ): Promise<MagazordProductVariationResponse> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    const path = this.buildByIdPath(parentMagazordProductId, magazordVariationId);
    try {
      const response = await client.get<unknown>(path, { retryEnabled: false, maxRetries: 0 });
      return MagazordProductVariationResponseSchema.parse(response.data);
    } catch (error) {
      throw this.toSafeError(error);
    }
  }

  async createVariation(
    accountId: string,
    parentMagazordProductId: string,
    payload: MagazordProductVariationPayload,
    options: MagazordVariationClientOptions = {},
  ): Promise<MagazordProductVariationResponse> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    const parsedPayload = MagazordProductVariationPayloadSchema.parse(payload);
    const path = this.config.magazordProductVariationsPath.replace(
      '{productId}',
      encodeURIComponent(parentMagazordProductId),
    );
    try {
      const response = await client.post<unknown>(path, parsedPayload, { retryEnabled: true });
      return MagazordProductVariationResponseSchema.parse(response.data);
    } catch (error) {
      throw this.toSafeError(error);
    }
  }

  async updateVariation(
    accountId: string,
    parentMagazordProductId: string,
    magazordVariationId: string,
    payload: MagazordProductVariationPayload,
    options: MagazordVariationClientOptions = {},
  ): Promise<MagazordProductVariationResponse> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    const parsedPayload = MagazordProductVariationPayloadSchema.parse(payload);
    try {
      const response = await client.put<unknown>(
        this.buildByIdPath(parentMagazordProductId, magazordVariationId),
        parsedPayload,
        { retryEnabled: true },
      );
      return MagazordProductVariationResponseSchema.parse(response.data);
    } catch (error) {
      throw this.toSafeError(error);
    }
  }

  async upsertVariation(
    accountId: string,
    parentMagazordProductId: string,
    payload: MagazordProductVariationPayload,
    options: MagazordVariationClientOptions = {},
  ): Promise<MagazordVariationUpsertResult> {
    if (options.existingMagazordVariationId) {
      const response = await this.updateVariation(
        accountId,
        parentMagazordProductId,
        options.existingMagazordVariationId,
        payload,
        options,
      );
      return { action: 'UPDATED', magazordVariationId: response.id, response };
    }
    const lookup = await this.findVariationBySku(
      accountId,
      parentMagazordProductId,
      payload.codigo,
      options,
    );
    if (lookup.found && lookup.magazordVariationId) {
      const response = await this.updateVariation(
        accountId,
        parentMagazordProductId,
        lookup.magazordVariationId,
        payload,
        options,
      );
      return { action: 'UPDATED', magazordVariationId: response.id, response };
    }
    try {
      const response = await this.createVariation(
        accountId,
        parentMagazordProductId,
        payload,
        options,
      );
      return { action: 'CREATED', magazordVariationId: response.id, response };
    } catch (error) {
      if (error instanceof MagazordVariationConflictError) {
        const conflictLookup = await this.findVariationBySku(
          accountId,
          parentMagazordProductId,
          payload.codigo,
          options,
        );
        if (conflictLookup.found && conflictLookup.magazordVariationId) {
          const response = await this.updateVariation(
            accountId,
            parentMagazordProductId,
            conflictLookup.magazordVariationId,
            payload,
            options,
          );
          return { action: 'UPDATED', magazordVariationId: response.id, response };
        }
      }
      throw error;
    }
  }

  private buildByIdPath(parentMagazordProductId: string, magazordVariationId: string): string {
    return this.config.magazordProductVariationByIdPath
      .replace('{productId}', encodeURIComponent(parentMagazordProductId))
      .replace('{variationId}', encodeURIComponent(magazordVariationId));
  }

  private toSafeError(error: unknown): Error {
    if (error instanceof ExternalHttpError) {
      if (error.status === 400) return new MagazordVariationValidationError();
      if (error.status === 404) return new MagazordVariationNotFoundError();
      if (error.status === 409) return new MagazordVariationConflictError();
      return new MagazordVariationExternalError(error.retryable);
    }
    return error instanceof Error ? error : new MagazordVariationExternalError();
  }
}
