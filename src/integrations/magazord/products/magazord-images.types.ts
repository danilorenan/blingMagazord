export interface MagazordProductImagePayload {
  productId: string;
  variationId?: string;
  url: string;
  position: number;
  principal: boolean;
  altText?: string;
  mimeType?: string;
}

export interface MagazordProductImageResponse {
  id: string;
  productId?: string;
  variationId?: string;
  url?: string;
  position?: number;
  principal?: boolean;
  rawPayload: unknown;
}

export interface MagazordImageLookupResult {
  found: boolean;
  magazordImageId?: string;
  sourceUrl?: string;
  rawPayload?: unknown;
}
