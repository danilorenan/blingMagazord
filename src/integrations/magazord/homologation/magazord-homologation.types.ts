export const REAL_MAGAZORD_WRITE_CONFIRMATION_PHRASE = 'I_UNDERSTAND_THIS_WRITES_TO_MAGAZORD';

export interface MagazordRealWriteConfirmationInput {
  confirmRealMagazordWrite: boolean;
  confirmationPhrase: string;
  sku: string;
  force?: boolean;
}

export interface MagazordRealSyncGuardStatus {
  accountId?: string;
  sku?: string;
  realSyncEnabled: boolean;
  homologationMode: boolean;
  reportsEnabled: boolean;
  requiresConfirmation: boolean;
  allowedSkus: string[];
  allowedAccountSlugs: string[];
  skuAllowed: boolean;
  accountAllowed: boolean;
  accountActive?: boolean;
  magazordReady?: boolean;
  blocked: boolean;
  blockers: string[];
  warnings: string[];
}

export interface MagazordHomologationReport {
  accountId: string;
  sku: string;
  generatedAt: string;
  accountReadiness: unknown;
  magazordAuthStatus: unknown;
  productReadiness: unknown;
  variationReadiness: unknown;
  imageReadiness: unknown;
  priceReadiness: unknown;
  stockReadiness: unknown;
  guardStatus: MagazordRealSyncGuardStatus;
  lastProductSyncLog: unknown;
  lastPriceHistory: unknown;
  lastStockHistory: unknown;
  lastJobAttempts: unknown[];
  warnings: string[];
  blockers: string[];
  nextRecommendedAction: string;
}
