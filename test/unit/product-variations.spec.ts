import { ProductType, SyncStatus } from '@prisma/client';
import {
  buildVariationOptionSummary,
  normalizeVariationAttributes,
  normalizeVariationSku,
} from '../../src/domain/products/product-variation-normalization';
import { ProductVariationPreparationService } from '../../src/domain/products/product-variation-preparation.service';
import { ProductVariationSyncService } from '../../src/domain/products/product-variation-sync.service';
import { ProductVariationParentNotSyncedError } from '../../src/domain/products/product-variation.errors';
import { BlingVariationToCanonicalMapper } from '../../src/mappers/bling/bling-variation-to-canonical.mapper';
import { CanonicalVariationToMagazordVariationMapper } from '../../src/mappers/magazord/canonical-variation-to-magazord-variation.mapper';

const parentRaw = {
  id: 'bling-prod-parent-1',
  codigo: 'SKU-PAI',
  nome: 'Camiseta Teste',
  preco: 99.9,
  variacoes: [
    {
      id: 'var-1',
      codigo: 'SKU-PAI-AZUL-M',
      nome: 'Camiseta Azul M',
      atributos: { Cor: 'Azul', Tamanho: 'M' },
      preco: 99.9,
    },
  ],
};

describe('product variations', () => {
  it('normalizes variation SKU and attributes with stable summary', () => {
    expect(normalizeVariationSku('  SKU-1\u200B ')).toBe('SKU-1');
    expect(() => normalizeVariationSku('   ')).toThrow();
    const attributes = normalizeVariationAttributes({ Tamanho: 'M', Cor: 'Azul' });
    expect(attributes.map((attribute) => attribute.normalizedName)).toEqual(['tamanho', 'cor']);
    expect(buildVariationOptionSummary(attributes)).toBe('Cor=Azul / Tamanho=M');
    expect(normalizeVariationAttributes([{ name: 'Voltagem', value: 110 }])[0]?.value).toBe('110');
  });

  it('maps Bling variations to canonical variation and validates SKU', () => {
    const mapper = new BlingVariationToCanonicalMapper();
    const [mapped] = mapper.extractVariationsFromBlingProduct(
      'account-1',
      canonicalParent(),
      parentRaw,
    );
    expect(mapped?.variation).toMatchObject({
      accountId: 'account-1',
      externalSource: 'BLING',
      parentSku: 'SKU-PAI',
      sku: 'SKU-PAI-AZUL-M',
      name: 'Camiseta Azul M',
      attributes: { Cor: 'Azul', Tamanho: 'M' },
    });
    expect(() =>
      mapper.mapVariation('account-1', canonicalParent(), {
        id: 'var-2',
        atributos: { Cor: 'Azul' },
      }),
    ).toThrow('Product variation SKU is required');
  });

  it('maps canonical variation to Magazord payload and requires parent product id', () => {
    const mapper = new CanonicalVariationToMagazordVariationMapper();
    const result = mapper.map(
      canonicalVariation(),
      parentMapping({ magazordProductId: 'mag-prod-1' }),
      variationMapping(),
      [
        { normalizedName: 'cor', magazordAttributeId: 'attr-cor', name: 'Cor' },
        { normalizedName: 'tamanho', magazordAttributeId: 'attr-tam', name: 'Tamanho' },
      ] as never,
      { allowMissingAttributes: true },
    );
    expect(result.payload).toMatchObject({
      parentProductId: 'mag-prod-1',
      codigo: 'SKU-PAI-AZUL-M',
      opcoes: [
        { id: 'attr-cor', nome: 'Cor', valor: 'Azul' },
        { id: 'attr-tam', nome: 'Tamanho', valor: 'M' },
      ],
    });
    const missing = mapper.map(
      canonicalVariation(),
      parentMapping({ magazordProductId: null }),
      variationMapping(),
      [],
      {},
    );
    expect(missing.missingRequirements).toContain('PARENT_MAGAZORD_PRODUCT_ID_MISSING');
  });

  it('prepares variation mappings idempotently and logs success', async () => {
    const service = new ProductVariationPreparationService(
      {
        findBySku: jest.fn().mockResolvedValue(parentMapping({ magazordProductId: null })),
      } as never,
      {
        upsertFromCanonicalVariation: jest.fn().mockResolvedValue(variationMapping()),
      } as never,
      {
        findByNormalizedName: jest.fn().mockResolvedValue({ magazordAttributeId: 'attr-1' }),
      } as never,
      { logSuccess: jest.fn().mockResolvedValue({}) } as never,
    );

    const result = await service.prepareVariationsFromBlingProduct(
      'account-1',
      'SKU-PAI',
      parentRaw,
    );
    expect(result).toMatchObject({ totalVariations: 1, prepared: 1 });
    expect(result.variations[0]?.variationSku).toBe('SKU-PAI-AZUL-M');
  });

  it('dry-runs and syncs a variation, then blocks when parent is not synced', async () => {
    const service = createVariationSyncService(parentMapping({ magazordProductId: 'mag-prod-1' }));
    const dryRun = await service.dryRunSyncVariation('account-1', 'SKU-PAI-AZUL-M');
    expect(dryRun).toMatchObject({ action: 'DRY_RUN', ready: true });
    const synced = await service.syncVariation('account-1', 'SKU-PAI-AZUL-M');
    expect(synced).toMatchObject({ action: 'CREATED', magazordVariationId: 'mag-var-1' });

    const blocked = createVariationSyncService(parentMapping({ magazordProductId: null }));
    await expect(blocked.syncVariation('account-1', 'SKU-PAI-AZUL-M')).rejects.toBeInstanceOf(
      ProductVariationParentNotSyncedError,
    );
  });
});

