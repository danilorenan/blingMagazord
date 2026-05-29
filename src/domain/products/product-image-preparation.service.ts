import { Injectable } from '@nestjs/common';
import { SyncLogService } from '../sync/sync-log.service';
import { BlingImageToCanonicalMapper } from '../../mappers/bling/bling-image-to-canonical.mapper';
import { BlingProductToCanonicalMapper } from '../../mappers/bling/bling-product-to-canonical.mapper';
import { BlingVariationToCanonicalMapper } from '../../mappers/bling/bling-variation-to-canonical.mapper';
import { ProductMappingService } from './product-mapping.service';
import { ProductImageParentNotFoundError } from './product-image.errors';
import { ProductImageMappingService } from './product-image-mapping.service';
import { ProductVariationMappingService } from './product-variation-mapping.service';

export interface ProductImagePreparationResult {
  parentSku: string;
  productMappingId: string;
  totalImages: number;
  prepared: number;
  skipped: number;
  errors: string[];
  warnings: string[];
  images: {
    imageMappingId: string;
    sourceUrl: string;
    position: number;
    isPrimary: boolean;
    readyForMagazordImageSync: boolean;
    warnings: string[];
  }[];
}

@Injectable()
export class ProductImagePreparationService {
  private readonly productMapper = new BlingProductToCanonicalMapper();
  private readonly variationMapper = new BlingVariationToCanonicalMapper();
  private readonly imageMapper = new BlingImageToCanonicalMapper();

  constructor(
    private readonly productMappings: ProductMappingService,
    private readonly imageMappings: ProductImageMappingService,
    private readonly variationMappings: ProductVariationMappingService,
    private readonly syncLogs: SyncLogService,
  ) {}

  async prepareImagesFromBlingProduct(
    accountId: string,
    parentSku: string,
    rawBlingProduct: unknown,
  ): Promise<ProductImagePreparationResult> {
    const parentMapping = await this.productMappings.findBySku(accountId, parentSku);
    if (!parentMapping) throw new ProductImageParentNotFoundError();

    const { product } = this.productMapper.mapProduct(accountId, rawBlingProduct);
    const mappedImages = this.imageMapper.extractImagesFromBlingProduct(
      accountId,
      product,
      rawBlingProduct,
    );
    const result = await this.persistImages(accountId, parentMapping.id, mappedImages);

    await this.syncLogs.logSuccess({
      accountId,
      entity: 'ProductImageMapping',
      entityId: parentMapping.id,
      action: 'product_image_preparation_succeeded',
      direction: 'BLING_TO_MAGAZORD',
      message: 'Bling product images prepared locally',
      requestPayload: { parentSku },
      responsePayload: { totalImages: mappedImages.length },
    });

    return {
      parentSku,
      productMappingId: parentMapping.id,
      totalImages: mappedImages.length,
      prepared: result.images.length,
      skipped: 0,
      errors: [],
      warnings: mappedImages.length === 0 ? ['PRODUCT_IMAGES_MISSING'] : [],
      images: result.images,
    };
  }

  async prepareImagesForVariation(
    accountId: string,
    variationSku: string,
    rawBlingVariation: unknown,
  ): Promise<ProductImagePreparationResult> {
    const variationMapping = await this.variationMappings.findByVariationSku(
      accountId,
      variationSku,
    );
    if (!variationMapping) throw new ProductImageParentNotFoundError();
    const parentMapping = await this.productMappings.findBySku(
      accountId,
      variationMapping.parentSku,
    );
    if (!parentMapping?.rawBlingPayload) throw new ProductImageParentNotFoundError();

    const { product } = this.productMapper.mapProduct(accountId, parentMapping.rawBlingPayload);
    const { variation } = this.variationMapper.mapVariation(accountId, product, rawBlingVariation);
    const mappedImages = this.imageMapper.extractImagesFromBlingVariation(
      accountId,
      product,
      variation,
      rawBlingVariation,
    );
    const result = await this.persistImages(
      accountId,
      parentMapping.id,
      mappedImages,
      variationMapping.id,
    );

    return {
      parentSku: variationMapping.parentSku,
      productMappingId: parentMapping.id,
      totalImages: mappedImages.length,
      prepared: result.images.length,
      skipped: 0,
      errors: [],
      warnings: mappedImages.length === 0 ? ['PRODUCT_IMAGES_MISSING'] : [],
      images: result.images,
    };
  }

  async prepareSingleImage(accountId: string, parentSku: string, rawImage: unknown) {
    return this.prepareImagesFromBlingProduct(accountId, parentSku, {
      id: 'manual-parent',
      codigo: parentSku,
      nome: parentSku,
      imagens: [rawImage],
    });
  }

  private async persistImages(
    accountId: string,
    productMappingId: string,
    mappedImages: ReturnType<BlingImageToCanonicalMapper['extractImagesFromBlingProduct']>,
    variationMappingId?: string,
  ) {
    const images: ProductImagePreparationResult['images'] = [];
    for (const mapped of mappedImages) {
      const mapping = await this.imageMappings.upsertFromCanonicalImage(
        accountId,
        productMappingId,
        mapped.image,
        variationMappingId,
      );
      images.push({
        imageMappingId: mapping.id,
        sourceUrl: mapping.sourceUrl,
        position: mapping.position,
        isPrimary: mapping.isPrimary,
        readyForMagazordImageSync: true,
        warnings: mapped.warnings,
      });
    }
    return { images };
  }
}
