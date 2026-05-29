import { AppConfigService } from '../../src/config/app-config.service';
import { IntegrationAccountService } from '../../src/domain/accounts/integration-account.service';
import { MagazordHomologationService } from '../../src/integrations/magazord/homologation/magazord-homologation.service';
import {
  MagazordRealWriteConfirmationSchema,
  MagazordHomologationDryRunSchema,
  MagazordRealWriteConfirmation,
} from '../../src/integrations/magazord/homologation/magazord-homologation.schemas';
import { REAL_MAGAZORD_WRITE_CONFIRMATION_PHRASE } from '../../src/integrations/magazord/homologation/magazord-homologation.types';
import { MagazordRealSyncGuardService } from '../../src/integrations/magazord/homologation/magazord-real-sync-guard.service';

describe('Magazord controlled homologation', () => {
  it('blocks real sync by default and reports clear guard blockers', async () => {
    const guard = new MagazordRealSyncGuardService(
      config({ realSyncEnabled: false }) as unknown as AppConfigService,
      accounts() as unknown as IntegrationAccountService,
    );

    await expect(
      guard.assertRealSyncAllowed('account-1', 'SKU-001', confirmation('SKU-001')),
    ).rejects.toThrow('Real Magazord sync is disabled');

    const status = await guard.getGuardStatus('account-1', 'SKU-001');
    expect(status.blocked).toBe(true);
    expect(status.blockers).toContain('REAL_SYNC_DISABLED');
    expect(status.blockers).toContain('CONFIRMATION_REQUIRED');
    expectNoSecrets(status);
  });

  it('enforces SKU, account and confirmation allowlists', async () => {
    const guard = new MagazordRealSyncGuardService(
      config({
        realSyncEnabled: true,
        allowedSkus: ['SKU-001'],
        allowedAccountSlugs: ['store-one'],
      }) as unknown as AppConfigService,
      accounts() as unknown as IntegrationAccountService,
    );

    await expect(
      guard.assertRealSyncAllowed('account-1', 'SKU-002', confirmation('SKU-002')),
    ).rejects.toThrow('SKU is not allowlisted');
    await expect(
      guard.assertRealSyncAllowed('account-1', 'SKU-001', {
        ...confirmation('SKU-001'),
        confirmationPhrase: 'WRONG',
      }),
    ).rejects.toThrow('Explicit confirmation is required');
    await expect(
      guard.assertRealSyncAllowed('account-1', 'SKU-001', confirmation('SKU-001')),
    ).resolves.toBeUndefined();
  });

  it('validates homologation schemas and rejects sensitive payloads', () => {
    expect(MagazordRealWriteConfirmationSchema.parse(confirmation('SKU-001'))).toMatchObject({
      sku: 'SKU-001',
      force: false,
    });
    expect(() => MagazordRealWriteConfirmationSchema.parse({ sku: 'SKU-001' })).toThrow();
    expect(() =>
      MagazordRealWriteConfirmationSchema.parse({
        ...confirmation('SKU-001'),
        authorization: 'Bearer secret',
      }),
    ).toThrow();
    expect(MagazordHomologationDryRunSchema.parse({})).toMatchObject({
      includeImages: true,
      includePrice: true,
      includeStock: true,
      includeVariations: true,
    });
  });

  it('dry-run-full aggregates readiness without calling real sync', async () => {
    const service = homologationService();
    const result = await service.dryRunFullCatalogPayload('account-1', 'SKU-001', {
      includeImages: true,
      includePrice: true,
      includeStock: true,
      includeVariations: true,
    });

    expect(JSON.stringify(result)).toContain('"writesPerformed":false');
    expect(mocks.simpleSync.syncSimpleProduct).not.toHaveBeenCalled();
    expectNoSecrets(result);
  });

  it('real sync wrapper calls guard before domain sync', async () => {
    const service = homologationService();
    await service.runRealSimpleProductSync('account-1', 'SKU-001', confirmation('SKU-001'));

    expect(mocks.guard.assertRealSyncAllowed.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.simpleSync.syncSimpleProduct.mock.invocationCallOrder[0],
    );
    expect(mocks.simpleSync.syncSimpleProduct).toHaveBeenCalledWith('account-1', 'SKU-001', {
      force: false,
    });
    expect(mocks.syncLogs.logSuccess).toHaveBeenCalled();
  });

  it('report includes readiness, histories, attempts and no secrets', async () => {
    const service = homologationService();
    const report = await service.generateHomologationReport('account-1', 'SKU-001');

    expect(report).toMatchObject({
      accountId: 'account-1',
      sku: 'SKU-001',
      nextRecommendedAction: expect.any(String),
    });
    expect(report.lastPriceHistory).toMatchObject({ sku: 'SKU-001' });
    expectNoSecrets(report);
  });
});

const mocks = {
  guard: {
    getGuardStatus: jest.fn(),
    assertRealSyncAllowed: jest.fn(),
  },
  simpleSync: {
    dryRunSyncSimpleProduct: jest.fn(),
    syncSimpleProduct: jest.fn(),
  },
  priceSync: {
    dryRunSyncProductPrice: jest.fn(),
    syncProductPrice: jest.fn(),
  },
  stockSync: {
    dryRunSyncProductStock: jest.fn(),
    syncProductStock: jest.fn(),
  },
  imageSync: {
    dryRunSyncImages: jest.fn(),
    syncImages: jest.fn(),
  },
  variationSync: {
    dryRunSyncVariations: jest.fn(),
    syncVariations: jest.fn(),
  },
  syncLogs: {
    logSuccess: jest.fn(),
  },
};

