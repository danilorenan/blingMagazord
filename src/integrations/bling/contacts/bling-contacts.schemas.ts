import { z } from 'zod';

const contactAddressSchema = z
  .object({
    endereco: z.string().trim().min(1).optional(),
    numero: z.string().trim().min(1).optional(),
    complemento: z.string().trim().optional(),
    bairro: z.string().trim().optional(),
    municipio: z.string().trim().min(1).optional(),
    uf: z.string().trim().length(2).optional(),
    cep: z.string().trim().min(8).optional(),
  })
  .loose();

export const BlingContactResponseSchema = z
  .object({
    id: z.union([z.string(), z.number()]).transform(String),
    nome: z.union([z.string(), z.number()]).transform(String).optional(),
    numeroDocumento: z.union([z.string(), z.number()]).transform(String).optional(),
  })
  .loose()
  .transform((value) => ({
    id: value.id,
    nome: value.nome,
    numeroDocumento: value.numeroDocumento,
    rawPayload: value,
  }));

export const BlingContactPayloadSchema = z
  .object({
    nome: z.string().trim().min(1),
    tipo: z.enum(['F', 'J', 'E']).optional(),
    situacao: z.enum(['A', 'I', 'S', 'E']).optional(),
    numeroDocumento: z.string().trim().min(1),
    email: z.email().optional(),
    telefone: z.string().trim().min(1).optional(),
    celular: z.string().trim().min(1).optional(),
    indicadorIe: z.number().int().min(1).max(9).optional(),
    ie: z.string().trim().optional(),
    pais: z
      .object({
        nome: z.string().trim().min(1).optional(),
      })
      .loose()
      .optional(),
    endereco: z
      .object({
        geral: contactAddressSchema.optional(),
        cobranca: contactAddressSchema.optional(),
      })
      .loose()
      .optional(),
  })
  .loose();

export const BlingContactListResponseSchema = z
  .unknown()
  .transform((value) =>
    extractContacts(value).map((contact) => BlingContactResponseSchema.parse(contact)),
  );

function extractContacts(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (!isRecord(value)) return [];
  if ('id' in value) return [value];

  for (const key of ['data', 'dados', 'contatos', 'contato', 'contacts', 'contact']) {
    const candidate = value[key];
    if (Array.isArray(candidate)) return candidate;
    if (isRecord(candidate)) {
      if ('id' in candidate) return [candidate];
      const nested = extractContacts(candidate);
      if (nested.length > 0) return nested;
    }
  }

  if (isRecord(value.retorno)) return extractContacts(value.retorno);
  return [];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
