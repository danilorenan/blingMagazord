import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { OrderRoutingAdminController } from '../../src/admin/order-routing-admin.controller';
import { OrderSubMappingsAdminController } from '../../src/admin/order-sub-mappings-admin.controller';
import { OrderDepositSplitService } from '../../src/domain/orders/order-deposit-split.service';
import { OrderRoutingResolverService } from '../../src/domain/orders/order-routing-resolver.service';
import { OrderSubMappingService } from '../../src/domain/orders/order-sub-mapping.service';
import { OrderSuborderReadinessService } from '../../src/domain/orders/order-suborder-readiness.service';
import { setupApplication } from '../../src/setup-application';

describe('Order routing admin e2e', () => {
  let app: INestApplication;
  const routing = {
    getConfigStatus: jest.fn().mockResolvedValue({
      routingRequired: false,
      rulesCount: 3,
      activeRulesCount: 3,
      configuredDeposits: ['251', '250', '249'],
      configuredTargetSlugs: ['loja-real-oauth', 'bling-determine', 'bling-mimar-e-amar'],
      connectedTargetAccounts: [{ targetBlingAccountSlug: 'loja-real-oauth' }],
      officialDepositRouteStatus: [
        {
          depositId: '251',
          merchantName: 'CAME KIDS',
          targetBlingAccountSlug: 'loja-real-oauth',
          status: 'CONNECTED_CURRENTLY',
          configured: true,
          targetExists: true,
          targetActive: true,
        },
        {
          depositId: '250',
          merchantName: 'DETERMINE',
          targetBlingAccountSlug: 'bling-determine',
          status: 'PENDING_CONNECTION',
          configured: true,
          targetExists: false,
          targetActive: false,
        },
        {
          depositId: '249',
          merchantName: 'MIMAR E AMAR',
          targetBlingAccountSlug: 'bling-mimar-e-amar',
          status: 'PENDING_CONNECTION',
          configured: true,
          targetExists: false,
          targetActive: false,
        },
      ],
      missingTargetAccounts: [
        {
          ruleId: 'determine',
          ruleName: 'DETERMINE por deposito 250',
          targetBlingAccountSlug: 'bling-determine',
          targetExists: false,
          targetActive: false,
          hasBlingClientId: false,
          hasBlingClientSecret: false,
          hasBlingRefreshToken: false,
        },
        {
          ruleId: 'mimar-e-amar',
          ruleName: 'MIMAR E AMAR por deposito 249',
          targetBlingAccountSlug: 'bling-mimar-e-amar',
          targetExists: false,
          targetActive: false,
          hasBlingClientId: false,
          hasBlingClientSecret: false,
          hasBlingRefreshToken: false,
        },
      ],
      inactiveTargetAccounts: [],
      depositsWithoutConfiguredTarget: [],
      configWarnings: [
        'ROUTING_REQUIRED_DISABLED',
        'DETERMINE_NOT_CONNECTED',
        'MIMAR_E_AMAR_NOT_CONNECTED',
      ],
      configBlockers: [],
      writesPerformed: false,
    }),
    listRules: jest.fn().mockResolvedValue({
      routingRequired: false,
      rulesCount: 1,
      activeRulesCount: 1,
      rules: [{ id: 'rule-1', name: 'Loja 1' }],
      writesPerformed: false,
    }),
    previewRules: jest.fn().mockResolvedValue({
      routingRequired: false,
      rulesCount: 1,
      activeRulesCount: 1,
      configWarnings: [],
      configBlockers: [],
      writesPerformed: false,
    }),
    previewRuleAgainstOrder: jest.fn().mockResolvedValue({
      wouldMatch: true,
      extractedValuePreview: '251',
      extractedValuesPreview: ['251'],
      distinctValues: ['251'],
      allMatched: true,
      anyMatched: true,
      detectedDepositoIds: ['251'],
      detectedDepositoNomes: ['CAME KIDS'],
      itemCount: 1,
      targetAccountResolved: true,
      targetAccountExists: true,
      blockers: [],
      warnings: [],
      writesPerformed: false,
    }),
    resolve: jest.fn().mockResolvedValue({
      routingRequired: true,
      status: 'RESOLVED',
      sourceMagazordAccountId: 'source-account-1',
      magazordOrderId: 'mag-order-1',
      targetBlingAccountId: 'target-bling-1',
      targetBlingAccountSlug: 'bling-loja-1',
      matchedRules: [{ id: 'rule-1', name: 'Loja 1' }],
      evidence: {},
      blockers: [],
      warnings: [],
      confidence: 1,
    }),
  };
  const split = {
    preview: jest.fn().mockResolvedValue({
      orderSplitPreview: {
        sourceMagazordOrderId: 'mag-order-1',
        splitRequired: true,
        modelReadiness: {
          orderSubMappingSupported: true,
          migrationRequired: false,
          executionAllowed: false,
        },
        groups: [
          {
            depositId: '251',
            targetBlingAccountSlug: 'loja-real-oauth',
            skus: ['SKU-1'],
            idempotencyPreview: { idempotencyStatus: 'BLOCKED' },
          },
          {
            depositId: '250',
            targetBlingAccountSlug: 'bling-determine',
            skus: ['SKU-2'],
            idempotencyPreview: { idempotencyStatus: 'BLOCKED' },
          },
        ],
        writesPerformed: false,
      },
      writesPerformed: false,
    }),
  };
  const orderSubMappings = {
    listBySourceOrder: jest.fn().mockResolvedValue([]),
    toReadDto: jest.fn((mapping: unknown) => mapping),
    planDraftsFromSplitPreview: jest.fn().mockResolvedValue({
      sourceAccountId: 'source-account-1',
      magazordOrderId: 'mag-order-1',
      plannedSubMappings: [
        {
          depositId: '251',
          targetBlingAccountSlug: 'loja-real-oauth',
          numeroLoja: 'MAGAZORD-mag-order-1-DEP251',
          statusPlanned: 'READY',
        },
      ],
      writesPerformed: false,
    }),
    createDraftsFromSplitPreview: jest.fn().mockResolvedValue({
      sourceAccountId: 'source-account-1',
      magazordOrderId: 'mag-order-1',
      createdCount: 1,
      skippedCount: 0,
      blockedCount: 0,
      writesPerformed: true,
      providerWritesPerformed: false,
    }),
  };
  const suborderReadiness = {
    getBatchReadiness: jest.fn().mockResolvedValue({
      orderSubMappings: [],
      summary: {
        total: 0,
        readyForPayloadPreviewCount: 0,
        blockedCount: 0,
        executionAllowed: false,
      },
      writesPerformed: false,
    }),
    getSuborderReadiness: jest.fn().mockResolvedValue({
      orderSubMappingId: 'sub-1',
      readyForPayloadPreview: true,
      readyForRealExecution: false,
      executionAllowed: false,
      blockers: ['SUBORDER_REAL_EXECUTION_NOT_IMPLEMENTED'],
      writesPerformed: false,
    }),
    debugSuborderBlingPayload: jest.fn().mockResolvedValue({
      orderSubMapping: { id: 'sub-1' },
      payloadPreview: {
        numeroLoja: 'MAGAZORD-mag-order-1-DEP251',
        itens: [{ codigo: 'SKU-1' }],
      },
      validForRealExecution: false,
      writesPerformed: false,
    }),
    getExecutionPreview: jest.fn().mockResolvedValue({
      sourceMagazordAccountId: 'source-account-1',
      magazordOrderId: 'mag-order-1',
      orderSubMappingId: 'sub-1',
      depositId: '251',
      targetBlingAccountSlug: 'loja-real-oauth',
      targetBlingAccountId: 'target-account-1',
      numeroLoja: 'MAGAZORD-mag-order-1-DEP251',
      currentStatus: 'READY',
      blockers: ['SUBORDER_REAL_EXECUTION_NOT_ENABLED'],
      executionAllowed: false,
      providerWritesPlanned: false,
      writesPerformed: false,
    }),
    blockedExecuteOneSuborderReal: jest.fn().mockResolvedValue({
      success: false,
      code: 'SUBORDER_REAL_EXECUTION_NOT_ENABLED',
      message: 'Real suborder execution is not enabled or implemented in this stage.',
      executionAllowed: false,
      providerWritesPerformed: false,
      writesPerformed: false,
    }),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [OrderRoutingAdminController, OrderSubMappingsAdminController],
      providers: [
        { provide: OrderRoutingResolverService, useValue: routing },
        { provide: OrderDepositSplitService, useValue: split },
        { provide: OrderSubMappingService, useValue: orderSubMappings },
        { provide: OrderSuborderReadinessService, useValue: suborderReadiness },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    setupApplication(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('resolves routing using a read-only endpoint', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/order-routing/source-account-1/magazord-orders/mag-order-1/resolve')
      .expect(200);

    expect(response.body.data.status).toBe('RESOLVED');
    expect(response.body.data.targetBlingAccountId).toBe('target-bling-1');
    expect(routing.resolve).toHaveBeenCalledWith({
      sourceMagazordAccountId: 'source-account-1',
      magazordOrderId: 'mag-order-1',
    });
    expect(JSON.stringify(response.body)).not.toContain('access_token');
    expect(JSON.stringify(response.body)).not.toContain('client_secret');
  });

  it('previews order split without writing', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/order-routing/source-account-1/magazord-orders/mag-order-1/split-preview')
      .expect(200);

    expect(response.body.data.orderSplitPreview).toMatchObject({
      splitRequired: true,
      modelReadiness: { executionAllowed: false },
      writesPerformed: false,
      groups: [
        expect.objectContaining({ depositId: '251', skus: ['SKU-1'] }),
        expect.objectContaining({ depositId: '250', skus: ['SKU-2'] }),
      ],
    });
    expect(response.body.data.writesPerformed).toBe(false);
    expect(split.preview).toHaveBeenCalledWith('source-account-1', 'mag-order-1');
  });

  it('lists order sub mappings without writing', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/order-sub-mappings/source-account-1/magazord-orders/mag-order-1')
      .expect(200);

    expect(response.body.data).toMatchObject({
      sourceAccountId: 'source-account-1',
      magazordOrderId: 'mag-order-1',
      count: 0,
      subMappings: [],
      writesPerformed: false,
    });
    expect(orderSubMappings.listBySourceOrder).toHaveBeenCalledWith(
      'source-account-1',
      'mag-order-1',
    );
  });

  it('previews local submapping drafts without writing', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/order-sub-mappings/source-account-1/magazord-orders/mag-order-1/draft-preview')
      .expect(200);

    expect(response.body.data).toMatchObject({
      plannedSubMappings: [
        expect.objectContaining({
          depositId: '251',
          numeroLoja: 'MAGAZORD-mag-order-1-DEP251',
          statusPlanned: 'READY',
        }),
      ],
      writesPerformed: false,
    });
  });

  it('returns batch suborder readiness without writing', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/order-sub-mappings/source-account-1/magazord-orders/mag-order-1/readiness')
      .expect(200);

    expect(response.body.data).toMatchObject({
      summary: { executionAllowed: false },
      writesPerformed: false,
    });
    expect(suborderReadiness.getBatchReadiness).toHaveBeenCalledWith(
      'source-account-1',
      'mag-order-1',
    );
  });

  it('returns suborder readiness and payload debug without writing', async () => {
    const readinessResponse = await request(app.getHttpServer())
      .get(
        '/admin/order-sub-mappings/source-account-1/magazord-orders/mag-order-1/suborders/sub-1/readiness',
      )
      .expect(200);

    expect(readinessResponse.body.data).toMatchObject({
      orderSubMappingId: 'sub-1',
      readyForRealExecution: false,
      writesPerformed: false,
    });

    const payloadResponse = await request(app.getHttpServer())
      .get(
        '/admin/order-sub-mappings/source-account-1/magazord-orders/mag-order-1/suborders/sub-1/bling-payload-debug',
      )
      .expect(200);

    expect(payloadResponse.body.data).toMatchObject({
      validForRealExecution: false,
      writesPerformed: false,
    });
  });

  it('previews future suborder execution without writing', async () => {
    const response = await request(app.getHttpServer())
      .get(
        '/admin/order-sub-mappings/source-account-1/magazord-orders/mag-order-1/suborders/sub-1/execution-preview',
      )
      .expect(200);

    expect(response.body.data).toMatchObject({
      orderSubMappingId: 'sub-1',
      executionAllowed: false,
      providerWritesPlanned: false,
      writesPerformed: false,
      blockers: ['SUBORDER_REAL_EXECUTION_NOT_ENABLED'],
    });
    expect(suborderReadiness.getExecutionPreview).toHaveBeenCalledWith(
      'source-account-1',
      'mag-order-1',
      'sub-1',
    );
  });

  it('keeps the future execute-one-suborder-real endpoint blocked', async () => {
    const response = await request(app.getHttpServer())
      .post(
        '/admin/order-sub-mappings/source-account-1/magazord-orders/mag-order-1/suborders/sub-1/execute-one-suborder-real',
      )
      .send({
        confirmRealExecution: true,
        confirmationPhrase: 'I_UNDERSTAND_THIS_CREATES_ONE_REAL_BLING_SUBORDER',
        confirmSuborderOnly: true,
        suborderConfirmationPhrase: 'I_UNDERSTAND_ONLY_ITEMS_FROM_THIS_DEPOSIT_WILL_BE_SENT',
        overrideWarnings: false,
        acceptedWarnings: [],
        warningAcceptancePhrase: 'I_ACCEPT_SUBORDER_WARNINGS_FOR_ONE_ORDER',
        force: false,
      })
      .expect(201);

    expect(response.body.data).toMatchObject({
      success: false,
      code: 'SUBORDER_REAL_EXECUTION_NOT_ENABLED',
      executionAllowed: false,
      providerWritesPerformed: false,
      writesPerformed: false,
    });
    expect(suborderReadiness.blockedExecuteOneSuborderReal).toHaveBeenCalledWith(
      'source-account-1',
      'mag-order-1',
      'sub-1',
    );
  });

  it('requires explicit confirmation before creating local submapping drafts', async () => {
    await request(app.getHttpServer())
      .post(
        '/admin/order-sub-mappings/source-account-1/magazord-orders/mag-order-1/create-drafts-from-split',
      )
      .send({})
      .expect(400);

    const response = await request(app.getHttpServer())
      .post(
        '/admin/order-sub-mappings/source-account-1/magazord-orders/mag-order-1/create-drafts-from-split',
      )
      .send({
        confirmLocalDraftCreation: true,
        confirmationPhrase: 'I_UNDERSTAND_THIS_ONLY_CREATES_LOCAL_ORDER_SUBMAPPING_DRAFTS',
      })
      .expect(201);

    expect(response.body.data).toMatchObject({
      createdCount: 1,
      writesPerformed: true,
      providerWritesPerformed: false,
    });
  });

  it('returns routing config status without provider writes', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/order-routing/config-status')
      .expect(200);

    expect(response.body.data).toMatchObject({
      routingRequired: false,
      rulesCount: 3,
      configuredDeposits: ['251', '250', '249'],
      writesPerformed: false,
    });
    expect(JSON.stringify(response.body)).not.toContain('[CIRCULAR]');
    expect(routing.getConfigStatus).toHaveBeenCalledTimes(1);
  });

  it('lists loaded routing rules safely', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/order-routing/rules')
      .expect(200);

    expect(response.body.data.rules[0].id).toBe('rule-1');
    expect(response.body.data.writesPerformed).toBe(false);
    expect(JSON.stringify(response.body)).not.toContain('refresh_token');
  });

  it('previews routing rules without persisting or calling providers', async () => {
    const response = await request(app.getHttpServer())
      .post('/admin/order-routing/rules/preview')
      .send({
        rules: [
          {
            id: 'rule-preview',
            name: 'Preview',
            isActive: true,
            matchType: 'SKU_PREFIX',
            expectedValue: 'SKU',
            targetBlingAccountSlug: 'loja-bling-1',
            priority: 1,
            stopProcessing: true,
          },
        ],
      })
      .expect(201);

    expect(response.body.data.writesPerformed).toBe(false);
    expect(routing.previewRules).toHaveBeenCalledWith([
      expect.objectContaining({ id: 'rule-preview' }),
    ]);
  });

  it('previews one routing rule against a stored order without writing', async () => {
    const response = await request(app.getHttpServer())
      .post('/admin/order-routing/rules/preview')
      .send({
        sourceAccountId: 'source-account-1',
        magazordOrderId: 'mag-order-1',
        rule: {
          name: 'CAME KIDS por deposito 251',
          matchType: 'ALL_ITEMS_FIELD_EQUALS',
          rawFieldPath: 'data.arrayPedidoRastreio[*].pedidoItem[*].deposito',
          expectedValue: '251',
          targetBlingAccountSlug: 'bling-came-kids',
          priority: 100,
        },
      })
      .expect(201);

    expect(response.body.data).toMatchObject({
      wouldMatch: true,
      extractedValuesPreview: ['251'],
      distinctValues: ['251'],
      allMatched: true,
      anyMatched: true,
      detectedDepositoIds: ['251'],
      itemCount: 1,
      writesPerformed: false,
    });
    expect(routing.previewRuleAgainstOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceAccountId: 'source-account-1',
        magazordOrderId: 'mag-order-1',
      }),
    );
  });

  it('previews a non-official deposit with a clear read-only warning', async () => {
    routing.previewRuleAgainstOrder.mockResolvedValueOnce({
      wouldMatch: true,
      distinctValues: ['186'],
      detectedDepositoIds: ['186'],
      detectedDepositoNomes: ['Lojista Pavani Calcados'],
      depositId: '186',
      officialInitialDeposit: false,
      productionRoutingRecommendation: 'NOT_RECOMMENDED_FOR_PRODUCTION_ROUTING',
      targetAccountResolved: true,
      targetAccountExists: true,
      blockers: [],
      warnings: ['DEPOSIT_NOT_IN_OFFICIAL_INITIAL_ROUTES'],
      writesPerformed: false,
    });

    const response = await request(app.getHttpServer())
      .post('/admin/order-routing/rules/preview')
      .send({
        sourceAccountId: 'source-account-1',
        magazordOrderId: '0012605146661',
        rule: {
          name: 'Pavani teste deposito 186',
          matchType: 'ALL_ITEMS_FIELD_EQUALS',
          rawFieldPath: 'data.arrayPedidoRastreio[*].pedidoItem[*].deposito',
          expectedValue: '186',
          targetBlingAccountSlug: 'loja-real-oauth',
          priority: 100,
        },
      })
      .expect(201);

    expect(response.body.data).toMatchObject({
      wouldMatch: true,
      distinctValues: ['186'],
      detectedDepositoNomes: ['Lojista Pavani Calcados'],
      warnings: ['DEPOSIT_NOT_IN_OFFICIAL_INITIAL_ROUTES'],
      writesPerformed: false,
    });
  });
});
