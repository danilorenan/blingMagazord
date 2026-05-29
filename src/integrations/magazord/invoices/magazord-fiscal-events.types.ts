import { ExternalHttpTransport, SleepFunction } from '../../../http/external-http-client.types';
import {
  MagazordFiscalEventPayload,
  MagazordFiscalEventResponse,
} from './magazord-fiscal-events.schemas';

export { MagazordFiscalEventPayload, MagazordFiscalEventResponse };

export interface MagazordFiscalEventLookupResult {
  found: boolean;
  eventId?: string;
  accessKey?: string;
  rawPayload?: unknown;
}

export interface MagazordFiscalEventClientOptions {
  transport?: ExternalHttpTransport;
  sleep?: SleepFunction;
}

export interface MagazordFiscalEventUpsertResult {
  action: 'SENT' | 'SKIPPED';
  eventId?: string;
  response: unknown;
}
