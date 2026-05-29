import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { FirstRealOrderPrepSafetyService } from './first-real-order-prep-safety.service';

@Injectable()
export class FirstRealOrderEnvGuideService {
  constructor(
    private readonly db: DatabaseService,
    private readonly safety: FirstRealOrderPrepSafetyService,
  ) {}

  async getEnvGuide(accountId: string) {
    const account = await this.db.integrationAccount.findUnique({
      where: { id: accountId },
      select: { id: true, slug: true, active: true },
    });
    const accountSlug = account?.slug ?? 'loja-real-oauth';
    return this.safety.sanitizeEnvGuide({
      account: account ?? { id: accountId, slug: accountSlug, active: false },
      applyAutomatically: false,
      purpose:
        'Enable one protected Magazord order read by explicit ID, then keep Bling writes off.',
      envToSetForReadOnlyPreparation: [
        'FIRST_REAL_ORDER_PREP_ENABLED=true',
        'FIRST_REAL_ORDER_PREP_ALLOW_MAGAZORD_READ=true',
        `FIRST_REAL_ORDER_PREP_ALLOWED_ACCOUNT_SLUGS=${accountSlug}`,
        'FIRST_REAL_ORDER_PREP_ALLOWED_MAGAZORD_ORDER_IDS=MAGAZORD_ORDER_ID_PILOTO',
        'FIRST_REAL_ORDER_PREP_ALLOWED_SKUS=SKU_PILOTO',
      ],
      envToKeepOff: [
        'REAL_ORDER_PILOT_ALLOW_BLING_WRITE=false',
        'BLING_REAL_SYNC_ENABLED=false',
        'REAL_CONTROLLED_ENABLEMENT_ENABLED=false',
      ],
      curls: [
        `curl http://localhost:3000/admin/first-real-order-prep/env-guide/${accountId} -H "<ADMIN_AUTH_HEADER>: SUA_CHAVE_ADMIN"`,
        `curl -X POST http://localhost:3000/admin/first-real-order-prep/${accountId}/magazord-orders/read-one-preview -H "Content-Type: application/json" -H "<ADMIN_AUTH_HEADER>: SUA_CHAVE_ADMIN" -d "{\\"magazordOrderId\\":\\"MAGAZORD_ORDER_ID_PILOTO\\"}"`,
      ],
      warnings: [
        'Do not paste real secrets in chat.',
        'This guide does not edit .env and does not enable Bling writes.',
      ],
      nextRecommendedAction:
        'Set the read-only prep envs locally, restart the app, then call read-one-preview for the explicit order ID.',
    });
  }
}
