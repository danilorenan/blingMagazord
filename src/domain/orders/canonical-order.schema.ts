import { z } from 'zod';
import {
  ExternalSourceSchema,
  NonNegativeNumberSchema,
  RawPayloadSchema,
} from '../products/canonical-product.schema';

export const PositiveQuantitySchema = z.number().positive();

export const CanonicalCustomerSchema = z.object({
  name: z.string().min(1),
  document: z.string().nullable().optional(),
  documentType: z.enum(['CPF', 'CNPJ', 'UNKNOWN']).optional(),
  email: z.email().optional(),
  phone: z.string().nullable().optional(),
  rawPayload: RawPayloadSchema,
});

export const CanonicalAddressSchema = z.object({
  name: z.string().optional(),
  street: z.string().min(1),
  number: z.string().min(1),
  complement: z.string().optional(),
  district: z.string().optional(),
  city: z.string().min(1),
  state: z.string().min(1),
  postalCode: z.string().min(1),
  country: z.string().default('BR'),
});

export const CanonicalOrderItemSchema = z.object({
  externalId: z.string().optional(),
  externalItemId: z.string().optional(),
  sku: z.string().min(1),
  name: z.string().min(1),
  quantity: PositiveQuantitySchema,
  unitPrice: NonNegativeNumberSchema,
  discount: NonNegativeNumberSchema.default(0),
  total: NonNegativeNumberSchema,
  totalPrice: NonNegativeNumberSchema.optional(),
  rawPayload: RawPayloadSchema,
});

export const CanonicalPaymentSchema = z.object({
  method: z.string().min(1),
  status: z.string().min(1),
  amount: NonNegativeNumberSchema,
  installments: z.number().int().positive().optional(),
  transactionId: z.string().optional(),
  paidAt: z.date().optional(),
  rawPayload: RawPayloadSchema,
});

export const CanonicalFreightSchema = z.object({
  method: z.string().optional(),
  amount: NonNegativeNumberSchema,
  carrierName: z.string().optional(),
  serviceName: z.string().optional(),
  rawPayload: RawPayloadSchema,
});

export const CanonicalOrderTotalsSchema = z.object({
  productsAmount: NonNegativeNumberSchema.default(0),
  discountAmount: NonNegativeNumberSchema.default(0),
  shippingAmount: NonNegativeNumberSchema.default(0),
  totalAmount: NonNegativeNumberSchema,
});

export const CanonicalOrderSchema = z.object({
  accountId: z.string().min(1),
  externalSource: ExternalSourceSchema,
  externalId: z.string().min(1),
  orderNumber: z.string().nullable().optional(),
  number: z.string().min(1),
  status: z.string().min(1),
  updatedAt: z.date().optional(),
  customer: CanonicalCustomerSchema,
  billingAddress: CanonicalAddressSchema.optional(),
  shippingAddress: CanonicalAddressSchema,
  items: z.array(CanonicalOrderItemSchema).min(1),
  freight: CanonicalFreightSchema.optional(),
  shipping: CanonicalFreightSchema.optional(),
  payment: CanonicalPaymentSchema.optional(),
  payments: z.array(CanonicalPaymentSchema).default([]),
  totals: CanonicalOrderTotalsSchema.optional(),
  discounts: NonNegativeNumberSchema.default(0),
  total: NonNegativeNumberSchema,
  notes: z.string().nullable().optional(),
  placedAt: z.date(),
  paidAt: z.date().optional(),
  rawPayload: RawPayloadSchema,
});

export type CanonicalOrder = z.infer<typeof CanonicalOrderSchema>;
export type CanonicalOrderItem = z.infer<typeof CanonicalOrderItemSchema>;
export type CanonicalCustomer = z.infer<typeof CanonicalCustomerSchema>;
export type CanonicalAddress = z.infer<typeof CanonicalAddressSchema>;
export type CanonicalPayment = z.infer<typeof CanonicalPaymentSchema>;
export type CanonicalFreight = z.infer<typeof CanonicalFreightSchema>;
export type CanonicalOrderTotals = z.infer<typeof CanonicalOrderTotalsSchema>;