function homologationService(): MagazordHomologationService {
  jest.clearAllMocks();
  mocks.guard.getGuardStatus.mockResolvedValue({
    realSyncEnabled: false,
    homologationMode: true,
    reportsEnabled: true,
    requiresConfirmation: true,
    allowedSkus: [],
    allowedAccountSlugs: [],
    skuAllowed: false,
    accountAllowed: false,
    blocked: true,
    blockers: ['REAL_SYNC_DISABLED', 'CONFIRMATION_REQUIRED'],
    warnings: [],
  });
  mocks.simpleSync.dryRunSyncSimpleProduct.mockResolvedValue({ action: 'DRY_RUN', ready: true });
  mocks.simpleSync.syncSimpleProduct.mockResolvedValue({ action: 'UPDATED', ready: true });
  mocks.priceSync.dryRunSyncProductPrice.mockResolvedValue({ action: 'DRY_RUN', ready: true });
  mocks.priceSync.syncProductPrice.mockResolvedValue({ action: 'UPDATED', ready: true });
  mocks.stockSync.dryRunSyncProductStock.mockResolvedValue({ action: 'DRY_RUN', ready: true });
  mocks.stockSync.syncProductStock.mockResolvedValue({ action: 'UPDATED', ready: true });
  mocks.imageSync.dryRunSyncImages.mockResolvedValue([{ action: 'DRY_RUN', ready: true }]);
  mocks.imageSync.syncImages.mockResolvedValue([{ action: 'UPDATED', ready: true }]);
  mocks.variationSync.dryRunSyncVariations.mockResolvedValue([{ action: 'DRY_RUN', ready: true }]);
  mocks.variationSync.syncVariations.mockResolvedValue([{ action: 'UPDATED', ready: true }]);
  mocks.syncLogs.logSuccess.mockResolvedValue({ id: 'sync-log-1' });

  return new MagazordHomologationService(
    config({}) as unknown as AppConfigService,
    {
      getAccountById: jest.fn().mockResolvedValue(account()),
      validateAccountReadiness: jest
        .fn()
        .mockResolvedValue({ readyForMagazordApi: true, warnings: [] }),
    } as never,
    {
      getAuthStatus: jest.fn().mockResolvedValue({ ready: true }),
      testConnection: jest.fn(),
    } as never,
    mocks.guard as never,
    { findBySku: jest.fn().mockResolvedValue({ id: 'product-map-1', sku: 'SKU-001' }) } as never,
    { findByProductMapping: jest.fn().mockResolvedValue([{ id: 'image-map-1' }]) } as never,
    { listByProductMapping: jest.fn().mockResolvedValue([{ variationSku: 'SKU-001-A' }]) } as never,
    { getProductReadiness: jest.fn().mockResolvedValue({ ready: true }) } as never,
    {
      getImageReadiness: jest.fn().mockResolvedValue({ readyForMagazordImageSync: true }),
    } as never,
    {
      getProductPriceReadiness: jest.fn().mockResolvedValue({ readyForMagazordPriceSync: true }),
    } as never,
    {
      getProductStockReadiness: jest.fn().mockResolvedValue({ readyForMagazordStockSync: true }),
    } as never,
    {
      getVariationReadiness: jest.fn().mockResolvedValue({ readyForMagazordVariationSync: true }),
    } as never,
    mocks.simpleSync as never,
    mocks.imageSync as never,
    mocks.priceSync as never,
    mocks.stockSync as never,
    mocks.variationSync as never,
    { findLatest: jest.fn().mockResolvedValue({ sku: 'SKU-001', newPrice: 99.9 }) } as never,
    { findLatest: jest.fn().mockResolvedValue({ sku: 'SKU-001', newStock: 25 }) } as never,
    { findByEntity: jest.fn().mockResolvedValue([{ id: 'job-attempt-1' }]) } as never,
    mocks.syncLogs as never,
    { syncLog: { findFirst: jest.fn().mockResolvedValue({ id: 'sync-log-1' }) } } as never,
  );
}

function accounts() {
  return {
    getAccountById: jest.fn().mockResolvedValue(account()),
    validateAccountReadiness: jest.fn().mockResolvedValue({
      readyForMagazordApi: true,
      warnings: [],
    }),
  };
}

function account() {
  return {
    id: 'account-1',
    slug: 'store-one',
    active: true,
  };
}

function config(overrides: {
  realSyncEnabled?: boolean;
  allowedSkus?: string[];
  allowedAccountSlugs?: string[];
}) {
  return {
    magazordRealSyncEnabled: overrides.realSyncEnabled ?? false,
    magazordRealSyncRequireConfirmation: true,
    magazordRealSyncAllowedSkus: overrides.allowedSkus ?? [],
    magazordRealSyncAllowedAccountSlugs: overrides.allowedAccountSlugs ?? [],
    magazordHomologationMode: true,
    magazordHomologationReportsEnabled: true,
    magazordRealSyncMaxImagesPerRun: 5,
    magazordProductsPath: '/produtos',
    magazordProductVariationsPath: '/produtos/{productId}/variacoes',
    magazordProductImagesPath: '/produtos/{productId}/imagens',
    magazordProductPricePath: '/produtos/{productId}/preco',
    magazordProductStockPath: '/produtos/{productId}/estoque',
  };
}

function confirmation(sku: string): MagazordRealWriteConfirmation {
  return {
    confirmRealMagazordWrite: true,
    confirmationPhrase: REAL_MAGAZORD_WRITE_CONFIRMATION_PHRASE,
    sku,
    force: false,
  };
}

function expectNoSecrets(value: unknown): void {
  const serialized = JSON.stringify(value);
  expect(serialized).not.toContain('Authorization');
  expect(serialized).not.toContain('Bearer');
  expect(serialized).not.toContain('access_token');
  expect(serialized).not.toContain('refresh_token');
  expect(serialized).not.toContain('magazordApiToken');
}
