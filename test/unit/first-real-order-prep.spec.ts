import { FirstRealOrderPrepReadBlockedError } from '../../src/first-real-order-prep/first-real-order-prep.errors';
import { FirstRealOrderDryRunPrepService } from '../../src/first-real-order-prep/services/first-real-order-dry-run-prep.service';
import { FirstRealOrderEnvGuideService } from '../../src/first-real-order-prep/services/first-real-order-env-guide.service';
import { FirstRealOrderMagazordReadService } from '../../src/first-real-order-prep/services/first-real-order-magazord-read.service';
import { FirstRealOrderMappingGuideService } from '../../src/first-real-order-prep/services/first-real-order-mapping-guide.service';
import { FirstRealOrderPrepReportService } from '../../src/first-real-order-prep/services/first-real-order-prep-report.service';
import { FirstRealOrderPrepSafetyService } from '../../src/first-real-order-prep/services/first-real-order-prep-safety.service';
import { FirstRealOrderPrepStatusService } from '../../src/first-real-order-prep/services/first-real-order-prep-status.service';
import { FirstRealOrderSkuAnalysisService } from '../../src/first-real-order-prep/services/first-real-order-sku-analysis.service';

describe('First real order prep', () => {
  it('status is blocked by default and never exposes secrets', async () => {
    const safety = new FirstRealOrderPrepSafetyService(config() as never);
    const service = new FirstRealOrderPrepStatusService(
      config() as never,
      { integrationAccount: { findFirst: jest.fn().mockResolvedValue(null) } } as never,
      safety,
    );
    const result = await service.getStatus();
    const serialized = JSON.stringify(result);
    expect(serialized).toContain('FIRST_REAL_ORDER_PREP_DISABLED');
    expect(serialized).toContain('"blockBlingWrite":true');
    expectNoSecrets(result);
  });

  it('env guide returns placeholders and keeps Bling writes off', async () => {
    const service = new FirstRealOrderEnvGuideService(
      {
        integrationAccount: {
          findUnique: jest
            .fn()
            .mockResolvedValue({ id: 'account-1', slug: 'loja-real-oauth', active: true }),
        },
      } as never,
      new FirstRealOrderPrepSafetyService(config() as never),
    );
    const result = await service.getEnvGuide('account-1');
    const serialized = JSON.stringify(result);
    expect(serialized).toContain('FIRST_REAL_ORDER_PREP_ALLOW_MAGAZORD_READ=true');
    expect(serialized).toContain('BLING_REAL_SYNC_ENABLED=false');
    expect(serialized).toContain('MAGAZORD_ORDER_ID_PILOTO');
    expectNoSecrets(result);
  });

  it('read-one-preview blocks real Magazord read by default', async () => {
    const service = new FirstRealOrderMagazordReadService(
      config() as never,
      dbWithAccount() as never,
      { getOrderById: jest.fn() } as never,
      new FirstRealOrderPrepSafetyService(config() as never),
    );
    await expect(
      service.readOnePreview('account-1', { magazordOrderId: 'MAGAZORD_ORDER_ID_PILOTO' }),
    ).rejects.toBeInstanceOf(FirstRealOrderPrepReadBlockedError);
  });

  it('read-one-preview reads only one fake order when enabled and sanitizes PII', async () => {
    const ordersClient = { getOrderById: jest.fn().mockResolvedValue(rawOrder()) };
    const service = new FirstRealOrderMagazordReadService(
      config({ firstRealOrderPrepAllowMagazordRead: true }) as never,
      dbWithAccount() as never,
      ordersClient as never,
      new FirstRealOrderPrepSafetyService(
        config({ firstRealOrderPrepAllowMagazordRead: true }) as never,
      ),
    );
    const result = await service.readOnePreview('account-1', {
      magazordOrderId: 'MAGAZORD_ORDER_ID_PILOTO',
    });
    expect(ordersClient.getOrderById).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(result)).toContain('SKU_PILOTO');
    expectNoSecrets(result);
  });

  it('analyze-skus detects mappings and missing mappings', async () => {
    const safety = new FirstRealOrderPrepSafetyService(config() as never);
    const service = new FirstRealOrderSkuAnalysisService(
      config() as never,
      {
        productMapping: {
          findMany: jest.fn().mockResolvedValue([{ id: 'pm-1', sku: 'SKU_PILOTO' }]),
        },
        productVariationMapping: { findMany: jest.fn().mockResolvedValue([]) },
      } as never,
      new FirstRealOrderMappingGuideService(safety),
      safety,
    );
    const result = await service.analyze('account-1', {
      magazordOrderId: 'MAGAZORD_ORDER_ID_PILOTO',
      orderPreview: { itens: [{ sku: 'SKU_PILOTO' }, { sku: 'SKU_PILOTO_2' }] },
    });
    expect(JSON.stringify(result)).toContain('SKU_MAPPING_MISSING:SKU_PILOTO_2');
    expect(JSON.stringify(result)).toContain('MAGAZORD_PRODUCT_ID');
    expectNoSecrets(result);
  });

  it('detects SKUs from real Magazord v2 order tracking items', async () => {
    const safety = new FirstRealOrderPrepSafetyService(config() as never);
    const service = new FirstRealOrderSkuAnalysisService(
      config({ firstRealOrderPrepAllowedSkus: ['57078117-25-MARI'] }) as never,
      {
        productMapping: {
          findMany: jest.fn().mockResolvedValue([{ id: 'pm-1', sku: '57078117-25-MARI' }]),
        },
        productVariationMapping: { findMany: jest.fn().mockResolvedValue([]) },
      } as never,
      new FirstRealOrderMappingGuideService(safety),
      safety,
    );

    const result = await service.analyze('account-1', {
      magazordOrderId: '0012605146661',
      orderPreview: realMagazordV2Order(),
    });

    expect(result.detectedSkus).toEqual(['57078117-25-MARI']);
    expect(result.warnings).not.toContain('NO_SKUS_DETECTED');
    expect(result.readyForPrepare).toBe(true);
    expect(safety.getItemCount(realMagazordV2Order())).toBe(1);
    expectNoSecrets(result);
  });

  it('create wizard session delegates without external calls', async () => {
    const sessions = {
      createSession: jest.fn().mockResolvedValue({ id: 'session-1', session: { id: 'session-1' } }),
    };
    const service = new FirstRealOrderDryRunPrepService(
      sessions as never,
      {} as never,
      {} as never,
      new FirstRealOrderPrepSafetyService(config() as never),
    );
    const result = await service.createWizardSession('account-1', {
      magazordOrderId: 'MAGAZORD_ORDER_ID_PILOTO',
      allowedSkus: ['SKU_PILOTO'],
      notes: 'Preparacao',
    });
    expect(sessions.createSession).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(result)).toContain('session-1');
  });

  it('create-dry-run-and-run creates PilotRun when missing and does not call real Bling', async () => {
    const sessions = {
      getRawSession: jest
        .fn()
        .mockResolvedValueOnce({ ...session(), pilotRunId: null })
        .mockResolvedValueOnce({ ...session(), pilotRunId: 'pilot-1' }),
    };
    const dryRunFlow = {
      createDryRunPilot: jest.fn().mockResolvedValue({ pilotRunId: 'pilot-1' }),
      runDryRun: jest.fn().mockResolvedValue({ mode: 'DRY_RUN_ONLY' }),
    };
    const service = new FirstRealOrderDryRunPrepService(
      sessions as never,
      dryRunFlow as never,
      {} as never,
      new FirstRealOrderPrepSafetyService(config() as never),
    );
    const result = await service.createDryRunAndRun('session-1', {
      pilotRunName: 'Primeiro pedido real - dry run',
      force: false,
    });
    expect(dryRunFlow.createDryRunPilot).toHaveBeenCalledTimes(1);
    expect(dryRunFlow.runDryRun).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(result)).toContain('"realBlingWritePerformed":false');
  });

  it('pre-real report states no real execution happened', async () => {
    const service = new FirstRealOrderPrepReportService(
      { getRawSession: jest.fn().mockResolvedValue(session()) } as never,
      { getChecklist: jest.fn().mockResolvedValue({ checks: [] }) } as never,
      { readyForReal: jest.fn().mockResolvedValue({ readyForReal: false }) } as never,
      new FirstRealOrderPrepSafetyService(config() as never),
    );
    const result = await service.getPreRealExecutionReport('session-1');
    expect(JSON.stringify(result)).toContain('NO_REAL_EXECUTION_HAPPENED');
    expect(JSON.stringify(result)).toContain('BLING_REAL_SYNC_ENABLED=true');
    expectNoSecrets(result);
  });
});

