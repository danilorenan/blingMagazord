import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { z, ZodError } from 'zod';
import { ValidationDomainError } from '../common/errors/domain-errors';
import { JobAttemptService, ListJobAttemptsFilters } from '../domain/sync/job-attempt.service';
import { CatalogImageJobProducer } from '../jobs/producers/catalog-image-job.producer';
import { CatalogPriceJobProducer } from '../jobs/producers/catalog-price-job.producer';
import { CatalogProductJobProducer } from '../jobs/producers/catalog-product-job.producer';
import { CatalogStockJobProducer } from '../jobs/producers/catalog-stock-job.producer';
import { CatalogVariationJobProducer } from '../jobs/producers/catalog-variation-job.producer';
import { CatalogJobRetryService } from '../jobs/services/catalog-job-retry.service';
import { JobStatusService } from '../jobs/services/job-status.service';

const EnqueueBaseSchema = z.object({
  accountId: z.string().trim().min(1),
  force: z.boolean().optional().default(false),
  requestId: z.string().trim().min(1).optional(),
});

const EnqueueProductPrepareSchema = z.object({
  accountId: z.string().trim().min(1),
  product: z.unknown(),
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

@Controller('admin/jobs/catalog')
export class CatalogJobsAdminController {
  constructor(
    private readonly queueStatus: JobStatusService,
    private readonly attempts: JobAttemptService,
    private readonly retry: CatalogJobRetryService,
    private readonly productJobs: CatalogProductJobProducer,
    private readonly variationJobs: CatalogVariationJobProducer,
    private readonly imageJobs: CatalogImageJobProducer,
    private readonly priceJobs: CatalogPriceJobProducer,
    private readonly stockJobs: CatalogStockJobProducer,
  ) {}

  @Get('queues')
  async queues() {
    return this.queueStatus.getCatalogQueuesStatus();
  }

  @Get('attempts')
  async listAttempts(@Query() query: unknown) {
    const filters: ListJobAttemptsFilters = parseInput(AttemptsQuerySchema, query);
    return this.attempts.listAttempts(filters);
  }

  @Get('attempts/:id')
  async getAttempt(@Param('id') id: string) {
    return this.attempts.findById(id);
  }

  @Post('attempts/:id/retry')
  async retryAttempt(@Param('id') id: string) {
    return this.retry.retryJobAttempt(id);
  }

  @Post('products/prepare')
  async enqueuePrepareProduct(@Body() body: unknown) {
    const parsed = parseInput(EnqueueProductPrepareSchema, body);
    return this.productJobs.enqueuePrepareBlingProduct({
      accountId: parsed.accountId,
      rawBlingProduct: parsed.product,
      requestId: parsed.requestId,
    });
  }

  @Post('products/:sku/sync-simple')
  async enqueueSimpleProduct(@Param('sku') sku: string, @Body() body: unknown) {
    const parsed = parseInput(
      EnqueueBaseSchema.extend({ allowMissingBrand: z.boolean().optional() }),
      body,
    );
    return this.productJobs.enqueueSyncSimpleProduct({
      accountId: parsed.accountId,
      sku: decodeURIComponent(sku),
      force: parsed.force,
      allowMissingBrand: parsed.allowMissingBrand,
      requestId: parsed.requestId,
    });
  }

  @Post('products/:parentSku/variations/prepare')
  async enqueuePrepareVariations(@Param('parentSku') parentSku: string, @Body() body: unknown) {
    const parsed = parseInput(EnqueueProductPrepareSchema, body);
    return this.variationJobs.enqueuePrepareProductVariations({
      accountId: parsed.accountId,
      parentSku: decodeURIComponent(parentSku),
      rawBlingProduct: parsed.product,
      requestId: parsed.requestId,
    });
  }

  @Post('products/:parentSku/variations/sync')
  async enqueueVariations(@Param('parentSku') parentSku: string, @Body() body: unknown) {
    const parsed = parseInput(
      EnqueueBaseSchema.extend({ allowMissingAttributes: z.boolean().optional() }),
      body,
    );
    return this.variationJobs.enqueueSyncProductVariations({
      accountId: parsed.accountId,
      parentSku: decodeURIComponent(parentSku),
      force: parsed.force,
      allowMissingAttributes: parsed.allowMissingAttributes,
      requestId: parsed.requestId,
    });
  }

  @Post('variations/:variationSku/sync')
  async enqueueSingleVariation(@Param('variationSku') variationSku: string, @Body() body: unknown) {
    const parsed = parseInput(
      EnqueueBaseSchema.extend({ allowMissingAttributes: z.boolean().optional() }),
      body,
    );
    return this.variationJobs.enqueueSyncSingleVariation({
      accountId: parsed.accountId,
      variationSku: decodeURIComponent(variationSku),
      force: parsed.force,
      allowMissingAttributes: parsed.allowMissingAttributes,
      requestId: parsed.requestId,
    });
  }

  @Post('products/:parentSku/images/prepare')
  async enqueuePrepareImages(@Param('parentSku') parentSku: string, @Body() body: unknown) {
    const parsed = parseInput(EnqueueProductPrepareSchema, body);
    return this.imageJobs.enqueuePrepareProductImages({
      accountId: parsed.accountId,
      parentSku: decodeURIComponent(parentSku),
      rawBlingProduct: parsed.product,
      requestId: parsed.requestId,
    });
  }

  @Post('products/:parentSku/images/sync')
  async enqueueImages(@Param('parentSku') parentSku: string, @Body() body: unknown) {
    const parsed = parseInput(EnqueueBaseSchema, body);
    return this.imageJobs.enqueueSyncProductImages({
      accountId: parsed.accountId,
      parentSku: decodeURIComponent(parentSku),
      force: parsed.force,
      requestId: parsed.requestId,
    });
  }

  @Post('images/:imageMappingId/sync')
  async enqueueSingleImage(@Param('imageMappingId') imageMappingId: string, @Body() body: unknown) {
    const parsed = parseInput(EnqueueBaseSchema, body);
    return this.imageJobs.enqueueSyncSingleImage({
      accountId: parsed.accountId,
      imageMappingId: decodeURIComponent(imageMappingId),
      force: parsed.force,
      requestId: parsed.requestId,
    });
  }

  @Post('products/:sku/price/sync')
  async enqueueProductPrice(@Param('sku') sku: string, @Body() body: unknown) {
    const parsed = parseInput(EnqueueBaseSchema, body);
    return this.priceJobs.enqueueSyncProductPrice({
      accountId: parsed.accountId,
      sku: decodeURIComponent(sku),
      force: parsed.force,
      requestId: parsed.requestId,
    });
  }

  @Post('variations/:variationSku/price/sync')
  async enqueueVariationPrice(@Param('variationSku') variationSku: string, @Body() body: unknown) {
    const parsed = parseInput(EnqueueBaseSchema, body);
    return this.priceJobs.enqueueSyncVariationPrice({
      accountId: parsed.accountId,
      variationSku: decodeURIComponent(variationSku),
      force: parsed.force,
      requestId: parsed.requestId,
    });
  }

  @Post('products/:sku/stock/sync')
  async enqueueProductStock(@Param('sku') sku: string, @Body() body: unknown) {
    const parsed = parseInput(EnqueueBaseSchema, body);
    return this.stockJobs.enqueueSyncProductStock({
      accountId: parsed.accountId,
      sku: decodeURIComponent(sku),
      force: parsed.force,
      requestId: parsed.requestId,
    });
  }

  @Post('variations/:variationSku/stock/sync')
  async enqueueVariationStock(@Param('variationSku') variationSku: string, @Body() body: unknown) {
    const parsed = parseInput(EnqueueBaseSchema, body);
    return this.stockJobs.enqueueSyncVariationStock({
      accountId: parsed.accountId,
      variationSku: decodeURIComponent(variationSku),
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
