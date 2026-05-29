import { Injectable } from '@nestjs/common';
import { InvoiceMapping, InvoiceStatus, Prisma } from '@prisma/client';
import { maskSensitiveData } from '../../common/utils/mask-sensitive-data';
import { DatabaseService } from '../../database/database.service';
import { toOptionalPrismaJson } from '../../database/prisma-json';
import { CanonicalInvoice } from './canonical-invoice.schema';
import { InvoiceNotFoundError } from './invoice.errors';
import { calculateInvoiceSourceHash } from './invoice-normalization';

export interface InvoiceMappingListFilters {
  status?: string;
  invoiceStatus?: string;
  search?: string;
  ready?: boolean;
  limit?: number;
  offset?: number;
}

@Injectable()
export class InvoiceMappingRepository {
  constructor(private readonly database: DatabaseService) {}

  async upsertFromCanonicalInvoice(
    accountId: string,
    invoice: CanonicalInvoice,
    orderMappingId?: string | null,
  ): Promise<InvoiceMapping> {
    const sourceHash = calculateInvoiceSourceHash({
      externalId: invoice.externalId,
      orderExternalId: invoice.orderExternalId,
      accessKey: invoice.accessKey,
      invoiceNumber: invoice.invoiceNumber,
      series: invoice.series ?? invoice.invoiceSeries,
      status: invoice.status,
      fiscalStatus: invoice.fiscalStatus,
      issueDate: invoice.issueDate,
      authorizedAt: invoice.authorizedAt,
      canceledAt: invoice.canceledAt,
      xmlHash: invoice.xmlHash,
      totalAmount: invoice.totalAmount,
    });
    const status = toPrismaInvoiceStatus(invoice.status);
    const existing =
      (await this.findByBlingInvoiceId(accountId, invoice.externalId)) ??
      (invoice.accessKey ? await this.findByAccessKey(accountId, invoice.accessKey) : null);

    if (existing) {
      return this.database.invoiceMapping.update({
        where: { id: existing.id },
        data: this.toPersistenceData(invoice, status, sourceHash, orderMappingId),
      });
    }

    return this.database.invoiceMapping.create({
      data: {
        accountId,
        ...this.toPersistenceData(invoice, status, sourceHash, orderMappingId),
      },
    });
  }

  findByBlingInvoiceId(accountId: string, blingInvoiceId: string): Promise<InvoiceMapping | null> {
    return this.database.invoiceMapping.findUnique({
      where: { accountId_blingInvoiceId: { accountId, blingInvoiceId } },
    });
  }

  findByAccessKey(accountId: string, accessKey: string): Promise<InvoiceMapping | null> {
    return this.database.invoiceMapping.findUnique({
      where: { accountId_accessKey: { accountId, accessKey } },
    });
  }

  findByOrderMappingId(orderMappingId: string): Promise<InvoiceMapping[]> {
    return this.database.invoiceMapping.findMany({ where: { orderMappingId } });
  }

  findById(id: string): Promise<InvoiceMapping | null> {
    return this.database.invoiceMapping.findUnique({ where: { id } });
  }

  async getByBlingInvoiceId(accountId: string, blingInvoiceId: string): Promise<InvoiceMapping> {
    const mapping = await this.findByBlingInvoiceId(accountId, blingInvoiceId);
    if (!mapping) throw new InvoiceNotFoundError();
    return mapping;
  }

