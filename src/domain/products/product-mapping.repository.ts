import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';

export interface UpsertProductMappingParams {
  accountId: string;
  sku: string;
  blingProductId?: string;
  magazordProductId?: string;
  sourceHash?: string;
  targetHash?: string;
}

@Injectable()
export class ProductMappingRepository {
  constructor(private readonly database: DatabaseService) {}

  upsertBySku(params: UpsertProductMappingParams): Promise<unknown> {
    return this.database.productMapping.upsert({
      where: {
        accountId_sku: {
          accountId: params.accountId,
          sku: params.sku,
        },
      },
      create: {
        accountId: params.accountId,
        sku: params.sku,
        blingProductId: params.blingProductId,
        magazordProductId: params.magazordProductId,
        sourceHash: params.sourceHash,
        targetHash: params.targetHash,
      },
      update: {
        blingProductId: params.blingProductId,
        magazordProductId: params.magazordProductId,
        sourceHash: params.sourceHash,
        targetHash: params.targetHash,
      },
    });
  }
}
