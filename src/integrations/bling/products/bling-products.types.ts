export interface BlingPaginationParams {
  page?: number;
  limit?: number;
  updatedAfter?: string;
  situation?: string;
}

export interface BlingProductReadParams extends BlingPaginationParams {
  sku?: string;
  requestId?: string;
}
