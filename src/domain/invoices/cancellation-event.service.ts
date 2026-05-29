import { CancellationEvent, CancellationEventType, Prisma, SyncStatus } from '@prisma/client';
import { Injectable } from '@nestjs/common';
import { maskSensitiveData } from '../../common/utils/mask-sensitive-data';
import { DatabaseService } from '../../database/database.service';
import { toOptionalPrismaJson } from '../../database/prisma-json';
import { CanonicalFiscalEvent } from './canonical-fiscal-event.schema';
import { FiscalEventNotFoundError } from './invoice.errors';
import {
  calculateFiscalEventSourceHash,
  sanitizeFiscalReason,
} from './invoice-cancellation-normalization';

export interface CancellationEventListFilters {
  eventType?: CancellationEventType;
  status?: SyncStatus;
  syncStatus?: SyncStatus;
  accessKey?: string;
  ready?: boolean;
  limit?: number;
  offset?: number;
}

@Injectable()
export class CancellationEventService {
  constructor(private readonly database: DatabaseService) {}

  async upsertFromCanonicalFiscalEvent(
    accountId: string,
    event: CanonicalFiscalEvent,
    refs: { invoiceMappingId?: string | null; orderMappingId?: string | null } = {},
  ): Promise<CancellationEvent> {
    const sourceHash = calculateFiscalEventSourceHash({
      externalEventId: event.externalEventId,
      blingInvoiceId: event.blingInvoiceId,
      accessKey: event.accessKey,
      eventType: event.eventType,
      fiscalStatus: event.fiscalStatus,
      reason: event.reason,
      eventDate: event.eventDate,
    });
    const existing = await this.findExisting(accountId, event);
    const data = this.toPersistenceData(event, refs, sourceHash);

    if (existing) {
      return this.database.cancellationEvent.update({
        where: { id: existing.id },
        data,
      });
    }

    return this.database.cancellationEvent.create({
      data: { accountId, ...data },
    });
  }

  findById(id: string): Promise<CancellationEvent | null> {
    return this.database.cancellationEvent.findUnique({ where: { id } });
  }

  async getById(accountId: string, id: string): Promise<CancellationEvent> {
    const event = await this.database.cancellationEvent.findFirst({ where: { id, accountId } });
    if (!event) throw new FiscalEventNotFoundError();
    return event;
  }

  findByInvoiceMappingId(invoiceMappingId: string): Promise<CancellationEvent[]> {
    return this.database.cancellationEvent.findMany({ where: { invoiceMappingId } });
  }

  findByAccessKey(accountId: string, accessKey: string): Promise<CancellationEvent[]> {
    return this.database.cancellationEvent.findMany({ where: { accountId, accessKey } });
  }

  listByAccount(
    accountId: string,
    filters: CancellationEventListFilters = {},
  ): Promise<CancellationEvent[]> {
    return this.database.cancellationEvent.findMany({
      where: {
        accountId,
        ...(filters.eventType ? { eventType: filters.eventType } : {}),
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.syncStatus ? { syncStatus: filters.syncStatus } : {}),
        ...(filters.accessKey ? { accessKey: filters.accessKey } : {}),
      },
      orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
      take: Math.min(Math.max(filters.limit ?? 100, 1), 200),
      skip: Math.max(filters.offset ?? 0, 0),
    });
  }

  updateTargetHash(id: string, targetHash: string): Promise<CancellationEvent> {
    return this.database.cancellationEvent.update({ where: { id }, data: { targetHash } });
  }

  updateSyncStatus(id: string, syncStatus: SyncStatus): Promise<CancellationEvent> {
    return this.database.cancellationEvent.update({ where: { id }, data: { syncStatus } });
  }

  markPrepared(id: string): Promise<CancellationEvent> {
    return this.database.cancellationEvent.update({
      where: { id },
      data: { status: 'PENDING', syncStatus: 'PENDING', lastError: null },
    });
  }

  markSynced(
    id: string,
    params: { targetHash?: string; rawMagazordResponse?: unknown } = {},
  ): Promise<CancellationEvent> {
    return this.database.cancellationEvent.update({
      where: { id },
      data: {
        status: 'SYNCED',
        syncStatus: 'SYNCED',
        targetHash: params.targetHash,
        rawMagazordResponse: toOptionalPrismaJson(maskSensitiveData(params.rawMagazordResponse)),
        lastSyncedAt: new Date(),
        lastError: null,
      },
    });
  }

  markSkipped(id: string): Promise<CancellationEvent> {
    return this.database.cancellationEvent.update({
      where: { id },
      data: { status: 'SKIPPED', syncStatus: 'SKIPPED', lastError: null },
    });
  }

  markError(id: string, error: string): Promise<CancellationEvent> {
    const redacted = maskSensitiveData(error)
      .replace(/Authorization\s*:\s*Bearer\s+\S+/gi, 'Authorization: [REDACTED]')
      .replace(/Bearer\s+\S+/gi, '[REDACTED]');
    const safeError = sanitizeFiscalReason(redacted) ?? 'Fiscal event error';
    return this.database.cancellationEvent.update({
      where: { id },
      data: {
        status: 'ERROR',
        syncStatus: 'ERROR',
        lastError: safeError.slice(0, 2000),
      },
    });
  }

  private async findExisting(
    accountId: string,
    event: CanonicalFiscalEvent,
  ): Promise<CancellationEvent | null> {
    if (event.accessKey) {
      const byAccessKey = await this.database.cancellationEvent.findFirst({
        where: { accountId, eventType: event.eventType, accessKey: event.accessKey },
      });
      if (byAccessKey) return byAccessKey;
    }
    if (event.externalEventId) {
      const byExternalEvent = await this.database.cancellationEvent.findFirst({
        where: { accountId, externalEventId: event.externalEventId },
      });
      if (byExternalEvent) return byExternalEvent;
    }
    if (event.blingInvoiceId) {
      return this.database.cancellationEvent.findFirst({
        where: { accountId, blingInvoiceId: event.blingInvoiceId, eventType: event.eventType },
      });
    }
    return null;
  }

  private toPersistenceData(
    event: CanonicalFiscalEvent,
    refs: { invoiceMappingId?: string | null; orderMappingId?: string | null },
    sourceHash: string,
  ): Omit<Prisma.CancellationEventUncheckedCreateInput, 'accountId'> {
    return {
      orderMappingId: refs.orderMappingId ?? undefined,
      invoiceMappingId: refs.invoiceMappingId ?? undefined,
      source: 'BLING',
      eventType: event.eventType,
      externalEventId: event.externalEventId ?? undefined,
      blingInvoiceId: event.blingInvoiceId ?? undefined,
      accessKey: event.accessKey ?? undefined,
      reason: sanitizeFiscalReason(event.reason ?? null) ?? undefined,
      fiscalStatus: event.fiscalStatus,
      eventDate: event.eventDate ?? undefined,
      status: 'PENDING',
      syncStatus: 'PENDING',
      sourceHash,
      rawPayload: toOptionalPrismaJson(maskSensitiveData({ ...event.rawPayload, xml: undefined })),
    };
  }
}
