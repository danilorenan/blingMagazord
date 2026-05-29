import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../../config/app-config.service';
import { ExternalHttpError } from '../../../http/external-http-client.errors';
import { ExternalHttpTransport, SleepFunction } from '../../../http/external-http-client.types';
import { MagazordHttpClientFactory } from '../http/magazord-http-client.factory';
import {
  MagazordImageLookupResponseSchema,
  MagazordProductImagePayloadSchema,
  MagazordProductImageResponseSchema,
} from './magazord-images.schemas';
import {
  MagazordImageLookupResult,
  MagazordProductImagePayload,
  MagazordProductImageResponse,
} from './magazord-images.types';
import {
  MagazordImageConflictError,
  MagazordImageExternalError,
  MagazordImageNotFoundError,
  MagazordImageValidationError,
} from './magazord-images.errors';

export interface MagazordImageClientOptions {
  transport?: ExternalHttpTransport;
  sleep?: SleepFunction;
  existingMagazordImageId?: string;
}

export interface MagazordImageUpsertResult {
  action: 'CREATED' | 'UPDATED';
  magazordImageId: string;
  response: MagazordProductImageResponse;
}

@Injectable()
export class MagazordProductImagesClient {
  constructor(
    private readonly config: AppConfigService,
    private readonly httpClientFactory: MagazordHttpClientFactory,
  ) {}

  async listImages(
    accountId: string,
    productId: string,
    options: MagazordImageClientOptions = {},
  ): Promise<MagazordProductImageResponse[]> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    const response = await client.get<unknown>(this.buildListPath(productId), {
      retryEnabled: false,
      maxRetries: 0,
    });
    return extractList(response.data).map((item) => MagazordProductImageResponseSchema.parse(item));
  }

  async findImageBySourceHashOrUrl(
    accountId: string,
    productId: string,
    sourceUrl: string,
    options: MagazordImageClientOptions = {},
  ): Promise<MagazordImageLookupResult> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    const path = this.config.magazordProductImageByUrlPath
      .replace('{productId}', encodeURIComponent(productId))
      .replace('{url}', encodeURIComponent(sourceUrl));
    try {
      const response = await client.get<unknown>(path, { retryEnabled: false, maxRetries: 0 });
      return MagazordImageLookupResponseSchema.parse(response.data);
    } catch (error) {
      if (error instanceof ExternalHttpError && error.status === 404) return { found: false };
      throw this.toSafeError(error);
    }
  }

  async getImageById(
    accountId: string,
    productId: string,
    imageId: string,
    options: MagazordImageClientOptions = {},
  ): Promise<MagazordProductImageResponse> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    try {
      const response = await client.get<unknown>(this.buildByIdPath(productId, imageId), {
        retryEnabled: false,
        maxRetries: 0,
      });
      return MagazordProductImageResponseSchema.parse(response.data);
    } catch (error) {
      throw this.toSafeError(error);
    }
  }

  async createImage(
    accountId: string,
    productId: string,
    payload: MagazordProductImagePayload,
    options: MagazordImageClientOptions = {},
  ): Promise<MagazordProductImageResponse> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    try {
      const response = await client.post<unknown>(
        this.buildListPath(productId),
        MagazordProductImagePayloadSchema.parse(payload),
        { retryEnabled: true },
      );
      return MagazordProductImageResponseSchema.parse(response.data);
    } catch (error) {
      throw this.toSafeError(error);
    }
  }

  async updateImage(
    accountId: string,
    productId: string,
    imageId: string,
    payload: MagazordProductImagePayload,
    options: MagazordImageClientOptions = {},
  ): Promise<MagazordProductImageResponse> {
    const client = await this.httpClientFactory.createForAccount(
      accountId,
      options.transport,
      options.sleep,
    );
    try {
      const response = await client.put<unknown>(
        this.buildByIdPath(productId, imageId),
        MagazordProductImagePayloadSchema.parse(payload),
        { retryEnabled: true },
      );
      return MagazordProductImageResponseSchema.parse(response.data);
    } catch (error) {
      throw this.toSafeError(error);
    }
  }

  async upsertImage(
    accountId: string,
    productId: string,
    payload: MagazordProductImagePayload,
    options: MagazordImageClientOptions = {},
  ): Promise<MagazordImageUpsertResult> {
    if (options.existingMagazordImageId) {
      const response = await this.updateImage(
        accountId,
        productId,
        options.existingMagazordImageId,
        payload,
        options,
      );
      return { action: 'UPDATED', magazordImageId: response.id, response };
    }

    const lookup = await this.findImageBySourceHashOrUrl(
      accountId,
      productId,
      payload.url,
      options,
    );
    if (lookup.found && lookup.magazordImageId) {
      const response = await this.updateImage(
        accountId,
        productId,
        lookup.magazordImageId,
        payload,
        options,
      );
      return { action: 'UPDATED', magazordImageId: response.id, response };
    }

    try {
      const response = await this.createImage(accountId, productId, payload, options);
      return { action: 'CREATED', magazordImageId: response.id, response };
    } catch (error) {
      if (error instanceof MagazordImageConflictError) {
        const conflictLookup = await this.findImageBySourceHashOrUrl(
          accountId,
          productId,
          payload.url,
          options,
        );
        if (conflictLookup.found && conflictLookup.magazordImageId) {
          const response = await this.updateImage(
            accountId,
            productId,
            conflictLookup.magazordImageId,
            payload,
            options,
          );
          return { action: 'UPDATED', magazordImageId: response.id, response };
        }
      }
      throw error;
    }
  }

  private buildListPath(productId: string): string {
    return this.config.magazordProductImagesPath.replace(
      '{productId}',
      encodeURIComponent(productId),
    );
  }

  private buildByIdPath(productId: string, imageId: string): string {
    return this.config.magazordProductImageByIdPath
      .replace('{productId}', encodeURIComponent(productId))
      .replace('{imageId}', encodeURIComponent(imageId));
  }

  private toSafeError(error: unknown): Error {
    if (error instanceof ExternalHttpError) {
      if (error.status === 400) return new MagazordImageValidationError();
      if (error.status === 404) return new MagazordImageNotFoundError();
      if (error.status === 409) return new MagazordImageConflictError();
      return new MagazordImageExternalError(error.retryable);
    }
    return error instanceof Error ? error : new MagazordImageExternalError();
  }
}

function extractList(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (!isRecord(value)) return [];
  for (const key of ['data', 'dados', 'imagens', 'images']) {
    const candidate = value[key];
    if (Array.isArray(candidate)) return candidate;
  }
  if (isRecord(value.retorno)) return extractList(value.retorno);
  return [];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
