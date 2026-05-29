export interface MagazordPricePayload {
  productId: string;
  variationId?: string;
  sku: string;
  price: number;
  promotionalPrice?: number;
  currency: string;
  active?: boolean;
}

export interface MagazordPriceResponse {
  productId?: string;
  variationId?: string;
  sku?: string;
  price?: number;
  promotionalPrice?: number;
  status?: string;
  rawPayload: unknown;
}
