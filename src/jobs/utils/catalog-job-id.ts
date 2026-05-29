import { createHash } from 'crypto';
import { CatalogJobName } from '../queues/catalog-queue.constants';
import { sanitizeJobPayload } from './catalog-job-security';

export function buildCatalogJobId(jobName: CatalogJobName, payload: unknown): string {
  const basis = buildStableBasis(payload);
  const digest = createHash('sha256')
    .update(JSON.stringify({ jobName, basis }))
    .digest('hex')
    .slice(0, 32);

  return `${jobName}--${digest}`;
}

function buildStableBasis(payload: unknown): unknown {
  const sanitized = sanitizeJobPayload(payload);
  if (!sanitized || typeof sanitized !== 'object') {
    return sanitized;
  }

  const value = sanitized as Record<string, unknown>;
  const rawProduct = value.rawBlingProduct;
  const productBasis =
    rawProduct && typeof rawProduct === 'object'
      ? pickStableKeys(rawProduct as Record<string, unknown>, [
          'id',
          'codigo',
          'sku',
          'nome',
          'updatedAt',
          'alteradoEm',
        ])
      : undefined;

  return sortObject({
    accountId: value.accountId,
    sku: value.sku,
    parentSku: value.parentSku,
    variationSku: value.variationSku,
    imageMappingId: value.imageMappingId,
    force: value.force,
    rawBlingProduct: productBasis,
  });
}

function pickStableKeys(value: Record<string, unknown>, keys: string[]): Record<string, unknown> {
  return Object.fromEntries(keys.filter((key) => key in value).map((key) => [key, value[key]]));
}

function sortObject(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortObject);
  }

  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return Object.keys(record)
      .sort()
      .reduce<Record<string, unknown>>((acc, key) => {
        acc[key] = sortObject(record[key]);
        return acc;
      }, {});
  }

  return value;
}
