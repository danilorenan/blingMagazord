import { MagazordProductImagePayload } from '../../integrations/magazord/products/magazord-images.types';

export interface ProductImageSyncOptions {
  force?: boolean;
}

export interface ProductImageSyncResult {
  parentSku: string;
  imageMappingId: string;
  productMappingId: string;
  variationMappingId?: string | null;
  magazordProductId?: string | null;
  magazordVariationId?: string | null;
  magazordImageId?: string | null;
  sourceUrl: string;
  action: 'CREATED' | 'UPDATED' | 'SKIPPED' | 'DRY_RUN';
  status: string;
  ready: boolean;
  warnings: string[];
  errors: string[];
  missingRequirements: string[];
  payloadPreview?: MagazordProductImagePayload;
  durationMs: number;
}
