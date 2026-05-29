import { CanonicalCategory } from '../../domain/catalog/catalog.schemas';
import { BlingCategoryRawSchema } from '../../integrations/bling/products/bling-products.schemas';

export class BlingCategoryToCanonicalMapper {
  mapCategory(accountId: string, raw: unknown): CanonicalCategory {
    const category = BlingCategoryRawSchema.parse(raw);
    return {
      accountId,
      externalSource: 'BLING',
      externalId: category.id,
      parentExternalId: category.idCategoriaPai,
      name: category.descricao,
      path: category.descricao,
      active: true,
      rawPayload: category,
    };
  }
}
