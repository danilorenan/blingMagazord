import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { DatabaseService } from '../../database/database.service';
import { MagazordOrdersClient } from '../../integrations/magazord/orders/magazord-orders.client';
import {
  FirstRealOrderPrepReadBlockedError,
  FirstRealOrderPrepUnsafePayloadError,
} from '../first-real-order-prep.errors';
import { FirstRealOrderPrepReadOnePreviewInput } from '../first-real-order-prep.schemas';
import { FirstRealOrderPrepSafetyService } from './first-real-order-prep-safety.service';

@Injectable()
export class FirstRealOrderMagazordReadService {
  constructor(
    private readonly config: AppConfigService,
    private readonly db: DatabaseService,
    private readonly ordersClient: MagazordOrdersClient,
    private readonly safety: FirstRealOrderPrepSafetyService,
  ) {}

  async readOnePreview(accountId: string, input: FirstRealOrderPrepReadOnePreviewInput) {
    const { account, order } = await this.readOneRaw(accountId, input.magazordOrderId);
    const skus = this.safety.extractSkus(order);
    return this.safety.sanitizeOutput({
      accountId,
      accountSlug: account?.slug,
      magazordOrderId: input.magazordOrderId,
      preview: this.safety.sanitizeOrderPreview(order),
      detectedSkus: skus,
      externalCalls: ['MAGAZORD_READ_ONE_BY_ID'],
      writesPerformed: false,
      blockers: [],
      warnings: [],
      nextRecommendedAction: 'Run analyze-skus and create a wizard session for this order.',
    });
  }

  async readOneRaw(accountId: string, magazordOrderId: string) {
    const account = await this.db.integrationAccount.findUnique({
      where: { id: accountId },
      select: { id: true, slug: true, active: true },
    });
    this.safety.assertAllowedAccount(account?.slug);
    this.safety.assertAllowedOrder(magazordOrderId);
    this.safety.assertNoBlingWrite();
    if (!this.config.firstRealOrderPrepAllowMagazordRead) {
      throw new FirstRealOrderPrepReadBlockedError();
    }

    const order: unknown = await this.ordersClient.getOrderById(accountId, magazordOrderId);
    if (!order || Array.isArray(order)) throw new FirstRealOrderPrepUnsafePayloadError();
    this.safety.assertSafeOrderPayload(order);
    const skus = this.safety.extractSkus(order);
    this.safety.assertAllowedSkus(skus);
    return { account, order };
  }
}
