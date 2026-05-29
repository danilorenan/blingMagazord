import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { DatabaseService } from '../../database/database.service';
import { MagazordOrdersClient } from '../../integrations/magazord/orders/magazord-orders.client';
import { RealOrderPilotReadBlockedError } from '../real-order-pilot.errors';
import { RealOrderPilotSafetyService } from './real-order-pilot-safety.service';

@Injectable()
export class RealOrderPilotSelectionService {
  constructor(
    private readonly config: AppConfigService,
    private readonly db: DatabaseService,
    private readonly ordersClient: MagazordOrdersClient,
    private readonly safety: RealOrderPilotSafetyService,
  ) {}

  async previewOrder(accountId: string, magazordOrderId: string) {
    const account = await this.db.integrationAccount.findUnique({ where: { id: accountId } });
    this.safety.assertAllowedAccount(account?.slug);
    this.safety.assertAllowedOrder(magazordOrderId);
    if (!this.config.realOrderPilotAllowMagazordRead) {
      throw new RealOrderPilotReadBlockedError();
    }
    const order = await this.ordersClient.getOrderById(accountId, magazordOrderId);
    const preview = this.safety.sanitizeOrderPreview(order);
    this.safety.assertNoSecrets(preview);
    return {
      preview,
      blockers: [],
      warnings: [],
      nextRecommendedAction: 'Review the preview, then prepare-local for exactly this order id.',
    };
  }
}
