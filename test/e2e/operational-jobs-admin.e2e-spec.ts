import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { OperationalJobsAdminController } from '../../src/admin/operational-jobs-admin.controller';
import { ValidationDomainError } from '../../src/common/errors/domain-errors';
import { JobAttemptService } from '../../src/domain/sync/job-attempt.service';
import { ORDERS_QUEUE } from '../../src/jobs/queues/operational-queue.constants';
import { FiscalEventJobProducer } from '../../src/jobs/producers/fiscal-event-job.producer';
import { InvoiceJobProducer } from '../../src/jobs/producers/invoice-job.producer';
import { OrderJobProducer } from '../../src/jobs/producers/order-job.producer';
import { OperationalJobRetryService } from '../../src/jobs/services/operational-job-retry.service';
import { OperationalJobStatusService } from '../../src/jobs/services/operational-job-status.service';
import { setupApplication } from '../../src/setup-application';

describe('Operational jobs admin e2e', () => {
  let app: INestApplication;
  const queueStatus = {
    getOperationalQueuesStatus: jest.fn().mockResolvedValue([
      {
        queueName: ORDERS_QUEUE,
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
  const orderJobs = {
    enqueuePrepareMagazordOrder: jest
      .fn()
      .mockRejectedValue(new ValidationDomainError('Job payload contains sensitive fields')),
    enqueueSyncOrderToBling: jest.fn().mockResolvedValue({
      queueName: ORDERS_QUEUE,
      jobName: 'sync-order-to-bling',
      jobId: 'job-order',
      status: 'ENQUEUED',
    }),
    enqueueReprocessOrder: jest.fn().mockResolvedValue({
      queueName: 'operations-maintenance-queue',
      jobName: 'reprocess-order',
      jobId: 'job-reprocess-order',
      status: 'ENQUEUED',
    }),
  };
  const invoiceJobs = {
    enqueuePrepareBlingInvoice: jest
      .fn()
      .mockRejectedValue(
        new ValidationDomainError('Operational job payload contains large XML fields'),
      ),
    enqueueSyncInvoiceToMagazord: jest.fn().mockResolvedValue({
      queueName: 'invoices-queue',
      jobName: 'sync-invoice-to-magazord',
      jobId: 'job-invoice',
      status: 'ENQUEUED',
    }),
    enqueueReprocessInvoice: jest.fn(),
  };
  const fiscalEventJobs = {
    enqueuePrepareFiscalEvent: jest.fn(),
    enqueueSyncFiscalEventToMagazord: jest.fn().mockResolvedValue({
      queueName: 'fiscal-events-queue',
      jobName: 'sync-fiscal-event-to-magazord',
      jobId: 'job-fiscal-event',
      status: 'ENQUEUED',
    }),
    enqueueReprocessFiscalEvent: jest.fn(),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [OperationalJobsAdminController],
      providers: [
        { provide: OperationalJobStatusService, useValue: queueStatus },
        { provide: JobAttemptService, useValue: attempts },
        { provide: OperationalJobRetryService, useValue: retry },
        { provide: OrderJobProducer, useValue: orderJobs },
        { provide: InvoiceJobProducer, useValue: invoiceJobs },
        { provide: FiscalEventJobProducer, useValue: fiscalEventJobs },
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
    const queues = await request(app.getHttpServer())
      .get('/admin/jobs/operations/queues')
      .expect(200);
    const attemptList = await request(app.getHttpServer())
      .get('/admin/jobs/operations/attempts?accountId=account-1')
      .expect(200);
    expect(queues.body.data[0].queueName).toBe(ORDERS_QUEUE);
    expect(attemptList.body.data).toEqual([]);
    expectNoSecrets([queues.body, attemptList.body]);
  });

  it('enqueues order, invoice and fiscal event sync jobs', async () => {
    const order = await request(app.getHttpServer())
      .post('/admin/jobs/orders/mag-order-1/sync-bling')
      .send({ accountId: 'account-1', force: false })
      .expect(201);
    const invoice = await request(app.getHttpServer())
      .post('/admin/jobs/invoices/bling-inv-1/sync-magazord')
      .send({ accountId: 'account-1', force: false })
      .expect(201);
    const fiscalEvent = await request(app.getHttpServer())
      .post('/admin/jobs/fiscal-events/cancel-1/sync-magazord')
      .send({ accountId: 'account-1', force: false })
      .expect(201);

    expect(order.body.data.status).toBe('ENQUEUED');
    expect(invoice.body.data.status).toBe('ENQUEUED');
    expect(fiscalEvent.body.data.status).toBe('ENQUEUED');
    expectNoSecrets([order.body, invoice.body, fiscalEvent.body]);
  });

  it('retries attempts and rejects unsafe enqueue payloads safely', async () => {
    const retried = await request(app.getHttpServer())
      .post('/admin/jobs/operations/attempts/attempt-1/retry')
      .send({})
      .expect(201);
    expect(retried.body.data.jobId).toBe('retry-job-1');

    const secretRejected = await request(app.getHttpServer())
      .post('/admin/jobs/orders/prepare')
      .send({
        accountId: 'account-1',
        order: { id: 'mag-order-1', authorization: 'Bearer secret' },
      })
      .expect(400);
    expect(secretRejected.body.error.code).toBe('VALIDATION_ERROR');

    const xmlRejected = await request(app.getHttpServer())
      .post('/admin/jobs/invoices/prepare')
      .send({
        accountId: 'account-1',
        invoice: { id: 'bling-inv-1', xml: `<xml>${'x'.repeat(3000)}</xml>` },
      })
      .expect(400);
    expect(xmlRejected.body.error.code).toBe('VALIDATION_ERROR');
    expectNoSecrets([secretRejected.body, xmlRejected.body]);
    expect(JSON.stringify(xmlRejected.body)).not.toContain('x'.repeat(100));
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
