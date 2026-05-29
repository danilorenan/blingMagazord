import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DatabaseService } from '../../database/database.service';
import { toOptionalPrismaJson } from '../../database/prisma-json';
import {
  FirstRealOrderWizardBulkBlockedError,
  FirstRealOrderWizardInvalidStateError,
  FirstRealOrderWizardSessionNotFoundError,
} from '../first-real-order-wizard.errors';
import {
  CreateFirstRealOrderWizardSessionInput,
  WizardPreviewOrderInput,
} from '../first-real-order-wizard.schemas';
import { FirstRealOrderSafetyService } from './first-real-order-safety.service';
import { AppConfigService } from '../../config/app-config.service';
import { RealOrderPilotSelectionService } from '../../real-order-pilot/services/real-order-pilot-selection.service';

@Injectable()
export class FirstRealOrderSessionService {
  constructor(
    private readonly config: AppConfigService,
    private readonly db: DatabaseService,
    private readonly selection: RealOrderPilotSelectionService,
    private readonly safety: FirstRealOrderSafetyService,
  ) {}

  async createSession(input: CreateFirstRealOrderWizardSessionInput) {
    this.safety.assertSingleOrder(1);
    if (input.allowedSkus.length > this.config.firstRealOrderWizardMaxItems) {
      throw new FirstRealOrderWizardBulkBlockedError();
    }
    const account = await this.db.integrationAccount.findUnique({ where: { id: input.accountId } });
    this.safety.assertAllowedAccount(account?.slug);
    this.safety.assertAllowedOrder(input.magazordOrderId);
    this.safety.assertAllowedSkus(input.allowedSkus);
    if (!account) throw new FirstRealOrderWizardInvalidStateError('Account not found');
    const session = await this.db.firstRealOrderWizardSession.create({
      data: {
        accountId: input.accountId,
        accountSlug: account.slug,
        magazordOrderId: input.magazordOrderId,
        allowedSkus: input.allowedSkus,
        status: 'WAITING_FOR_ORDER_SELECTION',
        mode: 'ASSISTED_DRY_RUN',
        warnings: input.notes ? { notes: input.notes } : undefined,
      },
    });
    return this.safety.sanitizeOutput({
      session: this.safety.sanitizeSession(session),
      nextSteps: ['preview-order', 'sku-mapping-checklist', 'prepare-local'],
    });
  }

  async getSession(sessionId: string) {
    return this.safety.sanitizeSession(await this.getRawSession(sessionId));
  }

  async getRawSession(sessionId: string) {
    const session = await this.db.firstRealOrderWizardSession.findUnique({
      where: { id: sessionId },
    });
    if (!session) throw new FirstRealOrderWizardSessionNotFoundError();
    return session;
  }

  async previewOrder(sessionId: string, input: WizardPreviewOrderInput) {
    const session = await this.getRawSession(sessionId);
    let preview: unknown;
    let detectedSkus: string[];
    if (input.source === 'READ_REAL_MAGAZORD') {
      const result = await this.selection.previewOrder(session.accountId, session.magazordOrderId);
      preview = result.preview;
      detectedSkus = this.safety.extractSkus(result.preview);
    } else {
      this.safety.assertSafeManualPayload(input.order);
      preview = this.safety.sanitizeOrderPreview(input.order);
      detectedSkus = this.safety.extractSkus(input.order);
    }
    this.safety.assertAllowedSkus(detectedSkus);
    const status =
      this.config.firstRealOrderWizardRequireSkuMapping && detectedSkus.length > 0
        ? 'WAITING_FOR_SKU_MAPPING'
        : 'ORDER_PREVIEWED';
    const updated = await this.db.firstRealOrderWizardSession.update({
      where: { id: session.id },
      data: {
        detectedSkus: toOptionalPrismaJson(detectedSkus),
        lastPreviewAt: new Date(),
        status,
      },
    });
    return this.safety.sanitizeOutput({
      session: this.safety.sanitizeSession(updated),
      preview,
      detectedSkus,
      nextRecommendedAction: 'Review SKU mapping checklist before prepare-local.',
    });
  }

  async updateSession(sessionId: string, data: Prisma.FirstRealOrderWizardSessionUpdateInput) {
    const updated = await this.db.firstRealOrderWizardSession.update({
      where: { id: sessionId },
      data,
    });
    return this.safety.sanitizeSession(updated);
  }
}
