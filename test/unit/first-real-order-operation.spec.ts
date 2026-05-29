import { FirstRealOrderPrepReadBlockedError } from '../../src/first-real-order-prep/first-real-order-prep.errors';
import { FirstRealOrderPrepSafetyService } from '../../src/first-real-order-prep/services/first-real-order-prep-safety.service';
import { FirstRealOrderMappingGuideService } from '../../src/first-real-order-prep/services/first-real-order-mapping-guide.service';
import { FirstRealOrderSkuAnalysisService } from '../../src/first-real-order-prep/services/first-real-order-sku-analysis.service';
import { FirstRealOrderDryRunFlowService } from '../../src/first-real-order-operation/services/first-real-order-dry-run-flow.service';
import { FirstRealOrderMappingValidationService } from '../../src/first-real-order-operation/services/first-real-order-mapping-validation.service';
import { FirstRealOrderOperationPlanService } from '../../src/first-real-order-operation/services/first-real-order-operation-plan.service';
import { FirstRealOrderOperationReportService } from '../../src/first-real-order-operation/services/first-real-order-operation-report.service';
import { FirstRealOrderOperationSafetyService } from '../../src/first-real-order-operation/services/first-real-order-operation-safety.service';
import { FirstRealOrderOperationStatusService } from '../../src/first-real-order-operation/services/first-real-order-operation-status.service';
import { FirstRealOrderRealReadFlowService } from '../../src/first-real-order-operation/services/first-real-order-real-read-flow.service';
import { FirstRealOrderSessionFlowService } from '../../src/first-real-order-operation/services/first-real-order-session-flow.service';
import { FirstRealOrderSkuResolutionFlowService } from '../../src/first-real-order-operation/services/first-real-order-sku-resolution-flow.service';

