import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { z, ZodError } from 'zod';
import { ValidationDomainError } from '../common/errors/domain-errors';
import {
  CancellationEventListFilters,
  CancellationEventService,
} from '../domain/invoices/cancellation-event.service';
import { FiscalEventMagazordSyncService } from '../domain/invoices/fiscal-event-magazord-sync.service';
import { FiscalEventPreparationService } from '../domain/invoices/fiscal-event-preparation.service';
import { FiscalEventReadinessService } from '../domain/invoices/fiscal-event-readiness.service';
import { PrepareFiscalEventRequestSchema } from '../integrations/bling/invoices/bling-fiscal-events.schemas';
import {
  FiscalEventMagazordDryRunRequestSchema,
  FiscalEventMagazordSyncRequestSchema,
} from '../integrations/magazord/invoices/magazord-fiscal-events.schemas';

const FiscalEventListQuerySchema = z.object({
  eventType: z
    .enum(['INVOICE_CANCELED', 'INVOICE_REJECTED', 'INVOICE_DENIED', 'ORDER_CANCELED', 'UNKNOWN'])
    .optional(),
  status: z
    .enum([
      'PENDING',
      'VALIDATING',
      'CREATING',
      'UPDATING',
      'SYNCED',
      'ERROR',
      'DISABLED',
      'SKIPPED',
    ])
    .optional(),
  syncStatus: z
    .enum([
      'PENDING',
      'VALIDATING',
      'CREATING',
      'UPDATING',
      'SYNCED',
      'ERROR',
      'DISABLED',
      'SKIPPED',
    ])
    .optional(),
  accessKey: z.string().trim().min(1).optional(),
  ready: z.coerce.boolean().optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

@Controller()
export class FiscalEventsAdminController {
  constructor(
    private readonly preparation: FiscalEventPreparationService,
    private readonly cancellationEvents: CancellationEventService,
    private readonly readiness: FiscalEventReadinessService,
    private readonly sync: FiscalEventMagazordSyncService,
  ) {}

  @Post('admin/fiscal-events/:accountId/prepare')
  prepareFiscalEvent(@Param('accountId') accountId: string, @Body() body: unknown) {
    const parsed = parseInput(PrepareFiscalEventRequestSchema, body);
    return this.preparation.prepareFiscalEventFromBling(accountId, parsed.event);
  }

  @Post('admin/invoices/:accountId/mappings/:blingInvoiceId/fiscal-event/prepare-from-invoice')
  prepareFiscalEventFromInvoice(
    @Param('accountId') accountId: string,
    @Param('blingInvoiceId') blingInvoiceId: string,
  ) {
    return this.preparation.prepareFiscalEventFromInvoice(
      accountId,
      decodeURIComponent(blingInvoiceId),
    );
  }

  @Get('admin/fiscal-events/:accountId')
  async listFiscalEvents(@Param('accountId') accountId: string, @Query() query: unknown) {
    const parsed = parseInput(FiscalEventListQuerySchema, query);
    const filters: CancellationEventListFilters = {
      ...parsed,
      eventType: parsed.eventType,
      status: parsed.status,
      syncStatus: parsed.syncStatus,
    };
    const events = await this.cancellationEvents.listByAccount(accountId, filters);
    if (parsed.ready === undefined) return events.map(toSafeFiscalEventDto);
    const filtered = [];
    for (const event of events) {
      const status = await this.readiness.getFiscalEventReadiness(accountId, event.id);
      if (status.readyForMagazordFiscalEventSync === parsed.ready) {
        filtered.push(toSafeFiscalEventDto(event));
      }
    }
    return filtered;
  }

  @Get('admin/fiscal-events/:accountId/:cancellationEventId/readiness')
  getReadiness(
    @Param('accountId') accountId: string,
    @Param('cancellationEventId') cancellationEventId: string,
  ) {
    return this.readiness.getFiscalEventReadiness(accountId, cancellationEventId);
  }

  @Post('admin/fiscal-events/:accountId/:cancellationEventId/dry-run-magazord')
  dryRun(
    @Param('accountId') accountId: string,
    @Param('cancellationEventId') cancellationEventId: string,
    @Body() body: unknown,
  ) {
    const parsed = parseInput(FiscalEventMagazordDryRunRequestSchema, body);
    return this.sync.dryRunSyncFiscalEventToMagazord(accountId, cancellationEventId, parsed);
  }

  @Post('admin/fiscal-events/:accountId/:cancellationEventId/sync-magazord')
  syncToMagazord(
    @Param('accountId') accountId: string,
    @Param('cancellationEventId') cancellationEventId: string,
    @Body() body: unknown,
  ) {
    const parsed = parseInput(FiscalEventMagazordSyncRequestSchema, body);
    return this.sync.syncFiscalEventToMagazord(accountId, cancellationEventId, parsed);
  }
}

function toSafeFiscalEventDto<T extends { rawPayload?: unknown; rawMagazordResponse?: unknown }>(
  event: T,
): T {
  return { ...event, rawPayload: undefined, rawMagazordResponse: undefined };
}

function parseInput<T>(schema: z.ZodType<T>, value: unknown): T {
  try {
    return schema.parse(value);
  } catch (error) {
    if (error instanceof ZodError) {
      throw new ValidationDomainError('Invalid request payload', { issues: error.issues });
    }
    throw error;
  }
}