function createVariationSyncService(parent: ReturnType<typeof parentMapping>) {
  return new ProductVariationSyncService(
    { findBySku: jest.fn().mockResolvedValue(parent) } as never,
    {
      findByVariationSku: jest.fn().mockResolvedValue(variationMapping()),
      listByProductMapping: jest.fn().mockResolvedValue([variationMapping()]),
      markSkipped: jest.fn().mockResolvedValue({}),
      markSyncedWithMagazordResult: jest.fn().mockResolvedValue({}),
    } as never,
    {
      findByNormalizedName: jest
        .fn()
        .mockResolvedValue({ normalizedName: 'cor', magazordAttributeId: 'attr-1', name: 'Cor' }),
    } as never,
    {
      upsertVariation: jest.fn().mockResolvedValue({
        action: 'CREATED',
        magazordVariationId: 'mag-var-1',
        response: { id: 'mag-var-1', rawPayload: { id: 'mag-var-1' } },
      }),
    } as never,
    {
      buildKey: jest.fn().mockReturnValue('key'),
      acquireLock: jest.fn().mockResolvedValue({}),
      markCompleted: jest.fn().mockResolvedValue({}),
      markFailed: jest.fn().mockResolvedValue({}),
    } as never,
    {
      logSuccess: jest.fn().mockResolvedValue({}),
      logError: jest.fn().mockResolvedValue({}),
    } as never,
  );
}

function canonicalParent() {
  return {
    accountId: 'account-1',
    externalSource: 'BLING' as const,
    externalId: 'bling-prod-parent-1',
    sku: 'SKU-PAI',
    name: 'Camiseta Teste',
    type: ProductType.SIMPLE,
    active: true,
    price: 99.9,
    images: [],
    variations: [],
    rawPayload: parentRaw,
  };
}

function canonicalVariation() {
  return {
    accountId: 'account-1',
    externalSource: 'BLING' as const,
    externalId: 'var-1',
    parentExternalId: 'bling-prod-parent-1',
    parentSku: 'SKU-PAI',
    sku: 'SKU-PAI-AZUL-M',
    name: 'Camiseta Azul M',
    attributes: { Cor: 'Azul', Tamanho: 'M' },
    price: 99.9,
    active: true,
    rawPayload: parentRaw.variacoes[0],
  };
}

function parentMapping(input: { magazordProductId: string | null }) {
  return {
    id: 'product-map-1',
    accountId: 'account-1',
    sku: 'SKU-PAI',
    blingProductId: 'bling-prod-parent-1',
    magazordProductId: input.magazordProductId,
    productType: ProductType.SIMPLE,
    syncStatus: SyncStatus.SYNCED,
    sourceHash: 'source',
    targetHash: 'target',
    rawBlingPayload: parentRaw,
    rawMagazordPayload: null,
    lastSyncedAt: null,
    lastError: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

function variationMapping() {
  return {
    id: 'variation-map-1',
    accountId: 'account-1',
    productMappingId: 'product-map-1',
    parentSku: 'SKU-PAI',
    variationSku: 'SKU-PAI-AZUL-M',
    blingVariationId: 'var-1',
    magazordVariationId: null,
    attributes: { Cor: 'Azul', Tamanho: 'M' },
    syncStatus: SyncStatus.PENDING,
    sourceHash: 'source',
    targetHash: null,
    rawBlingPayload: parentRaw.variacoes[0],
    rawMagazordPayload: null,
    lastSyncedAt: null,
    lastError: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}
