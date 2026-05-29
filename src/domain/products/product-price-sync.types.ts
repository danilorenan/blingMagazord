import { MagazordPricePayload } from '../../integrations/magazord/products/magazord-prices.types';

export interface ProductPriceSyncOptions {
  force?: boolean;
}

export interface ProductPricePreparationResult {
  sku: string;
  variationSku?: string;
  productMappingId?: string;
  variationMappingId?: string;
  price: number;
  promotionalPrice?: number;
  costPrice?: number;
  currency: string;
  sourceHash: string;
  readyForPriceSync: boolean;
  warnings: string[];
  errors: string[];
}

export interface ProductPriceSyncResult {
  sku: string;
  isVariation: boolean;
  productMappingId?: string;
  variationMappingId?: string;
  magazordProductId?: string | null;
  magazordVariationId?: string | null;
  oldPrice?: number | null;
  newPrice: number;
  promotionalPrice?: number | null;
  currency: string;
  action: 'UPDATED' | 'SKIPPED' | 'DRY_RUN';
  status: string;
  ready: boolean;
  warnings: string[];
  errors: string[];
  missingRequirements: string[];
  payloadPreview?: MagazordPricePayload;
  durationMs: number;
}
