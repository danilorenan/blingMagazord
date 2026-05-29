import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { DatabaseService } from '../../database/database.service';
import { OrderItemMappingService } from '../../domain/orders/order-item-mapping.service';
import { OrderMappingService } from '../../domain/orders/order-mapping.service';
import { OrderReadinessService } from '../../domain/orders/order-readiness.service';
import { OrderRoutingResolverService } from '../../domain/orders/order-routing-resolver.service';
import { RealOrderPilotSafetyService } from './real-order-pilot-safety.service';

@Injectable()
export class RealOrderPilotReadinessService {
  constructor(
    private readonly config: AppConfigService,
    private readonly db: DatabaseService,
    private readonly orders: OrderMappingService,
    private readonly items: OrderItemMappingService,
    private readonly readiness: OrderReadinessService,
    private readonly routing: OrderRoutingResolverService,
    private readonly safety: RealOrderPilotSafetyService,
  ) {}

  async getReadiness(accountId: string, magazordOrderId: string) {
    const account = await this.db.integrationAccount.findUnique({ where: { id: accountId } });
    this.safety.assertAllowedAccount(account?.slug);
    this.safety.assertAllowedOrder(magazordOrderId);
    const order = await this.orders.findByMagazordOrderId(accountId, magazordOrderId);
    if (!order) {
      return {
        orderExistsLocally: false,
        readyForDryRun: false,
        readyForRealExecution: false,
        blockers: ['ORDER_NOT_PREPARED_LOCALLY'],
        warnings: [],
        nextRecommendedAction: 'Run prepare-local with a manual payload or protected read first.',
      };
    }
    const [base, items, routingDecision] = await Promise.all([
      this.readiness.getOrderReadiness(accountId, magazordOrderId),
      this.items.listByOrder(order.id),
      this.routing.resolve({
        sourceMagazordAccountId: accountId,
        magazordOrderId,
        rawPayload: order.rawMagazordOrder,
      }),
    ]);
    const skus = items.map((item) => item.sku);
    this.safety.assertAllowedSkus(skus);
    const routingBlockers = this.routing.buildExecutionBlockers(routingDecision, accountId);
    const blockers = Array.from(
      new Set([
        ...base.blockers,
        ...routingBlockers,
        ...(items.length > this.config.realOrderPilotMaxItems ? ['ORDER_ITEM_LIMIT_EXCEEDED'] : []),
      ]),
    );
    return this.safety.sanitizeOutput({
      orderExistsLocally: true,
      orderMappingId: order.id,
      magazordOrderId,
      orderNotCanceled: order.status !== 'CANCELLED',
      hasItems: items.length > 0,
      itemCount: items.length,
      skus,
      eachSkuMapped: items.every((item) =>
        Boolean(item.productMappingId ?? item.variationMappingId),
      ),
      customerValid: base.hasCustomer,
      addressValid: base.hasValidAddress,
      totalsValid: base.hasTotals,
      hasBlingOrderId: Boolean(order.blingOrderId),
      readyForDryRun: blockers.length === 0,
      readyForRealExecution: blockers.length === 0 && !order.blingOrderId,
      routing: {
        routingRequired: routingDecision.routingRequired,
        routingStatus: routingDecision.status,
        sourceMagazordAccountId: routingDecision.sourceMagazordAccountId,
        targetBlingAccountId: routingDecision.targetBlingAccountId,
        targetBlingAccountSlug: routingDecision.targetBlingAccountSlug,
        matchedRules: routingDecision.matchedRules,
        routingBlockers,
        routingWarnings: routingDecision.warnings,
        confidence: routingDecision.confidence,
      },
      blockers,
      warnings: base.warnings,
      nextRecommendedAction:
        blockers.length === 0 ? 'Run dry-run-bling for this PilotRun.' : 'Fix blockers first.',
    });
  }
}