describe('FirstRealOrderOperation', () => {
  it('returns blocked status without secrets', async () => {
    const service = new FirstRealOrderOperationStatusService(
      config() as never,
      {
        getStatus: jest.fn().mockResolvedValue({ accountCandidate: { slug: 'loja-real-oauth' } }),
      } as never,
      safety(),
    );

    const result = await service.getStatus();
    const serialized = JSON.stringify(result);
    expect(serialized).toContain('FIRST_REAL_ORDER_OPERATION_DISABLED');
    expect(serialized).toContain('"blockBlingWrite":true');
    expectNoSecrets(result);
  });

  it('returns operational plan and does not alter env', async () => {
    const service = new FirstRealOrderOperationPlanService(
      { getEnvGuide: jest.fn().mockResolvedValue({ envChangedAutomatically: false }) } as never,
      safety(),
    );

    const result = await service.getPlan(accountId);
    expect(JSON.stringify(result)).toContain('FIRST_REAL_ORDER_PREP_ALLOW_MAGAZORD_READ=true');
    expect(JSON.stringify(result)).toContain('BLING_REAL_SYNC_ENABLED=false');
    expect(JSON.stringify(result)).toContain('"envChangedAutomatically":false');
    expectNoSecrets(result);
  });

  it('returns blockers when real read is blocked', async () => {
    const service = new FirstRealOrderRealReadFlowService(
      {
        readOnePreview: jest.fn().mockRejectedValue(new FirstRealOrderPrepReadBlockedError()),
      } as never,
      {} as never,
      {} as never,
      safety(),
    );

    const result = await service.readAndAnalyze(accountId, {
      magazordOrderId: 'MAGAZORD_ORDER_ID_PILOTO',
    });
    expect(JSON.stringify(result)).toContain('MAGAZORD_READ_BLOCKED');
    expectNoSecrets(result);
  });

  it('delegates read and analysis when read is allowed with fake client', async () => {
    const mappingValidation = {
      validateMappings: jest
        .fn()
        .mockResolvedValue({ allMapped: true, mappedSkus: ['SKU_PILOTO'] }),
    };
    const service = new FirstRealOrderRealReadFlowService(
      {
        readOnePreview: jest.fn().mockResolvedValue({
          preview: rawOrder(),
        }),
      } as never,
      {
        analyze: jest.fn().mockResolvedValue({
          detectedSkus: ['SKU_PILOTO'],
          missingMappings: [],
          readyForPrepare: true,
        }),
      } as never,
      mappingValidation as never,
      safety(),
    );

    const result = await service.readAndAnalyze(accountId, {
      magazordOrderId: 'MAGAZORD_ORDER_ID_PILOTO',
    });
    expect(mappingValidation.validateMappings).toHaveBeenCalled();
    expect(JSON.stringify(result)).toContain('"readyForWizardSession":true');
    expectNoSecrets(result);
  });

  it('read-and-analyze detects real Magazord v2 pedidoItem SKUs', async () => {
    const prepSafety = new FirstRealOrderPrepSafetyService(
      config({
        firstRealOrderPrepAllowedMagazordOrderIds: ['0012605146661'],
        firstRealOrderPrepAllowedSkus: ['57078117-25-MARI'],
      }) as never,
    );
    const skuAnalysis = new FirstRealOrderSkuAnalysisService(
      config({
        firstRealOrderPrepAllowedMagazordOrderIds: ['0012605146661'],
        firstRealOrderPrepAllowedSkus: ['57078117-25-MARI'],
      }) as never,
      db({
        products: [{ id: 'p1', sku: '57078117-25-MARI' }],
        variations: [],
      }) as never,
      new FirstRealOrderMappingGuideService(prepSafety),
      prepSafety,
    );
    const service = new FirstRealOrderRealReadFlowService(
      {
        readOnePreview: jest.fn().mockResolvedValue({
          preview: prepSafety.sanitizeOrderPreview(realMagazordV2Order()),
        }),
      } as never,
      skuAnalysis,
      new FirstRealOrderMappingValidationService(
        db({
          products: [{ id: 'p1', sku: '57078117-25-MARI' }],
          variations: [],
        }) as never,
        safety({
          firstRealOrderPrepAllowedMagazordOrderIds: ['0012605146661'],
          firstRealOrderPrepAllowedSkus: ['57078117-25-MARI'],
        }),
      ),
      safety({
        firstRealOrderPrepAllowedMagazordOrderIds: ['0012605146661'],
        firstRealOrderPrepAllowedSkus: ['57078117-25-MARI'],
      }),
    );

    const result = await service.readAndAnalyze(accountId, {
      magazordOrderId: '0012605146661',
    });

    expect(JSON.stringify(result)).toContain('"itemCount":1');
    expect(JSON.stringify(result)).toContain('57078117-25-MARI');
    expect(JSON.stringify(result)).not.toContain('NO_SKUS_DETECTED');
    expect(JSON.stringify(result)).toContain('"writesPerformed":false');
    expectNoSecrets(result);
  });

  it('generates mapping preview commands with placeholders only', () => {
    const service = new FirstRealOrderSkuResolutionFlowService(
      {
        buildMappingCommands: jest
          .fn()
          .mockReturnValue([{ sku: 'SKU_PILOTO', command: 'placeholder' }]),
      } as never,
      safety(),
    );

    const result = service.createRequiredMappingPreview(accountId, {
      magazordOrderId: 'MAGAZORD_ORDER_ID_PILOTO',
      detectedSkus: ['SKU_PILOTO'],
    });
    expect(JSON.stringify(result)).toContain('automaticMappingCreated":false');
    expect(JSON.stringify(result)).toContain('SKU_PILOTO');
    expectNoSecrets(result);
  });

  it('validates mappings and detects missing SKUs', async () => {
    const service = new FirstRealOrderMappingValidationService(
      db({
        products: [{ id: 'p1', sku: 'SKU_PILOTO', blingProductId: 'B1', magazordProductId: 'M1' }],
        variations: [],
      }) as never,
      safety(),
    );

    const result = await service.validateMappings(accountId, {
      magazordOrderId: 'MAGAZORD_ORDER_ID_PILOTO',
      skus: ['SKU_PILOTO', 'SKU_PILOTO_2'],
    });
    expect(JSON.stringify(result)).toContain('SKU_MAPPING_MISSING:SKU_PILOTO_2');
    expectNoSecrets(result);
  });

  it('creates session only when mappings are ready', async () => {
    const dryRunPrep = { createWizardSession: jest.fn().mockResolvedValue({ sessionId }) };
    const service = new FirstRealOrderSessionFlowService(
      dryRunPrep as never,
      { validateMappings: jest.fn().mockResolvedValue({ allMapped: true }) } as never,
      { abort: jest.fn() } as never,
      safety(),
    );

    const result = await service.startSessionFromOrder(accountId, {
      magazordOrderId: 'MAGAZORD_ORDER_ID_PILOTO',
      allowedSkus: ['SKU_PILOTO'],
      notes: 'teste',
    });
    expect(dryRunPrep.createWizardSession).toHaveBeenCalled();
    expect(JSON.stringify(result)).toContain('"sessionCreated":true');
  });

  it('runs safe sequence and stops on first failure', async () => {
    const service = new FirstRealOrderDryRunFlowService(
      { getRawSession: jest.fn().mockResolvedValue(session()) } as never,
      {
        previewFromRealRead: jest.fn().mockResolvedValue({ ok: true }),
        prepareFromRealRead: jest.fn().mockRejectedValue(new Error('mapping missing')),
        createDryRunAndRun: jest.fn(),
      } as never,
      { getPreRealExecutionReport: jest.fn() } as never,
      safety(),
    );

    const result = await service.prepareAndDryRun(sessionId, {
      pilotRunName: 'Primeiro pedido real - dry run',
      force: false,
    });
    expect(JSON.stringify(result)).toContain('STOPPED_ON_FIRST_FAILURE');
    expect(JSON.stringify(result)).not.toContain('REAL_CONTROLLED');
    expectNoSecrets(result);
  });

  it('generates operation report stating no real execution happened', async () => {
    const service = new FirstRealOrderOperationReportService(
      { getRawSession: jest.fn().mockResolvedValue(session({ dryRunAt: new Date() })) } as never,
      { validateMappings: jest.fn().mockResolvedValue({ allMapped: true }) } as never,
      {
        getPreRealExecutionReport: jest.fn().mockResolvedValue({ noRealExecutionHappened: true }),
      } as never,
      safety(),
    );

    const result = await service.getOperationReport(sessionId);
    expect(JSON.stringify(result)).toContain('Nenhuma escrita real no Bling');
    expectNoSecrets(result);
  });
});

