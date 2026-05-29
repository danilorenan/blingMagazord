import { z } from 'zod';

const idSchema = z.union([z.string(), z.number()]).transform(String).optional();
const flexibleNumberSchema = z.union([z.number(), z.string()]).optional();

export const BlingProductImageRawSchema = z
  .object({
    id: idSchema,
    url: z.string().optional(),
    link: z.string().optional(),
    linkMiniatura: z.string().optional(),
    src: z.string().optional(),
    imagem: z.union([z.string(), z.record(z.string(), z.unknown())]).optional(),
    imagemURL: z.string().optional(),
    imagensURL: z.unknown().optional(),
    nome: z.string().optional(),
    alt: z.string().optional(),
    principal: z.union([z.boolean(), z.string(), z.number()]).optional(),
    ordem: flexibleNumberSchema,
    position: flexibleNumberSchema,
    largura: flexibleNumberSchema,
    altura: flexibleNumberSchema,
    tamanho: flexibleNumberSchema,
  })
  .loose();

export const BlingProductImagesFromProductSchema = z.unknown().transform(extractRawImages);

export type BlingProductImageRaw = z.infer<typeof BlingProductImageRawSchema>;

export function extractRawImages(value: unknown): unknown[] {
  const images: unknown[] = [];
  collectImages(value, images, 0);
  return images;
}

function collectImages(value: unknown, output: unknown[], depth: number): void {
  if (depth > 4 || value === undefined || value === null) return;
  if (typeof value === 'string') {
    if (looksLikeUrl(value)) output.push(value);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item) => {
      collectImages(item, output, depth + 1);
    });
    return;
  }
  if (!isRecord(value)) return;

  for (const key of [
    'imagens',
    'imagem',
    'imagensURL',
    'internas',
    'midia',
    'midias',
    'fotos',
    'anexos',
  ]) {
    if (key in value) collectImages(value[key], output, depth + 1);
  }

  if (isRecord(value.estrutura)) {
    collectImages(value.estrutura.imagens, output, depth + 1);
  }

  if (hasImageUrlField(value)) output.push(value);
}

function hasImageUrlField(value: Record<string, unknown>): boolean {
  return ['url', 'link', 'linkMiniatura', 'src', 'imagemURL'].some(
    (key) => typeof value[key] === 'string',
  );
}

function looksLikeUrl(value: string): boolean {
  return /^https?:\/\//i.test(value.trim());
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
