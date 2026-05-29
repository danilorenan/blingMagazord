import { Injectable } from '@nestjs/common';
import { FirstRealOrderPrepSafetyService } from './first-real-order-prep-safety.service';

@Injectable()
export class FirstRealOrderMappingGuideService {
  constructor(private readonly safety: FirstRealOrderPrepSafetyService) {}

  buildMappingCommands(accountId: string, missingSkus: string[]) {
    return this.safety.sanitizeMappingCommands(
      missingSkus.map((sku) => ({
        sku,
        commands: [
          `curl -X POST http://localhost:3000/admin/integration-accounts/${accountId}/product-mappings -H "<ADMIN_AUTH_HEADER>: SUA_CHAVE_ADMIN" -H "Content-Type: application/json" -d "{\\"sku\\":\\"${sku}\\",\\"magazordProductId\\":\\"MAGAZORD_PRODUCT_ID\\",\\"blingProductId\\":\\"BLING_PRODUCT_ID\\"}"`,
        ],
        note: 'Use an existing secure mapping endpoint or Prisma admin workflow locally. Keep credentials out of chat.',
      })),
    );
  }
}
