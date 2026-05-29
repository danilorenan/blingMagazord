import { CanonicalInvoiceSchema } from '../../src/domain/invoices/canonical-invoice.schema';
import { CanonicalOrderSchema } from '../../src/domain/orders/canonical-order.schema';
import { CanonicalProductSchema } from '../../src/domain/products/canonical-product.schema';

const validProduct = {
  accountId: 'account-1',
  externalSource: 'BLING',
  externalId: 'bling-product-1',
  sku: 'SKU-1',
  name: 'Produto Teste',
  type: 'SIMPLE',
  active: true,
  price: 10,
  stock: 3,
  weight: 0.5,
  dimensions: { width: 10, height: 20, length: 30 },
  images: ['https://example.com/product.jpg'],
};

const validOrder = {
  accountId: 'account-1',
  externalSource: 'MAGAZORD',
  externalId: 'order-1',
  number: '1001',
  status: 'paid',
  customer: { name: 'Cliente Teste', email: 'cliente@example.com' },
  shippingAddress: {
    street: 'Rua Teste',
    number: '123',
    city: 'Sao Paulo',
    state: 'SP',
    postalCode: '01000-000',
  },
  items: [
    {
      sku: 'SKU-1',
      name: 'Produto Teste',
      quantity: 1,
      unitPrice: 10,
      total: 10,
    },
  ],
  discounts: 0,
  total: 10,
  placedAt: new Date('2026-05-15T10:00:00.000Z'),
};

const validInvoice = {
  accountId: 'account-1',
  externalSource: 'BLING',
  externalId: 'invoice-1',
  orderExternalId: 'order-1',
  status: 'AUTHORIZED',
  fiscalStatus: 'AUTHORIZED',
  rawPayload: {},
};

describe('canonical schemas', () => {
  describe('CanonicalProductSchema', () => {
    it('accepts a valid product', () => {
      expect(CanonicalProductSchema.safeParse(validProduct).success).toBe(true);
    });

    it('rejects product without sku', () => {
      expect(CanonicalProductSchema.safeParse({ ...validProduct, sku: '' }).success).toBe(false);
    });

    it('rejects negative price', () => {
      expect(CanonicalProductSchema.safeParse({ ...validProduct, price: -1 }).success).toBe(false);
    });

    it('rejects negative stock', () => {
      expect(CanonicalProductSchema.safeParse({ ...validProduct, stock: -1 }).success).toBe(false);
    });
  });

  describe('CanonicalOrderSchema', () => {
    it('accepts a valid order', () => {
      expect(CanonicalOrderSchema.safeParse(validOrder).success).toBe(true);
    });

    it('rejects order without items', () => {
      expect(CanonicalOrderSchema.safeParse({ ...validOrder, items: [] }).success).toBe(false);
    });

    it('rejects item without sku', () => {
      const order = {
        ...validOrder,
        items: [{ ...validOrder.items[0], sku: '' }],
      };

      expect(CanonicalOrderSchema.safeParse(order).success).toBe(false);
    });

    it('rejects quantity less than or equal to zero', () => {
      const order = {
        ...validOrder,
        items: [{ ...validOrder.items[0], quantity: 0 }],
      };

      expect(CanonicalOrderSchema.safeParse(order).success).toBe(false);
    });
  });

  describe('CanonicalInvoiceSchema', () => {
    it('accepts a valid invoice', () => {
      expect(CanonicalInvoiceSchema.safeParse(validInvoice).success).toBe(true);
    });

    it('rejects invoice without externalId', () => {
      expect(CanonicalInvoiceSchema.safeParse({ ...validInvoice, externalId: '' }).success).toBe(
        false,
      );
    });

    it('accepts invoice without orderExternalId before relation is resolved', () => {
      expect(
        CanonicalInvoiceSchema.safeParse({ ...validInvoice, orderExternalId: undefined }).success,
      ).toBe(true);
    });

    it('rejects invoice with invalid status', () => {
      expect(CanonicalInvoiceSchema.safeParse({ ...validInvoice, status: 'done' }).success).toBe(
        false,
      );
    });
  });
});
