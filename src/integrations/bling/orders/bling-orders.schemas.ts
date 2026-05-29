import { z } from 'zod';

const nonEmptyString = z.string().trim().min(1);
const nonNegativeNumber = z.coerce.number().min(0);
const positiveNumber = z.coerce.number().positive();
const blingOrderSituation = z
  .union([z.string(), z.number(), z.record(z.string(), z.unknown())])
  .transform(normalizeBlingOrderSituation);

export const BlingOrderCustomerPayloadSchema = z
  .object({
    id: z.union([z.string(), z.number()]).transform(String).optional(),
    nome: nonEmptyString,
    tipoPessoa: z.enum(['F', 'J', 'E']).optional(),
    numeroDocumento: z.string().trim().optional(),
    email: z.email().optional(),
    telefone: z.string().trim().optional(),
  })
  .loose();

export const BlingOrderAddressPayloadSchema = z
  .object({
    endereco: z.string().trim().optional(),
    numero: z.string().trim().optional(),
    complemento: z.string().trim().optional(),
    bairro: z.string().trim().optional(),
    municipio: z.string().trim().optional(),
    uf: z.string().trim().optional(),
    cep: z.string().trim().optional(),
    pais: z.string().trim().optional(),
  })
  .loose();

export const BlingOrderItemPayloadSchema = z
  .object({
    codigo: nonEmptyString,
    descricao: nonEmptyString,
    quantidade: positiveNumber,
    valor: nonNegativeNumber,
    desconto: nonNegativeNumber.optional(),
    produto: z
      .object({
        id: z.union([z.string(), z.number()]).transform(String),
      })
      .loose()
      .optional(),
  })
  .loose();

export const BlingOrderPaymentPayloadSchema = z
  .object({
    formaPagamento: z.string().trim().optional(),
    valor: nonNegativeNumber,
    parcelas: z.coerce.number().int().positive().optional(),
    dataVencimento: z.string().trim().optional(),
    observacao: z.string().trim().optional(),
  })
  .loose();

export const BlingOrderPayloadSchema = z
  .object({
    numeroLoja: nonEmptyString,
    data: nonEmptyString.optional(),
    contato: BlingOrderCustomerPayloadSchema,
    enderecoEntrega: BlingOrderAddressPayloadSchema.optional(),
    itens: z.array(BlingOrderItemPayloadSchema).min(1),
    parcelas: z.array(BlingOrderPaymentPayloadSchema).optional(),
    transporte: z
      .object({
        frete: nonNegativeNumber.optional(),
        transportador: z.string().trim().optional(),
        servico: z.string().trim().optional(),
      })
      .loose()
      .optional(),
    observacoes: z.string().trim().optional(),
    totalProdutos: nonNegativeNumber.optional(),
    totalVenda: nonNegativeNumber.optional(),
  })
  .loose();

export const BlingOrderResponseSchema = z
  .object({
    id: z.union([z.string(), z.number()]).transform(String),
    numero: z.union([z.string(), z.number()]).transform(String).optional(),
    numeroLoja: z.union([z.string(), z.number()]).transform(String).optional(),
    situacao: blingOrderSituation.optional(),
  })
  .loose()
  .transform((value) => ({
    id: value.id,
    numero: value.numero,
    numeroLoja: value.numeroLoja,
    situacao: value.situacao,
    rawPayload: value,
  }));

export const BlingOrderDetailResponseSchema = z.unknown().transform((value) => {
  const order = extractOrder(value);
  if (!order) {
    throw new Error('Bling order response did not contain an order');
  }

  return BlingOrderResponseSchema.parse(order);
});

export const BlingOrderListResponseSchema = z
  .unknown()
  .transform((value) => extractOrders(value).map((order) => BlingOrderResponseSchema.parse(order)));

export const BlingOrderLookupResponseSchema = z.unknown().transform((value) => {
  const order = extractOrder(value);
  if (!order) {
    return { found: false };
  }

  const parsed = BlingOrderResponseSchema.parse(order);
  return {
    found: true,
    blingOrderId: parsed.id,
    externalReference: parsed.numeroLoja,
    rawPayload: parsed.rawPayload,
  };
});

export const OrderBlingDryRunRequestSchema = z.preprocess(
  (value) => value ?? {},
  z.object({
    force: z.boolean().optional().default(false),
  }),
);

export const OrderBlingSyncRequestSchema = z.preprocess(
  (value) => value ?? {},
  z.object({
    force: z.boolean().optional().default(false),
  }),
);

export const OrderBlingSyncResultSchema = z.object({
  orderMappingId: nonEmptyString,
  magazordOrderId: nonEmptyString,
  orderNumber: z.string().nullable().optional(),
  blingOrderId: z.string().nullable().optional(),
  action: z.enum(['CREATED', 'SKIPPED', 'UPDATED', 'DRY_RUN', 'LINKED_AFTER_PROVIDER_SUCCESS']),
  status: z.string(),
  ready: z.boolean(),
  warnings: z.array(z.string()),
  blockers: z.array(z.string()),
  payloadPreview: BlingOrderPayloadSchema.optional(),
  durationMs: z.number().min(0),
});

export function normalizeBlingOrderSituation(
  value: string | number | Record<string, unknown>,
): string {
  if (typeof value === 'string' || typeof value === 'number') return String(value);

  for (const key of ['valor', 'nome', 'descricao', 'id']) {
    const candidate = value[key];
    if (typeof candidate === 'string' || typeof candidate === 'number') return String(candidate);
  }

  return 'OBJECT';
}

function extractOrder(value: unknown): unknown {
  return extractOrders(value)[0];
}

function extractOrders(value: unknown): unknown[] {
  if (Array.isArray(value)) {
    return value;
  }

  if (!isRecord(value)) {
    return [];
  }

  if ('id' in value) {
    return [value];
  }

  for (const key of ['data', 'dados', 'pedidos', 'pedido', 'orders', 'order']) {
    const candidate = value[key];
    if (Array.isArray(candidate)) {
      return candidate;
    }
    if (isRecord(candidate)) {
      if ('id' in candidate) return [candidate];
      const nested = extractOrders(candidate);
      if (nested.length > 0) return nested;
    }
  }

  if (isRecord(value.retorno)) {
    return extractOrders(value.retorno);
  }

  return [];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