  listByAccount(
    accountId: string,
    filters: InvoiceMappingListFilters = {},
  ): Promise<InvoiceMapping[]> {
    const search = filters.search;
    const where: Prisma.InvoiceMappingWhereInput = {
      accountId,
      ...(filters.status ? { status: filters.status as InvoiceStatus } : {}),
      ...(filters.invoiceStatus ? { fiscalStatus: filters.invoiceStatus } : {}),
      ...(search
        ? {
            OR: [
              { blingInvoiceId: { contains: search, mode: 'insensitive' } },
              { accessKey: { contains: search, mode: 'insensitive' } },
              { invoiceNumber: { contains: search, mode: 'insensitive' } },
              { blingOrderId: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    return this.database.invoiceMapping.findMany({
      where,
      orderBy: [{ updatedAt: 'desc' }, { blingInvoiceId: 'asc' }],
      take: Math.min(Math.max(filters.limit ?? 100, 1), 200),
      skip: Math.max(filters.offset ?? 0, 0),
    });
  }

  updateMagazordInvoiceId(id: string, magazordInvoiceId: string): Promise<InvoiceMapping> {
    return this.database.invoiceMapping.update({ where: { id }, data: { magazordInvoiceId } });
  }

  updateXml(id: string, xml: string | null, xmlHash: string | null): Promise<InvoiceMapping> {
    return this.database.invoiceMapping.update({ where: { id }, data: { xml, xmlHash } });
  }

  updateSourceHash(id: string, sourceHash: string): Promise<InvoiceMapping> {
    return this.database.invoiceMapping.update({ where: { id }, data: { sourceHash } });
  }

  updateTargetHash(id: string, targetHash: string): Promise<InvoiceMapping> {
    return this.database.invoiceMapping.update({ where: { id }, data: { targetHash } });
  }

  updateFiscalStatus(
    id: string,
    status: InvoiceStatus,
    fiscalStatus: string,
  ): Promise<InvoiceMapping> {
    return this.database.invoiceMapping.update({ where: { id }, data: { status, fiscalStatus } });
  }

  markPrepared(id: string): Promise<InvoiceMapping> {
    return this.database.invoiceMapping.update({ where: { id }, data: { lastError: null } });
  }

  markSynced(id: string): Promise<InvoiceMapping> {
    return this.database.invoiceMapping.update({
      where: { id },
      data: { status: 'SENT_TO_MAGAZORD', lastSyncedAt: new Date(), lastError: null },
    });
  }

  markSkipped(id: string): Promise<InvoiceMapping> {
    return this.database.invoiceMapping.update({
      where: { id },
      data: { status: 'SKIPPED', lastError: null },
    });
  }

  markSyncedWithMagazordResult(
    id: string,
    params: {
      magazordInvoiceId?: string | null;
      targetHash: string;
      rawMagazordResponse?: unknown;
    },
  ): Promise<InvoiceMapping> {
    return this.database.invoiceMapping.update({
      where: { id },
      data: {
        magazordInvoiceId: params.magazordInvoiceId ?? undefined,
        targetHash: params.targetHash,
        status: 'SENT_TO_MAGAZORD',
        lastSyncedAt: new Date(),
        syncedToMagazordAt: new Date(),
        lastError: null,
        rawMagazordResponse: toOptionalPrismaJson(maskSensitiveData(params.rawMagazordResponse)),
      },
    });
  }

  markError(id: string, error: string): Promise<InvoiceMapping> {
    return this.database.invoiceMapping.update({
      where: { id },
      data: { status: 'ERROR', lastError: maskSensitiveData(error).slice(0, 2000) },
    });
  }

  private toPersistenceData(
    invoice: CanonicalInvoice,
    status: InvoiceStatus,
    sourceHash: string,
    orderMappingId?: string | null,
  ): Omit<Prisma.InvoiceMappingUncheckedCreateInput, 'accountId'> {
    return {
      orderMappingId: orderMappingId ?? undefined,
      blingInvoiceId: invoice.externalId,
      blingOrderId: invoice.blingOrderId ?? invoice.orderExternalId,
      magazordOrderId: invoice.magazordOrderId,
      invoiceNumber: invoice.invoiceNumber,
      invoiceSeries: invoice.series ?? invoice.invoiceSeries,
      accessKey: invoice.accessKey ?? undefined,
      xml: invoice.xml ?? undefined,
      xmlHash: invoice.xmlHash ?? undefined,
      status,
      fiscalStatus: invoice.fiscalStatus,
      issueDate: invoice.issueDate ?? undefined,
      authorizedAt: invoice.authorizedAt ?? undefined,
      canceledAt: invoice.canceledAt ?? undefined,
      issuedAt: invoice.issuedAt,
      totalAmount:
        invoice.totalAmount === null || invoice.totalAmount === undefined
          ? undefined
          : new Prisma.Decimal(invoice.totalAmount),
      sourceHash,
      rawBlingPayload: toOptionalPrismaJson(
        maskSensitiveData({ ...invoice.rawPayload, xml: undefined }),
      ),
    };
  }
}

function toPrismaInvoiceStatus(status: CanonicalInvoice['status']): InvoiceStatus {
  if (status === 'CANCELED') return 'CANCELLED';
  if (status === 'DENIED' || status === 'PROCESSING' || status === 'UNKNOWN') return 'WAITING';
  if (status === 'SENT_TO_MAGAZORD') return 'SENT_TO_MAGAZORD';
  if (status === 'REJECTED') return 'REJECTED';
  if (status === 'ERROR') return 'ERROR';
  if (status === 'SKIPPED') return 'SKIPPED';
  if (status === 'ISSUED') return 'ISSUED';
  if (status === 'AUTHORIZED') return 'AUTHORIZED';
  return 'WAITING';
}
