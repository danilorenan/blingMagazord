export const CATALOG_PRODUCT_QUEUE = 'catalog-product-queue';
export const CATALOG_VARIATION_QUEUE = 'catalog-variation-queue';
export const CATALOG_IMAGE_QUEUE = 'catalog-image-queue';
export const CATALOG_PRICE_QUEUE = 'catalog-price-queue';
export const CATALOG_STOCK_QUEUE = 'catalog-stock-queue';
export const CATALOG_MAINTENANCE_QUEUE = 'catalog-maintenance-queue';

export const CATALOG_QUEUE_NAMES = [
  CATALOG_PRODUCT_QUEUE,
  CATALOG_VARIATION_QUEUE,
  CATALOG_IMAGE_QUEUE,
  CATALOG_PRICE_QUEUE,
  CATALOG_STOCK_QUEUE,
  CATALOG_MAINTENANCE_QUEUE,
] as const;

export type CatalogQueueName = (typeof CATALOG_QUEUE_NAMES)[number];

export const CATALOG_JOB_NAMES = {
  PREPARE_BLING_PRODUCT: 'prepare-bling-product',
  SYNC_SIMPLE_PRODUCT: 'sync-simple-product',
  PREPARE_PRODUCT_VARIATIONS: 'prepare-product-variations',
  SYNC_PRODUCT_VARIATIONS: 'sync-product-variations',
  SYNC_SINGLE_VARIATION: 'sync-single-variation',
  PREPARE_PRODUCT_IMAGES: 'prepare-product-images',
  SYNC_PRODUCT_IMAGES: 'sync-product-images',
  SYNC_SINGLE_IMAGE: 'sync-single-image',
  SYNC_PRODUCT_PRICE: 'sync-product-price',
  SYNC_VARIATION_PRICE: 'sync-variation-price',
  SYNC_PRODUCT_STOCK: 'sync-product-stock',
  SYNC_VARIATION_STOCK: 'sync-variation-stock',
  RETRY_FAILED_JOB: 'retry-failed-job',
} as const;

export type CatalogJobName = (typeof CATALOG_JOB_NAMES)[keyof typeof CATALOG_JOB_NAMES];