const accountId = '22222222-2222-4222-8222-222222222222';
const sessionId = '11111111-1111-4111-8111-111111111111';

function safety(overrides: Record<string, unknown> = {}) {
  return new FirstRealOrderOperationSafetyService(
    config(overrides) as never,
    new FirstRealOrderPrepSafetyService(config(overrides) as never),
  );
}

function config(overrides: Record<string, unknown> = {}) {
  return {
    firstRealOrderOperationEnabled: false,
    firstRealOrderOperationAdminEndpointsEnabled: true,
    firstRealOrderOperationRequirePrep: true,
    firstRealOrderOperationRequireReadPreview: true,
    firstRealOrderOperationRequireSkuAnalysis: true,
    firstRealOrderOperationRequireMappingReady: true,
    firstRealOrderOperationRequireDryRun: true,
    firstRealOrderOperationBlockBlingWrite: true,
    firstRealOrderOperationMaxOrders: 1,
    firstRealOrderOperationMaxItems: 20,
    firstRealOrderPrepEnabled: false,
    firstRealOrderPrepAllowMagazordRead: false,
    firstRealOrderPrepRequireAccountAllowlist: true,
    firstRealOrderPrepRequireOrderAllowlist: true,
    firstRealOrderPrepRequireSkuAllowlist: false,
    firstRealOrderPrepAllowedAccountSlugs: ['loja-real-oauth'],
    firstRealOrderPrepAllowedMagazordOrderIds: ['MAGAZORD_ORDER_ID_PILOTO'],
    firstRealOrderPrepAllowedSkus: ['SKU_PILOTO', 'SKU_PILOTO_2'],
    firstRealOrderPrepMaxOrders: 1,
    firstRealOrderPrepMaxItems: 20,
    firstRealOrderPrepBlockBlingWrite: true,
    realControlledEnabled: false,
    ...overrides,
  };
}

function db({ products, variations }: { products: unknown[]; variations: unknown[] }) {
  return {
    productMapping: { findMany: jest.fn().mockResolvedValue(products) },
    productVariationMapping: { findMany: jest.fn().mockResolvedValue(variations) },
  };
}

function rawOrder() {
  return {
    id: 'MAGAZORD_ORDER_ID_PILOTO',
    cliente: { nome: 'Cliente Teste', documento: '12345678901', email: 'cliente@example.com' },
    itens: [{ sku: 'SKU_PILOTO', quantidade: 1 }],
  };
}

function realMagazordV2Order() {
  return {
    data: {
      codigo: '0012605146661',
      arrayPedidoRastreio: [
        {
          pedidoItem: [
            {
              produtoDerivacaoCodigo: '57078117-25-MARI',
              pedidoInfo: {
                source: {
                  codigo: '57078117-25-MARI',
                },
              },
              codigoPai: 'CA57078117-MARI',
              descricao: 'Produto teste',
              quantidade: 1,
              valorUnitario: 70,
              valorItem: 70,
              cpf: '12345678901',
              email: 'cliente@example.com',
              telefone: '11999999999',
            },
          ],
        },
      ],
    },
  };
}

function session(overrides: Record<string, unknown> = {}) {
  return {
    id: sessionId,
    accountId,
    accountSlug: 'loja-real-oauth',
    magazordOrderId: 'MAGAZORD_ORDER_ID_PILOTO',
    allowedSkus: ['SKU_PILOTO'],
    detectedSkus: ['SKU_PILOTO'],
    status: 'DRY_RUN_PASSED',
    pilotRunId: 'pilot-1',
    lastPreviewAt: new Date(),
    preparedAt: new Date(),
    dryRunAt: null,
    promotedAt: null,
    realExecutedAt: null,
    ...overrides,
  };
}

function expectNoSecrets(value: unknown): void {
  const serialized = JSON.stringify(value);
  expect(serialized).not.toContain('access_token');
  expect(serialized).not.toContain('refresh_token');
  expect(serialized).not.toContain('client_secret');
  expect(serialized).not.toContain('Authorization');
  expect(serialized).not.toContain('Bearer');
  expect(serialized).not.toContain('x-admin-api-key');
  expect(serialized).not.toContain('ADMIN_AUTH_API_KEY_HASH');
  expect(serialized).not.toContain('ENCRYPTION_KEY');
  expect(serialized).not.toContain('magazordApiToken');
  expect(serialized).not.toContain('magazordApiSecret');
  expect(serialized).not.toContain('12345678901');
  expect(serialized).not.toContain('cliente@example.com');
}
