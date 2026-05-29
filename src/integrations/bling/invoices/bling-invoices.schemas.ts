import { z } from 'zod';

const idValue = z.union([z.string(), z.number()]).optional();
const stringOrNumber = z.union([z.string(), z.number()]).optional();

export const BlingInvoiceRawSchema = z
  .object({
    id: idValue,
    numero: stringOrNumber,
    numeroNota: stringOrNumber,
    serie: stringOrNumber,
    chaveAcesso: stringOrNumber,
    chave: stringOrNumber,
    status: stringOrNumber,
    situacao: stringOrNumber,
    dataEmissao: stringOrNumber,
    dataAutorizacao: stringOrNumber,
    dataCancelamento: stringOrNumber,
    valorNota: stringOrNumber,
    valorTotal: stringOrNumber,
    pedido: z.record(z.string(), z.unknown()).optional(),
    pedidoId: stringOrNumber,
    idPedido: stringOrNumber,
    xml: z.string().optional(),
    linkXml: z.string().optional(),
    cliente: z.record(z.string(), z.unknown()).optional(),
  })
  .loose();

export const BlingInvoiceXmlRawSchema = z
  .object({
    xml: z.string().optional(),
    conteudo: z.string().optional(),
    content: z.string().optional(),
    link: z.string().optional(),
    url: z.string().optional(),
  })
  .loose();

export const BlingInvoiceResponseSchema = z.unknown().transform((value) => {
  const invoice = extractOne(value);
  return BlingInvoiceRawSchema.parse(invoice ?? value);
});

export const BlingInvoiceListResponseSchema = z.unknown().transform((value) => extractMany(value));

export const BlingInvoiceXmlResponseSchema = z.unknown().transform((value) => {
  if (typeof value === 'string') return { xml: value, rawPayload: { xml: value } };
  const parsed = BlingInvoiceXmlRawSchema.parse(extractOne(value) ?? value);
  return {
    xml: parsed.xml ?? parsed.conteudo ?? parsed.content ?? null,
    link: parsed.link ?? parsed.url ?? null,
    rawPayload: parsed,
  };
});

export const PrepareBlingInvoiceRequestSchema = z.object({
  invoice: z.unknown(),
});

function extractOne(value: unknown): unknown {
  if (!value || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  return (
    record.data ??
    record.dados ??
    record.notaFiscal ??
    record.nota ??
    record.notas ??
    record.notasFiscais ??
    record.items ??
    record.invoice ??
    record.retorno ??
    null
  );
}

function extractMany(value: unknown): unknown[] {
  const one = extractOne(value);
  if (Array.isArray(value)) return value;
  if (Array.isArray(one)) return one;
  if (one && typeof one === 'object') {
    const record = one as Record<string, unknown>;
    if (Array.isArray(record.data)) return record.data;
    if (Array.isArray(record.dados)) return record.dados;
    if (Array.isArray(record.notas)) return record.notas;
    if (Array.isArray(record.notasFiscais)) return record.notasFiscais;
    if (Array.isArray(record.items)) return record.items;
  }
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    if (Array.isArray(record.notas)) return record.notas;
    if (Array.isArray(record.notasFiscais)) return record.notasFiscais;
    if (Array.isArray(record.items)) return record.items;
  }
  return [];
}
