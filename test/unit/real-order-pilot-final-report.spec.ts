import { RealOrderPilotReportService } from '../../src/real-order-pilot/services/real-order-pilot-report.service';

describe('RealOrderPilotReportService final report', () => {
  const writeProbe = jest.fn();

  const config = {
    blingRealSyncEnabled: false,
    realOrderPilotEnabled: false,
    realOrderPilotAllowBlingWrite: false,
    realOrderPilotBlockExecutionByDefault: true,
    realControlledEnabled: false,
    realControlledBlockOrderRealSyncByDefault: true,
    realControlledBlockCatalogRealSyncByDefault: true,
    realControlledBlockInvoiceRealSyncByDefault: true,
    realControlledBlockFiscalEventRealSyncByDefault: true,
    magazordRealSyncEnabled: false,
    magazordOrderPollingEnabled: false,
    blingInvoicePollingEnabled: false,
  };

  const db = {
    pilotRun: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'run-real-controlled',
          status: 'PASSED',
          mode: 'REAL_CONTROLLED',
          allowedMagazordOrderIds: ['0012605146661'],
          steps: [
            {
              stepKey: 'DRY_RUN_ORDER_TO_BLING',
              status: 'PASSED',
              finishedAt: new Date('2026-05-22T13:00:00.000Z'),
            },
            {
              stepKey: 'REAL_SYNC_ORDER_TO_BLING',
              status: 'PASSED',
              finishedAt: new Date('2026-05-22T14:00:00.000Z'),
              result: {
                action: 'LINKED_AFTER_PROVIDER_SUCCESS',
                status: 'SYNCED',
                blingOrderId: '25902929271',
              },
            },
          ],
        },
      ]),
      findUnique: jest.fn(),
      create: writeProbe,
      update: writeProbe,
    },
    orderMapping: {
      update: writeProbe,
    },
    pilotRunStep: {
      update: writeProbe,
    },
  };

  const orders = {
    findByMagazordOrderId: jest.fn().mockResolvedValue({
      id: 'order-map-1',
      magazordOrderId: '0012605146661',
      syncStatus: 'IMPORTED_TO_BLING',
      status: 'IMPORTED_TO_BLING',
      blingOrderId: '25902929271',
      lastSyncedAt: new Date('2026-05-22T14:00:00.000Z'),
      lastError: null,
    }),
  };
  const items = {
    listByOrder: jest
      .fn()
      .mockResolvedValue([
        { sku: '57078117-25-MARI' },
        { sku: '57104002-25-PRET' },
        { sku: '60026155-25-AZUL' },
      ]),
  };
  const safety = {
    sanitizeOutput<T>(value: T): T {
      return value;
    },
  };
  const readiness = {
    getReadiness: jest.fn().mockResolvedValue({
      readyForRealExecution: false,
      hasBlingOrderId: true,
      blockers: [],
      routing: {
        routingRequired: true,
        routingStatus: 'RESOLVED',
        targetBlingAccountId: 'target-bling-1',
      },
    }),
  };
  const blingVerification = {
    verify: jest.fn().mockResolvedValue({
      localMapping: {
        blingOrderId: '25902929271',
        status: 'IMPORTED_TO_BLING',
      },
      pilotStep: {
        status: 'PASSED',
        result: {
          action: 'LINKED_AFTER_PROVIDER_SUCCESS',
          status: 'SYNCED',
          blingOrderId: '25902929271',
        },
      },
      consistency: {
        apiFoundByNumeroLoja: true,
        apiFoundById: true,
        idMatchesLocal: true,
        numeroLojaMatchesExpected: true,
      },
    }),
  };
  const orderBlingSync = {
    debugBlingPayloadForRealExecution: jest.fn().mockResolvedValue({
      validForRealExecution: true,
      blockers: [],
      warnings: [],
      writesPerformed: false,
      routing: {
        routingRequired: true,
        routingStatus: 'RESOLVED',
        targetBlingAccountId: 'target-bling-1',
      },
    }),
  };
  const contactFlow = {
    verifyByDocument: jest.fn().mockResolvedValue({
      found: true,
      blingContactId: 'contact-1',
      writesPerformed: false,
    }),
  };
  const orderDepositSplit = {
    previewSplit: jest.fn().mockResolvedValue({
      splitRequired: false,
      distinctDeposits: ['186'],
      executionAllowed: false,
      writesPerformed: false,
    }),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('consolidates a read-only final report after the unit real sale', async () => {
    const service = new RealOrderPilotReportService(
      config as never,
      db as never,
      orders as never,
      items as never,
      safety as never,
      readiness as never,
      blingVerification as never,
      orderBlingSync as never,
      orderDepositSplit as never,
      contactFlow as never,
    );

    const result = await service.getFinalReport(
      'dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66',
      '0012605146661',
    );

    expect(result).toMatchObject({
      success: true,
      reportType: 'FIRST_REAL_ORDER_STAGE_38_FINAL_REPORT',
      writesPerformed: false,
      noExternalWritesPerformedByReport: true,
      antiDuplicationEvidence: {
        localHasBlingOrderId: true,
        apiFoundByNumeroLoja: true,
        apiFoundById: true,
        idMatchesLocal: true,
        numeroLojaMatchesExpected: true,
      },
      environmentSafety: {
        realOrderPilotBlocked: true,
        realControlledOrderSyncBlocked: true,
        blingRealSyncBlocked: true,
        massSyncAndPollingBlocked: true,
        catalogRealSyncBlocked: true,
      },
      routing: {
        fromReadiness: {
          routingStatus: 'RESOLVED',
          targetBlingAccountId: 'target-bling-1',
        },
        fromPayloadDebug: {
          routingStatus: 'RESOLVED',
          targetBlingAccountId: 'target-bling-1',
        },
      },
      stage38Closure: {
        contactHandledInControlledStep: true,
        saleLinkedLocally: true,
        saleVerifiedByNumeroLoja: true,
        saleVerifiedById: true,
        idMatchesLocal: true,
        numeroLojaMatchesExpected: true,
        parserPostPostFixed: true,
        manualReconciliationRecorded: true,
      },
    });
    expect(writeProbe).not.toHaveBeenCalled();
    expect(orderBlingSync.debugBlingPayloadForRealExecution).toHaveBeenCalledTimes(1);
    expect(contactFlow.verifyByDocument).toHaveBeenCalledTimes(1);
    expect(blingVerification.verify).toHaveBeenCalledTimes(1);
  });
});
