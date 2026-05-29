import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { CatalogJobsAdminController } from '../../src/admin/catalog-jobs-admin.controller';
import { ValidationDomainError } from '../../src/common/errors/domain-errors';
import { JobAttemptService } from '../../src/domain/sync/job-attempt.service';
import { CATALOG_PRODUCT_QUEUE } from '../../src/jobs/queues/catalog-queue.constants';
import { CatalogImageJobProducer } from '../../src/jobs/producers/catalog-image-job.producer';
import { CatalogPriceJobProducer } from '../../src/jobs/producers/catalog-price-job.producer';
import { CatalogProductJobProducer } from '../../src/jobs/producers/catalog-product-job.producer';
import { CatalogStockJobProducer } from '../../src/jobs/producers/catalog-stock-job.producer';
import { CatalogVariationJobProducer } from '../../src/jobs/producers/catalog-variation-job.producer';
import { CatalogJobRetryService } from '../../src/jobs/services/catalog-job-retry.service';
import { JobStatusService } from '../../src/jobs/services/job-status.service';
import { setupApplication } from '../../src/setup-application';

describe('Catalog jobs admin e2e', () => {
  let app: INestApplication;
  const queueStatus = {
    getCatalogQueuesStatus: jest.fn().mockResolvedValue([
      {
        queueName: CATALOG_PRODUCT_QUEUE,
        waiting: 0,
        active: 0,
        completed: 0,
        failed: 0,
        delayed: 0,
        paused: 0,
      },
    ]),
  };
  const attempts = {
    listAttempts: jest.fn().mockResolvedValue([]),
    findById: jest.fn().mockResolvedValue({ id: 'attempt-1', status: 'DEAD' }),
  };
  const retry = {
    retryJobAttempt: jest.fn().mockResolvedValue({ jobId: 'retry-job-1', status: 'ENQUEUED' }),
  };
  const productJobs = {
    enqueuePrepareBlingProduct: jest
      .fn()
      .mockRejectedValue(new ValidationDomainError('Job payload contains sensitive fields')),
    enqueueSyncSimpleProduct: jest.fn().mockResolvedValue({
      queueName: CATALOG_PRODUCT_QUEUE,
      jobName: 'sync-simple-product',
      jobId: 'job-simple',
      status: 'ENQUEUED',
    }),
  };
  const priceJobs = {
    enqueueSyncProductPrice: jest.fn().mockResolvedValue({
      queueName: 'catalog-price-queue',
      jobName: 'sync-product-price',
      jobId: 'job-price',
      status: 'ENQUEUED',
    }),
  };
  const stockJobs = {
    enqueueSyncProductStock: jest.fn().mockResolvedValue({
      queueName: 'catalog-stock-queue',
      jobName: 'sync-product-stock',
      jobId: 'job-stock',
      status: 'ENQUEUED',
    }),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [CatalogJobsAdminController],
      providers: [
        { provide: JobStatusService, useValue: queueStatus },
        { provide: JobAttemptService, useValue: attempts },
        { provide: CatalogJobRetryService, useValue: retry },
        { provide: CatalogProductJobProducer, useValue: productJobs },
        { provide: CatalogVariationJobProducer, useValue: {} },
        { provide: CatalogImageJobProducer, useValue: {} },
        { provide: CatalogPriceJobProducer, useValue: priceJobs },
        { provide: CatalogStockJobProducer, useValue: stockJobs },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    setupApplication(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('lists queues and attempts', async () => {
    const queues = await request(app.getHttpServer()).get('/admin/jobs/catalog/queues').expect(200);
    const attemptList = await request(app.getHttpServer())
      .get('/admin/jobs/catalog/attempts?accountId=account-1')
      .expect(200);
    expect(queues.body.data[0].queueName).toBe(CATALOG_PRODUCT_QUEUE);
    expect(attemptList.body.data).toEqual([]);
    expectNoSecrets([queues.body, attemptList.body]);
  });

  it('enqueues product, price and stock jobs', async () => {
    const simple = await request(app.getHttpServer())
      .post('/admin/jobs/catalog/products/SKU-001/sync-simple')
      .send({ accountId: 'account-1', force: false })
      .expect(201);
    const price = await request(app.getHttpServer())
      .post('/admin/jobs/catalog/products/SKU-001/price/sync')
      .send({ accountId: 'account-1', force: false })
      .expect(201);
    const stock = await request(app.getHttpServer())
      .post('/admin/jobs/catalog/products/SKU-001/stock/sync')
      .send({ accountId: 'account-1', force: false })
      .expect(201);

    expect(simple.body.data.status).toBe('ENQUEUED');
    expect(price.body.data.status).toBe('ENQUEUED');
    expect(stock.body.data.status).toBe('ENQUEUED');
    expectNoSecrets([simple.body, price.body, stock.body]);
  });

  it('retries attempts and rejects sensitive enqueue payloads safely', async () => {
    const retried = await request(app.getHttpServer())
      .post('/admin/jobs/catalog/attempts/attempt-1/retry')
      .send({})
      .expect(201);
    expect(retried.body.data.jobId).toBe('retry-job-1');

    const rejected = await request(app.getHttpServer())
      .post('/admin/jobs/catalog/products/prepare')
      .send({
        accountId: 'account-1',
        product: { codigo: 'SKU-001', authorization: 'Bearer secret' },
      })
      .expect(400);
    expect(rejected.body.error.code).toBe('VALIDATION_ERROR');
    expectNoSecrets(rejected.body);
  });
});

function expectNoSecrets(value: unknown): void {
  const serialized = JSON.stringify(value);
  for (const forbidden of [
    'access_token',
    'refresh_token',
    'client_secret',
    'Authorization',
    'Bearer',
    'magazordApiToken',
    'magazordApiSecret',
    'X-API-Key',
    'X-API-Secret',
    'encrypted',
  ]) {
    expect(serialized).not.toContain(forbidden);
  }
}
