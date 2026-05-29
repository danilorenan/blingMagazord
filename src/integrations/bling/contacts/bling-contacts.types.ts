import { z } from 'zod';
import {
  BlingContactListResponseSchema,
  BlingContactPayloadSchema,
  BlingContactResponseSchema,
} from './bling-contacts.schemas';

export type BlingContactResponse = z.infer<typeof BlingContactResponseSchema>;
export type BlingContactListResponse = z.infer<typeof BlingContactListResponseSchema>;
export type BlingContactPayload = z.infer<typeof BlingContactPayloadSchema>;

export interface BlingContactReadMetadata {
  providerName: 'BLING';
  status?: number;
  durationMs?: number;
}

export interface BlingContactLookupResult {
  found: boolean;
  count: number;
  contacts: BlingContactListResponse;
  exactContact?: BlingContactResponse;
  request: BlingContactReadMetadata;
}

export interface BlingContactUpsertResult {
  action: 'CREATED' | 'SKIPPED';
  foundBeforeCreate: boolean;
  blingContactId: string;
  contact: BlingContactResponse;
  lookup?: BlingContactLookupResult;
  request: BlingContactReadMetadata;
}
