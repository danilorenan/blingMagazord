import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../../config/app-config.service';
import { ExternalHttpError } from '../../../http/external-http-client.errors';
import { MagazordAuthService } from '../auth/magazord-auth.service';
import {
  MagazordApiError,
  MagazordConnectionTestError,
  MagazordEndpointNotFoundError,
  MagazordForbiddenError,
  MagazordUnauthorizedError,
} from '../auth/magazord-auth.errors';
import { MagazordAuthStatus, MagazordConnectionTestResult } from '../auth/magazord-auth.types';
import { MagazordHttpClientFactory } from '../http/magazord-http-client.factory';

@Injectable()
export class MagazordDiagnosticsService {
  constructor(
    private readonly config: AppConfigService,
    private readonly authService: MagazordAuthService,
    private readonly httpClientFactory: MagazordHttpClientFactory,
  ) {}

  getAuthStatus(accountId: string): Promise<MagazordAuthStatus> {
    return this.authService.validateMagazordReadiness(accountId);
  }

  async testConnection(accountId: string): Promise<MagazordConnectionTestResult> {
    const testedPath = this.getSafeTestPath();
    const client = await this.httpClientFactory.createForAccount(accountId);

    try {
      const response = await client.get<unknown>(testedPath, {
        retryEnabled: false,
        maxRetries: 0,
      });

      return {
        accountId,
        ok: true,
        providerName: 'MAGAZORD',
        status: response.status,
        durationMs: response.durationMs,
        testedPath,
      };
    } catch (error) {
      throw this.toSafeDiagnosticError(error);
    }
  }

  getSafeTestPath(): string {
    const path = this.config.magazordTestConnectionPath;

    if (/^https?:\/\//i.test(path) || path.startsWith('//')) {
      throw new MagazordConnectionTestError('MAGAZORD_TEST_CONNECTION_PATH must be relative');
    }

    return path.startsWith('/') ? path : `/${path}`;
  }

  private toSafeDiagnosticError(error: unknown): Error {
    if (error instanceof ExternalHttpError) {
      if (error.status === 401) return new MagazordUnauthorizedError();
      if (error.status === 403) return new MagazordForbiddenError();
      if (error.status === 404) return new MagazordEndpointNotFoundError();
      if (
        ['NETWORK_ERROR', 'TIMEOUT', 'SERVICE_UNAVAILABLE', 'GATEWAY_TIMEOUT'].includes(error.code)
      ) {
        return new MagazordConnectionTestError('Magazord connection test is unavailable');
      }
      return new MagazordApiError();
    }

    return new MagazordConnectionTestError();
  }
}
