import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { z, ZodError } from 'zod';
import { ValidationDomainError } from '../common/errors/domain-errors';
import {
  calculateXmlHash,
  sanitizeInvoiceXmlForLogs,
} from '../domain/invoices/invoice-normalization';
import {
  InvoiceMappingListFilters,
  InvoiceMappingRepository,
} from '../domain/invoices/invoice-mapping.repository';
import { InvoiceMagazordSyncService } from '../domain/invoices/invoice-magazord-sync.service';
import { InvoicePreparationService } from '../domain/invoices/invoice-preparation.service';
import { InvoiceReadinessService } from '../domain/invoices/invoice-readiness.service';
import { BlingInvoicesClient } from '../integrations/bling/invoices/bling-invoices.client';
import { PrepareBlingInvoiceRequestSchema } from '../integrations/bling/invoices/bling-invoices.schemas';
import {
  InvoiceMagazordDryRunRequestSchema,
  InvoiceMagazordSyncRequestSchema,
} from '../integrations/magazord/invoices/magazord-invoices.schemas';

const InvoiceListQuerySchema = z.object({
  status: z.string().trim().min(1).optional(),
  invoiceStatus: z.string().trim().min(1).optional(),
  search: z.string().trim().min(1).optional(),
  ready: z.coerce.boolean().optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

@Controller()
export class BlingInvoicesAdminController {
  constructor(
    private readonly preparation: InvoicePreparationService,
    private readonly invoiceMappings: InvoiceMappingRepository,
    private readonly readiness: InvoiceReadinessService,
    private readonly blingInvoices: BlingInvoicesClient,
    private readonly invoiceMagazordSync: InvoiceMagazordSyncService,
  ) {}

  @Post('admin/bling/invoices/:accountId/prepare')
  async prepareInvoice(@Param('accountId') accountId: string, @Body() body: unknown) {
    const parsed = parseInput(PrepareBlingInvoiceRequestSchema, body);
    return this.preparation.prepareBlingInvoice(accountId, parsed.invoice);
  }

  @Get('admin/invoices/:accountId/mappings')
  async listInvoices(@Param('accountId') accountId: string, @Query() query: unknown) {
    const filters: InvoiceMappingListFilters = parseInput(InvoiceListQuerySchema, query);
    const items = await this.invoiceMappings.listByAccount(accountId, filters);
    const filtered =
      filters.ready === undefined
        ? items
        : items.filter(
            (item) => this.readiness.build(item).readyForMagazordInvoiceSync === filters.ready,
          );
    return filtered.map((item) => ({
      ...item,
      xml: undefined,
      hasXml: Boolean(item.xml),
    }));
  }

  @Get('admin/invoices/:accountId/mappings/:blingInvoiceId')
  async getInvoice(
    @Param('accountId') accountId: string,
    @Param('blingInvoiceId') blingInvoiceId: string,
  ) {
    const invoice = await this.invoiceMappings.getByBlingInvoiceId(
      accountId,
      decodeURIComponent(blingInvoiceId),
    );
    return { ...invoice, xml: undefined, hasXml: Boolean(invoice.xml) };
  }

  @Get('admin/invoices/:accountId/mappings/:blingInvoiceId/readiness')
  getInvoiceReadiness(
    @Param('accountId') accountId: string,
    @Param('blingInvoiceId') blingInvoiceId: string,
  ) {
    return this.readiness.getInvoiceReadiness(accountId, decodeURIComponent(blingInvoiceId));
  }

  @Post('admin/invoices/:accountId/mappings/:blingInvoiceId/dry-run-magazord')
  dryRunInvoiceToMagazord(
    @Param('accountId') accountId: string,
    @Param('blingInvoiceId') blingInvoiceId: string,
    @Body() body: unknown,
  ) {
    const parsed = parseInput(InvoiceMagazordDryRunRequestSchema, body);
    return this.invoiceMagazordSync.dryRunSyncInvoiceToMagazord(
      accountId,
      decodeURIComponent(blingInvoiceId),
      parsed,
    );
  }

  @Post('admin/invoices/:accountId/mappings/:blingInvoiceId/sync-magazord')
  syncInvoiceToMagazord(
    @Param('accountId') accountId: string,
    @Param('blingInvoiceId') blingInvoiceId: string,
    @Body() body: unknown,
  ) {
    const parsed = parseInput(InvoiceMagazordSyncRequestSchema, body);
    return this.invoiceMagazordSync.syncInvoiceToMagazord(
      accountId,
      decodeURIComponent(blingInvoiceId),
      parsed,
    );
  }

  @Get('admin/invoices/:accountId/mappings/:blingInvoiceId/magazord-payload-preview')
  async getMagazordPayloadPreview(
    @Param('accountId') accountId: string,
    @Param('blingInvoiceId') blingInvoiceId: string,
  ) {
    const result = await this.invoiceMagazordSync.dryRunSyncInvoiceToMagazord(
      accountId,
      decodeURIComponent(blingInvoiceId),
    );
    return result.payloadPreview;
  }

  @Get('admin/invoices/:accountId/mappings/:blingInvoiceId/xml-summary')
  async getXmlSummary(
    @Param('accountId') accountId: string,
    @Param('blingInvoiceId') blingInvoiceId: string,
  ) {
    const invoice = await this.invoiceMappings.getByBlingInvoiceId(
      accountId,
      decodeURIComponent(blingInvoiceId),
    );
    return {
      hasXml: Boolean(invoice.xml),
      xmlHash: invoice.xmlHash,
      size: invoice.xml?.length ?? 0,
      firstTag: invoice.xml?.match(/<([A-Za-z0-9:_-]+)/)?.[0] ?? null,
      preview: sanitizeInvoiceXmlForLogs(invoice.xml),
    };
  }

  @Get('admin/bling/invoices/:accountId/:blingInvoiceId')
  getBlingInvoice(
    @Param('accountId') accountId: string,
    @Param('blingInvoiceId') blingInvoiceId: string,
  ) {
    return this.blingInvoices.getInvoiceById(accountId, decodeURIComponent(blingInvoiceId));
  }

  @Get('admin/bling/invoices/:accountId/:blingInvoiceId/xml')
  async getBlingInvoiceXml(
    @Param('accountId') accountId: string,
    @Param('blingInvoiceId') blingInvoiceId: string,
  ) {
    const xml = await this.blingInvoices.getInvoiceXml(
      accountId,
      decodeURIComponent(blingInvoiceId),
    );
    return {
      hasXml: Boolean(xml.xml),
      xmlHash: calculateXmlHash(xml.xml),
      size: xml.xml?.length ?? 0,
      link: xml.link,
    };
  }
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
