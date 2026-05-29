import { ProductType, SyncStatus } from '@prisma/client';
import {
  inferImageFileExtension,
  inferImageMimeType,
  normalizeImageUrl,
  sanitizeImageUrlForLogs,
} from '../../src/domain/products/product-image-normalization';
import { ProductImagePreparationService } from '../../src/domain/products/product-image-preparation.service';
import { ProductImageParentNotSyncedError } from '../../src/domain/products/product-image.errors';
import { ProductImageSyncService } from '../../src/domain/products/product-image-sync.service';
import { BlingImageToCanonicalMapper } from '../../src/mappers/bling/bling-image-to-canonical.mapper';
import { CanonicalImageToMagazordImageMapper } from '../../src/mappers/magazord/canonical-image-to-magazord-image.mapper';

const parentRaw = {
  id: 'bling-prod-parent-1',
  codigo: 'SKU-PAI',
  nome: 'Camiseta Teste',
  preco: 99.9,
  imagens: [
    {
      id: 'img-1',
      url: 'https://cdn.example.com/produto-1.jpg?token=secret',
      principal: true,
      ordem: 0,
    },
    { id: 'img-2', url: 'https://cdn.example.com/produto-2.webp', ordem: 1 },
  ],
};

describe('product images', () => {
  it('normalizes and sanitizes image URLs', () => {
    expect(normalizeImageUrl(' https://cdn.example.com/a.jpg\u200B ')).toBe(
      'https://cdn.example.com/a.jpg',
    );
    expect(() => normalizeImageUrl('javascript:alert(1)')).toThrow();
    expect(() => normalizeImageUrl('https://user:pass@example.com/a.jpg')).toThrow();
    expect(inferImageFileExtension('https://cdn.example.com/a.webp?x=1')).toBe('webp');
    expect(inferImageMimeType('https://cdn.example.com/a.png')).toBe('image/png');
    expect(sanitizeImageUrlForLogs('https://cdn.example.com/a.jpg?token=secret&x=1')).toContain(
      'token=%5BREDACTED%5D',
    );
  });

  it('maps Bling images to canonical images and normalizes primary', () => {
    const mapper = new BlingImageToCanonicalMapper();
    const images = mapper.extractImagesFromBlingProduct('account-1', canonicalParent(), parentRaw);
    expect(images).toHaveLength(2);
    expect(images[0]?.image).toMatchObject({
      accountId: 'account-1',
      externalSource: 'BLING',
      externalId: 'img-1',
      parentSku: 'SKU-PAI',
      position: 0,
      isPrimary: true,
      fileExtension: 'jpg',
      mimeType: 'image/jpeg',
    });
    expect(images.filter((image) => image.image.isPrimary)).toHaveLength(1);
  });

  it('maps product image mapping to Magazord payload and requires parent product id', () => {
    const mapper = new CanonicalImageToMagazordImageMapper();
    const result = mapper.map(imageMapping(), parentMapping({ magazordProductId: 'mag-prod-1' }));
    expect(result.payload).toMatchObject({
      productId: 'mag-prod-1',
      url: 'https://cdn.example.com/produto-1.jpg?token=secret',
      position: 0,
      principal: true,
    });
    const missing = mapper.map(imageMapping(), parentMapping({ magazordProductId: null }));
    expect(missing.missingRequirements).toContain('PARENT_MAGAZORD_PRODUCT_ID_MISSING');
  });

  it('prepares image mappings idempotently and logs success', async () => {
    const service = new ProductImagePreparationService(
      {
        findBySku: jest.fn().mockResolvedValue(parentMapping({ magazordProductId: null })),
      } as never,
      { upsertFromCanonicalImage: jest.fn().mockResolvedValue(imageMapping()) } as never,
      { findByVariationSku: jest.fn() } as never,
      { logSuccess: jest.fn().mockResolvedValue({}) } as never,
    );

    const result = await service.prepareImagesFromBlingProduct('account-1', 'SKU-PAI', parentRaw);
    expect(result).toMatchObject({ totalImages: 2, prepared: 2 });
    expect(result.images[0]?.imageMappingId).toBe('image-map-1');
  });

  it('dry-runs and syncs an image, then blocks when parent is not synced', async () => {
    const service = createImageSyncService(parentMapping({ magazordProductId: 'mag-prod-1' }));
    const dryRun = await service.dryRunSyncImage('account-1', 'image-map-1');
    expect(dryRun).toMatchObject({ action: 'DRY_RUN', ready: true });
    const synced = await service.syncImage('account-1', 'image-map-1');
    expect(synced).toMatchObject({ action: 'CREATED', magazordImageId: 'mag-img-1' });

    const blocked = createImageSyncService(parentMapping({ magazordProductId: null }));
    await expect(blocked.syncImage('account-1', 'image-map-1')).rejects.toBeInstanceOf(
      ProductImageParentNotSyncedError,
    );
  });
});

function createImageSyncService(parent: ReturnType<typeof parentMapping>) {
  return new ProductImageSyncService(
    {
      findBySku: jest.fn().mockResolvedValue(parent),
      findById: jest.fn().mockResolvedValue(parent),
    } as never,
    {
      findById: jest.fn().mockResolvedValue(imageMapping()),
      findByProductMapping: jest.fn().mockResolvedValue([imageMapping()]),
      markSkipped: jest.fn().mockResolvedValue({}),
      markSyncedWithMagazordResult: jest.fn().mockResolvedValue({}),
    } as never,
    { findById: jest.fn().mockResolvedValue(null) } as never,
    {
      upsertImage: jest.fn().mockResolvedValue({
        action: 'CREATED',
        magazordImageId: 'mag-img-1',
        response: { id: 'mag-img-1', rawPayload: { id: 'mag-img-1' } },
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

function imageMapping() {
  return {
    id: 'image-map-1',
    accountId: 'account-1',
    productMappingId: 'product-map-1',
    variationMappingId: null,
    blingImageId: 'img-1',
    magazordImageId: null,
    sourceUrl: 'https://cdn.example.com/produto-1.jpg?token=secret',
    normalizedSourceUrl: 'https://cdn.example.com/produto-1.jpg?token=secret',
    sourceHash: 'source',
    targetHash: null,
    position: 0,
    isPrimary: true,
    altText: null,
    mimeType: 'image/jpeg',
    fileExtension: 'jpg',
    width: null,
    height: null,
    sizeBytes: null,
    syncStatus: SyncStatus.PENDING,
    rawBlingPayload: parentRaw.imagens[0],
    rawMagazordPayload: null,
    lastSyncedAt: null,
    lastError: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}
