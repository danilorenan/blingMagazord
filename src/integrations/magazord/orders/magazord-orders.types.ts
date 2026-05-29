import { z } from 'zod';
import {
  MagazordAddressRawSchema,
  MagazordCustomerRawSchema,
  MagazordOrderItemRawSchema,
  MagazordOrderRawSchema,
} from './magazord-orders.schemas';

export type MagazordOrderRaw = z.infer<typeof MagazordOrderRawSchema>;
export type MagazordOrderItemRaw = z.infer<typeof MagazordOrderItemRawSchema>;
export type MagazordCustomerRaw = z.infer<typeof MagazordCustomerRawSchema>;
export type MagazordAddressRaw = z.infer<typeof MagazordAddressRawSchema>;

export interface MagazordOrdersListParams {
  page?: number;
  limit?: number;
  updatedAfter?: Date | string;
  status?: string;
  orderNumber?: string;
}
