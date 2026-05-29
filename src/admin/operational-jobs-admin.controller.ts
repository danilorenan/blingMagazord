import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { z, ZodError } from 'zod';
import { ValidationDomainError } from '../common/errors/domain-errors';
import { JobAttemptService, ListJobAttemptsFilters } from '../domain/sync/job-attempt.service';
import { FiscalEventJobProducer } from '../jobs/producers/fiscal-event-job.producer';
import { InvoiceJobProducer } from '../jobs/producers/invoice-job.producer';
import { OrderJobProducer } from '../jobs/producers/order-job.producer';
import { OperationalJobRetryService } from '../jobs/services/operational-job-retry.service';
import { OperationalJobStatusService } from '../jobs/services/operational-job-status.service';

const EnqueueBaseSchema = z.object({
  accountId: z.string().trim().min(1),
  force: z.boolean().optional().default(false),
  requestId: z.string().trim().min(1).optional(),
});

const PrepareOrderSchema = z.object({
  accountId: z.string().trim().min(1),
  order: z.unknown(),
  requestId: z.string().trim().min(1).optional(),
});

const PrepareInvoiceSchema = z.object({
  accountId: z.string().trim().min(1),
  invoice: z.unknown(),
  requestId: z.string().trim().min(1).optional(),
});

const PrepareFiscalEventSchema = z.object({
  accountId: z.string().trim().min(1),
  event: z.unknown(),
  requestId: z.string().trim().min(1).optional(),
});

const AttemptsQuerySchema = z.object({
  accountId: z.string().trim().min(1).optional(),
  queueName: z.string().trim().min(1).optional(),
  jobName: z.string().trim().min(1).optional(),
  status: z.enum(['PENDING', 'RUNNING', 'SUCCESS', 'ERROR', 'RETRYING', 'DEAD']).optional(),
  entity: z.string().trim().min(1).optional(),
  entityId: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

@Controller()
export class OperationalJobsAdminController {
  constructor(
    private readonly queueStatus: OperationalJobStatusService,
    private readonly attempts: JobAttemptService,
    private readonly retry: OperationalJobRetryService,
    private readonly orderJobs: OrderJobProducer,
    private readonly invoiceJobs: InvoiceJobProducer,
    private readonly fiscalEventJobs: FiscalEventJobProducer,
  ) {}

  @Get('admin/jobs/operations/queues')
  async queues() {
    return this.queueStatus.getOperationalQueuesStatus();
  }

  @Get('admin/jobs/operations/attempts')
  async listAttempts(@Query() query: unknown) {
    const filters: ListJobAttemptsFilters = parseInput(AttemptsQuerySchema, query);
    return this.attempts.listAttempts(filters);
  }

  @Get('admin/jobs/operations/attempts/:id')
  async getAttempt(@Param('id') id: string) {
    return this.attempts.findById(id);
  }

  @Post('admin/jobs/operations/attempts/:id/retry')
  async retryAttempt(@Param('id') id: string) {
    return this.retry.retryJobAttempt(id);
  }

  @Post('admin/jobs/orders/prepare')
  async enqueuePrepareOrder(@Body() body: unknown) {
    const parsed = parseInput(PrepareOrderSchema, body);
    return this.orderJobs.enqueuePrepareMagazordOrder({
      accountId: parsed.accountId,
      rawMagazordOrder: parsed.order,
      requestId: parsed.requestId,
    });
  }

  @Post('admin/jobs/orders/:magazordOrderId/sync-bling')
  async enqueueOrderSync(@Param('magazordOrderId') magazordOrderId: string, @Body() body: unknown) {
    const parsed = parseInput(EnqueueBaseSchema, body);
    return this.orderJobs.enqueueSyncOrderToBling({
      accountId: parsed.accountId,
      magazordOrderId: decodeURIComponent(magazordOrderId),
      force: parsed.force,
      requestId: parsed.requestId,
    });
  }

  @Post('admin/jobs/orders/:magazordOrderId/reprocess')
  async enqueueOrderReprocess(
    @Param('magazordOrderId') magazordOrderId: string,
    @Body() body: unknown,
  ) {
    const parsed = parseInput(EnqueueBaseSchema, body);
    return this.orderJobs.enqueueReprocessOrder({
      accountId: parsed.accountId,
      magazordOrderId: decodeURIComponent(magazordOrderId),
      force: parsed.force,
      requestId: parsed.requestId,
    });
  }

  @Post('admin/jobs/invoices/prepare')
  async enqueuePrepareInvoice(@Body() body: unknown) {
    const parsed = parseInput(PrepareInvoiceSchema, body);
    return this.invoiceJobs.enqueuePrepareBlingInvoice({
      accountId: parsed.accountId,
      rawBlingInvoice: parsed.invoice,
      requestId: parsed.requestId,
    });
  }

  @Post('admin/jobs/invoices/:blingInvoiceId/sync-magazord')
  async enqueueInvoiceSync(@Param('blingInvoiceId') blingInvoiceId: string, @Body() body: unknown) {
    const parsed = parseInput(EnqueueBaseSchema, body);
    return this.invoiceJobs.enqueueSyncInvoiceToMagazord({
      accountId: parsed.accountId,
      blingInvoiceId: decodeURIComponent(blingInvoiceId),
      force: parsed.force,
      requestId: parsed.requestId,
    });
  }

  @Post('admin/jobs/invoices/:blingInvoiceId/reprocess')
  async enqueueInvoiceReprocess(
    @Param('blingInvoiceId') blingInvoiceId: string,
    @Body() body: unknown,
  ) {
    const parsed = parseInput(EnqueueBaseSchema, body);
    return this.invoiceJobs.enqueueReprocessInvoice({
      accountId: parsed.accountId,
      blingInvoiceId: decodeURIComponent(blingInvoiceId),
      force: parsed.force,
      requestId: parsed.requestId,
    });
  }

  @Post('admin/jobs/fiscal-events/prepare')
  async enqueuePrepareFiscalEvent(@Body() body: unknown) {
    const parsed = parseInput(PrepareFiscalEventSchema, body);
    return this.fiscalEventJobs.enqueuePrepareFiscalEvent({
      accountId: parsed.accountId,
      rawFiscalEvent: parsed.event,
      requestId: parsed.requestId,
    });
  }

  @Post('admin/jobs/fiscal-events/:cancellationEventId/sync-magazord')
  async enqueueFiscalEventSync(
    @Param('cancellationEventId') cancellationEventId: string,
    @Body() body: unknown,
  ) {
    const parsed = parseInput(EnqueueBaseSchema, body);
    return this.fiscalEventJobs.enqueueSyncFiscalEventToMagazord({
      accountId: parsed.accountId,
      cancellationEventId: decodeURIComponent(cancellationEventId),
      force: parsed.force,
      requestId: parsed.requestId,
    });
  }

  @Post('admin/jobs/fiscal-events/:cancellationEventId/reprocess')
  async enqueueFiscalEventReprocess(
    @Param('cancellationEventId') cancellationEventId: string,
    @Body() body: unknown,
  ) {
    const parsed = parseInput(EnqueueBaseSchema, body);
    return this.fiscalEventJobs.enqueueReprocessFiscalEvent({
      accountId: parsed.accountId,
      cancellationEventId: decodeURIComponent(cancellationEventId),
      force: parsed.force,
      requestId: parsed.requestId,
    });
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
