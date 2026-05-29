import {
  CanonicalProduct,
  CanonicalProductImage,
  CanonicalProductVariation,
} from '../../domain/products/canonical-product.schema';
import {
  inferImageFileExtension,
  inferImageMimeType,
  normalizeImageAltText,
  normalizeIsPrimary,
  normalizeImagePosition,
  normalizeImageUrl,
} from '../../domain/products/product-image-normalization';
import {
  ProductImageDataValidationError,
  ProductImageInvalidUrlError,
  ProductImageUrlMissingError,
} from '../../domain/products/product-image.errors';
import {
  BlingProductImageRawSchema,
  extractRawImages,
} from '../../integrations/bling/products/bling-images.schemas';

export interface CanonicalImageMappingResult {
  image: CanonicalProductImage;
  warnings: string[];
}

interface ImageContext {
  parentExternalId?: string;
  parentSku: string;
  variationExternalId?: string;
  variationSku?: string;
}

export class BlingImageToCanonicalMapper {
  extractImagesFromBlingProduct(
    accountId: string,
    parentCanonicalProduct: CanonicalProduct,
    rawBlingProduct: unknown,
  ): CanonicalImageMappingResult[] {
    const mapped = extractRawImages(rawBlingProduct).map((rawImage, index) =>
      this.mapImage(
        accountId,
        {
          parentExternalId: parentCanonicalProduct.externalId,
          parentSku: parentCanonicalProduct.sku,
        },
        rawImage,
        index,
      ),
    );
    return normalizeImageSet(mapped);
  }

  extractImagesFromBlingVariation(
    accountId: string,
    parentCanonicalProduct: CanonicalProduct,
    canonicalVariation: CanonicalProductVariation,
    rawVariation: unknown,
  ): CanonicalImageMappingResult[] {
    const mapped = extractRawImages(rawVariation).map((rawImage, index) =>
      this.mapImage(
        accountId,
        {
          parentExternalId: parentCanonicalProduct.externalId,
          parentSku: parentCanonicalProduct.sku,
          variationExternalId: canonicalVariation.externalId,
          variationSku: canonicalVariation.sku,
        },
        rawImage,
        index,
      ),
    );
    return normalizeImageSet(mapped);
  }

  mapImage(
    accountId: string,
    context: ImageContext,
    rawImage: unknown,
    index: number,
  ): CanonicalImageMappingResult {
    const raw =
      typeof rawImage === 'string' ? { url: rawImage } : BlingProductImageRawSchema.parse(rawImage);
    const candidateUrl = extractUrl(raw);
    if (!candidateUrl) throw new ProductImageUrlMissingError();

    try {
      const normalizedUrl = normalizeImageUrl(candidateUrl);
      const position = normalizeImagePosition(raw.ordem ?? raw.position, index);
      const extension = inferImageFileExtension(normalizedUrl);
      const mimeType = inferImageMimeType(normalizedUrl);
      const warnings = extension ? [] : ['IMAGE_EXTENSION_UNKNOWN'];
      return {
        image: {
          accountId,
          externalSource: 'BLING',
          externalId: raw.id,
          parentProductExternalId: context.parentExternalId,
          parentSku: context.parentSku,
          variationExternalId: context.variationExternalId,
          variationSku: context.variationSku,
          url: normalizedUrl,
          normalizedUrl,
          position,
          isPrimary: normalizeIsPrimary(raw.principal, position),
          altText: normalizeImageAltText(raw.alt ?? raw.nome) ?? undefined,
          mimeType: mimeType ?? undefined,
          fileExtension: extension ?? undefined,
          width: parseOptionalInt(raw.largura),
          height: parseOptionalInt(raw.altura),
          sizeBytes: parseOptionalInt(raw.tamanho),
          rawPayload: raw,
        },
        warnings,
      };
    } catch (error) {
      if (
        error instanceof ProductImageUrlMissingError ||
        error instanceof ProductImageInvalidUrlError
      ) {
        throw error;
      }
      throw new ProductImageDataValidationError(
        error instanceof Error ? error.message : 'Invalid image payload',
      );
    }
  }
}

function normalizeImageSet(results: CanonicalImageMappingResult[]): CanonicalImageMappingResult[] {
  const seen = new Set<string>();
  const deduped: CanonicalImageMappingResult[] = [];
  for (const result of results) {
    if (seen.has(result.image.normalizedUrl)) continue;
    seen.add(result.image.normalizedUrl);
    deduped.push(result);
  }

  let primaryIndex = deduped.findIndex((result) => result.image.isPrimary);
  if (primaryIndex < 0 && deduped.length > 0) primaryIndex = 0;

  return deduped.map((result, index) => ({
    ...result,
    image: { ...result.image, isPrimary: index === primaryIndex },
    warnings: [
      ...result.warnings,
      ...(index === primaryIndex && result.image.isPrimary !== (index === primaryIndex)
        ? ['IMAGE_PRIMARY_NORMALIZED']
        : []),
    ],
  }));
}

function extractUrl(raw: Record<string, unknown>): string | undefined {
  for (const key of ['url', 'link', 'linkMiniatura', 'src', 'imagemURL']) {
    if (typeof raw[key] === 'string') return raw[key];
  }
  if (typeof raw.imagem === 'string') return raw.imagem;
  if (isRecord(raw.imagem)) return extractUrl(raw.imagem);
  return undefined;
}

function parseOptionalInt(value: unknown): number | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  const parsed = typeof value === 'string' ? Number.parseInt(value, 10) : Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
