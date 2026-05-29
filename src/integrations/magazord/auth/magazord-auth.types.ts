import { MagazordAuthStrategy } from '@prisma/client';

export type { MagazordAuthStrategy };

export interface MagazordCredentials {
  accountId: string;
  baseUrl: string;
  apiToken: string;
  apiSecret?: string;
  authStrategy: MagazordAuthStrategy;
  active: boolean;
}

export interface MagazordAuthStatus {
  accountId: string;
  hasBaseUrl: boolean;
  hasApiToken: boolean;
  hasApiSecret: boolean;
  authStrategy: MagazordAuthStrategy;
  readyForMagazordApi: boolean;
  missing: string[];
  warnings: string[];
}

export interface MagazordConnectionTestResult {
  accountId: string;
  ok: boolean;
  providerName: 'MAGAZORD';
  status: number;
  durationMs: number;
  testedPath: string;
}