function dbWithAccount() {
  return {
    integrationAccount: {
      findUnique: jest
        .fn()
        .mockResolvedValue({ id: 'account-1', slug: 'loja-real-oauth', active: true }),
    },
  };
}

function rawOrder() {
  return {
    id: 'MAGAZORD_ORDER_ID_PILOTO',
    cliente: {
      nome: 'Cliente Teste',
      documento: '12345678901',
      email: 'cliente@example.com',
      telefone: '11999999999',
    },
    itens: [{ sku: 'SKU_PILOTO', quantidade: 1, valorUnitario: 99.9 }],
    valorTotal: 99.9,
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
              linkAvaliacao: 'https://example.invalid/avaliacao?token=secret',
            },
          ],
        },
      ],
    },
  };
}

function session() {
  return {
    id: 'session-1',
    accountId: 'account-1',
    accountSlug: 'loja-real-oauth',
    magazordOrderId: 'MAGAZORD_ORDER_ID_PILOTO',
    pilotRunId: 'pilot-1',
    status: 'DRY_RUN_PASSED',
    allowedSkus: ['SKU_PILOTO'],
    lastPreviewAt: new Date(),
    preparedAt: new Date(),
    dryRunAt: new Date(),
  };
}

function config(overrides: Record<string, unknown> = {}) {
  return {
    firstRealOrderPrepEnabled: false,
    firstRealOrderPrepAdminEndpointsEnabled: true,
    firstRealOrderPrepAllowMagazordRead: false,
    firstRealOrderPrepRequireAccountAllowlist: true,
    firstRealOrderPrepRequireOrderAllowlist: true,
    firstRealOrderPrepRequireSkuAllowlist: true,
    firstRealOrderPrepAllowedAccountSlugs: ['loja-real-oauth'],
    firstRealOrderPrepAllowedMagazordOrderIds: ['MAGAZORD_ORDER_ID_PILOTO'],
    firstRealOrderPrepAllowedSkus: ['SKU_PILOTO'],
    firstRealOrderPrepMaxOrders: 1,
    firstRealOrderPrepMaxItems: 20,
    firstRealOrderPrepBlockBlingWrite: true,
    firstRealOrderPrepRequireBackup: true,
    firstRealOrderPrepRequireBlingOAuth: true,
    firstRealOrderPrepRequireMagazordConnection: true,
    firstRealOrderPrepRequireSkuMapping: true,
    realControlledEnabled: false,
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
  expect(serialized).not.toContain('11999999999');
}
