import { MagazordProductVariationPayload } from '../../integrations/magazord/products/magazord-variations.types';

export interface ProductVariationSyncOptions {
  force?: boolean;
  allowMissingAttributes?: boolean;
}

export interface ProductVariationSyncResult {
  parentSku: string;
  variationSku: string;
  productMappingId: string;
  variationMappingId: string;
  blingVariationId?: string | null;
  magazordProductId?: string | null;
  magazordVariationId?: string | null;
  action: 'CREATED' | 'UPDATED' | 'SKIPPED' | 'DRY_RUN';
  status: string;
  ready: boolean;
  warnings: string[];
  errors: string[];
  missingRequirements: string[];
  payloadPreview?: MagazordProductVariationPayload;
  durationMs: number;
}
