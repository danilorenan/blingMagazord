import { MagazordStockPayload } from '../../integrations/magazord/products/magazord-stocks.types';

export interface ProductStockSyncOptions {
  force?: boolean;
}

export interface ProductStockPreparationResult {
  sku: string;
  variationSku?: string;
  productMappingId?: string;
  variationMappingId?: string;
  quantity: number;
  reservedQuantity?: number | null;
  availableQuantity?: number | null;
  warehouseId?: string | null;
  sourceHash: string;
  readyForStockSync: boolean;
  warnings: string[];
  errors: string[];
}

export interface ProductStockSyncResult {
  sku: string;
  isVariation: boolean;
  productMappingId: string;
  variationMappingId?: string;
  magazordProductId?: string | null;
  magazordVariationId?: string | null;
  oldStock: number | null;
  newStock: number;
  availableStock: number | null;
  warehouseId: string | null;
  action: 'UPDATED' | 'SKIPPED' | 'DRY_RUN';
  status: string;
  ready: boolean;
  warnings: string[];
  errors: string[];
  missingRequirements: string[];
  payloadPreview?: MagazordStockPayload;
  durationMs: number;
}
