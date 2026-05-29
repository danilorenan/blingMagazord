import { CanonicalBrand } from '../../domain/catalog/catalog.schemas';
import { BlingBrandRawSchema } from '../../integrations/bling/products/bling-products.schemas';

export class BlingBrandToCanonicalMapper {
  mapBrand(accountId: string, raw: unknown): CanonicalBrand {
    const brand = BlingBrandRawSchema.parse(raw);
    return {
      accountId,
      externalSource: 'BLING',
      externalId: brand.id ?? brand.nome,
      name: brand.nome,
      active: true,
      rawPayload: brand,
    };
  }
}
