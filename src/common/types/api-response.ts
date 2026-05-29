export interface ApiResponseMeta {
  requestId: string;
  timestamp: string;
}

export interface ApiSuccessResponse<TData> {
  success: true;
  data: TData;
  meta: ApiResponseMeta;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
  meta: ApiResponseMeta;
}

export interface Result<TValue, TError = Error> {
  ok: boolean;
  value?: TValue;
  error?: TError;
}

export interface PaginatedResult<TItem> {
  items: TItem[];
  page: number;
  pageSize: number;
  total: number;
}

export interface ExternalApiError {
  provider: 'bling' | 'magazord';
  statusCode?: number;
  code: string;
  message: string;
  details?: unknown;
}
