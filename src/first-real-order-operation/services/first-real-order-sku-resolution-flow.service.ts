import { Injectable } from '@nestjs/common';
import { FirstRealOrderMappingGuideService } from '../../first-real-order-prep/services/first-real-order-mapping-guide.service';
import { FirstRealOrderOperationMappingPreviewInput } from '../first-real-order-operation.schemas';
import { FirstRealOrderOperationSafetyService } from './first-real-order-operation-safety.service';

@Injectable()
export class FirstRealOrderSkuResolutionFlowService {
  constructor(
    private readonly mappingGuide: FirstRealOrderMappingGuideService,
    private readonly safety: FirstRealOrderOperationSafetyService,
  ) {}

  createRequiredMappingPreview(
    accountId: string,
    input: FirstRealOrderOperationMappingPreviewInput,
  ) {
    this.safety.assertNoSecrets(input);
    this.safety.assertAllowedOrder(input.magazordOrderId);
    this.safety.assertAllowedSkus(input.detectedSkus);
    this.safety.assertMaxItems(input.detectedSkus.length);

    return this.safety.sanitizeMappingPreview({
      accountId,
      magazordOrderId: input.magazordOrderId,
      detectedSkus: input.detectedSkus,
      automaticMappingCreated: false,
      requiredFieldsBySku: input.detectedSkus.map((sku) => ({
        sku,
        requiredFields: [
          'accountId',
          'sku ou variationSku',
          'blingProductId ou blingVariationId',
          'magazordProductId ou magazordVariationId quando ja conhecido',
          'parentSku para variacao, se aplicavel',
        ],
      })),
      mappingCommands: this.mappingGuide.buildMappingCommands(accountId, input.detectedSkus),
      additionalManualChecks: [
        'Confirmar category mapping do produto, se o fluxo local exigir categoria.',
        'Confirmar brand mapping do produto, se o fluxo local exigir marca.',
        'Confirmar que o SKU do pedido corresponde ao SKU cadastrado no Bling.',
      ],
      placeholderCommands: [
        'curl -X POST http://localhost:3000/admin/integration-accounts/{accountId}/product-mappings -H "<ADMIN_AUTH_HEADER>: SUA_CHAVE_ADMIN" -d "{...}"',
        'curl -X POST http://localhost:3000/admin/integration-accounts/{accountId}/variation-mappings -H "<ADMIN_AUTH_HEADER>: SUA_CHAVE_ADMIN" -d "{...}"',
      ],
      writesPerformed: false,
      nextRecommendedAction:
        'Create the minimum mappings manually through existing admin-safe endpoints, then validate mappings.',
    });
  }
}
