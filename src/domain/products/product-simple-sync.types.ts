import { MagazordSimpleProductPayload } from '../../integrations/magazord/products/magazord-products.types';

export interface ProductSimpleSyncOptions {
  force?: boolean;
  allowMissingBrand?: boolean;
}

export type ProductSimpleSyncAction = 'CREATED' | 'UPDATED' | 'SKIPPED' | 'DRY_RUN';

export interface ProductSimpleSyncResult {
  sku: string;
  productMappingId: string;
  blingProductId?: string | null;
  magazordProductId?: string | null;
  action: ProductSimpleSyncAction;
  status: string;
  ready: boolean;
  warnings: string[];
  errors: string[];
  missingRequirements: string[];
  payloadPreview?: MagazordSimpleProductPayload;
  durationMs: number;
}
