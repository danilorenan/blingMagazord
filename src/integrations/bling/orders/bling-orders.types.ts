import { z } from 'zod';
import {
  BlingOrderDetailResponseSchema,
  BlingOrderListResponseSchema,
  BlingOrderLookupResponseSchema,
  BlingOrderPayloadSchema,
  BlingOrderResponseSchema,
} from './bling-orders.schemas';

export type BlingOrderPayload = z.infer<typeof BlingOrderPayloadSchema>;
export type BlingOrderResponse = z.infer<typeof BlingOrderResponseSchema>;
export type BlingOrderListResponse = z.infer<typeof BlingOrderListResponseSchema>;
export type BlingOrderDetailResponse = z.infer<typeof BlingOrderDetailResponseSchema>;
export type BlingOrderLookupResult = z.infer<typeof BlingOrderLookupResponseSchema>;

export interface BlingOrderClientOptions {
  transport?: import('../../../http/external-http-client.types').ExternalHttpTransport;
  sleep?: import('../../../http/external-http-client.types').SleepFunction;
}

export interface BlingOrderUpsertResult {
  action: 'CREATED' | 'SKIPPED' | 'LINKED_AFTER_PROVIDER_SUCCESS';
  blingOrderId: string;
  response: BlingOrderResponse | BlingOrderLookupResult;
}

export interface BlingOrderReadMetadata {
  providerName: 'BLING';
  status: number;
  durationMs: number;
}

export interface BlingOrderListReadResult {
  found: boolean;
  count: number;
  orders: BlingOrderListResponse;
  request: BlingOrderReadMetadata;
}

export interface BlingOrderDetailReadResult {
  found: boolean;
  order?: BlingOrderDetailResponse;
  request?: BlingOrderReadMetadata;
}
