import { z } from 'zod';

export const BlingFiscalEventRawSchema = z
  .object({
    id: z.union([z.string(), z.number()]).optional(),
    invoiceId: z.union([z.string(), z.number()]).optional(),
    notaId: z.union([z.string(), z.number()]).optional(),
    blingInvoiceId: z.union([z.string(), z.number()]).optional(),
    pedidoId: z.union([z.string(), z.number()]).optional(),
    chaveAcesso: z.union([z.string(), z.number()]).optional(),
    status: z.union([z.string(), z.number()]).optional(),
    situacao: z.union([z.string(), z.number()]).optional(),
    motivo: z.string().optional(),
    mensagem: z.string().optional(),
    dataEvento: z.union([z.string(), z.date()]).optional(),
    dataCancelamento: z.union([z.string(), z.date()]).optional(),
    numero: z.union([z.string(), z.number()]).optional(),
    serie: z.union([z.string(), z.number()]).optional(),
    xml: z.string().optional(),
    rawPayload: z.unknown().optional(),
  })
  .loose();

export const PrepareFiscalEventRequestSchema = z.object({
  event: BlingFiscalEventRawSchema,
});

export type BlingFiscalEventRaw = z.infer<typeof BlingFiscalEventRawSchema>;
