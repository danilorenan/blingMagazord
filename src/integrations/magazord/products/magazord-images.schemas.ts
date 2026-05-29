import { z } from 'zod';

const nonEmptyString = z.string().trim().min(1);

export const MagazordProductImagePayloadSchema = z
  .object({
    productId: nonEmptyString,
    variationId: nonEmptyString.optional(),
    url: z.url(),
    position: z.coerce.number().int().min(0),
    principal: z.boolean(),
    altText: z.string().trim().min(1).optional(),
    mimeType: z.string().trim().min(1).optional(),
  })
  .strict();

export const MagazordProductImageResponseSchema = z
  .object({
    id: z.union([z.string(), z.number()]).transform(String),
    productId: z.union([z.string(), z.number()]).transform(String).optional(),
    variationId: z.union([z.string(), z.number()]).transform(String).optional(),
    url: z.string().optional(),
    position: z.coerce.number().int().min(0).optional(),
    principal: z.boolean().optional(),
  })
  .loose()
  .transform((value) => ({ ...value, rawPayload: value }));

export const MagazordImageLookupResponseSchema = z.unknown().transform((value) => {
  const image = extractImage(value);
  if (!image) return { found: false };
  const parsed = MagazordProductImageResponseSchema.parse(image);
  return {
    found: true,
    magazordImageId: parsed.id,
    sourceUrl: parsed.url,
    rawPayload: parsed.rawPayload,
  };
});

export const ProductImageDryRunRequestSchema = z.preprocess(
  (value) => value ?? {},
  z.object({ force: z.boolean().optional().default(false) }),
);

export const ProductImageSyncRequestSchema = z.preprocess(
  (value) => value ?? {},
  z.object({ force: z.boolean().optional().default(false) }),
);

function extractImage(value: unknown): unknown {
  if (Array.isArray(value)) return value[0];
  if (!isRecord(value)) return undefined;
  if ('id' in value) return value;
  for (const key of ['data', 'dados', 'imagem', 'image']) {
    const candidate = value[key];
    if (Array.isArray(candidate)) return candidate[0];
    if (isRecord(candidate)) return candidate;
  }
  if (isRecord(value.retorno)) return extractImage(value.retorno);
  return undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
