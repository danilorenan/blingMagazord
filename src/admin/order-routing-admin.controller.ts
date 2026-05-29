import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import {
  OrderRoutingRuleAgainstOrderPreviewSchema,
  OrderRoutingRulesPreviewSchema,
} from '../domain/orders/order-routing.schemas';
import { OrderDepositSplitService } from '../domain/orders/order-deposit-split.service';
import { OrderRoutingResolverService } from '../domain/orders/order-routing-resolver.service';
import { AdminScopes } from '../security/admin-auth/admin-auth.decorators';

@Controller('admin/order-routing')
@AdminScopes('admin:read')
export class OrderRoutingAdminController {
  constructor(
    private readonly routing: OrderRoutingResolverService,
    private readonly split: OrderDepositSplitService,
  ) {}

  @Get('config-status')
  getConfigStatus() {
    return this.routing.getConfigStatus();
  }

  @Get('rules')
  listRules() {
    return this.routing.listRules();
  }

  @Post('rules/preview')
  @AdminScopes('admin:write')
  previewRules(@Body() body: unknown) {
    const againstOrder = OrderRoutingRuleAgainstOrderPreviewSchema.safeParse(body);
    if (againstOrder.success) {
      return this.routing.previewRuleAgainstOrder(againstOrder.data);
    }
    const input = OrderRoutingRulesPreviewSchema.parse(body);
    return this.routing.previewRules(input.rules);
  }

  @Get(':sourceAccountId/magazord-orders/:magazordOrderId/resolve')
  resolve(
    @Param('sourceAccountId') sourceAccountId: string,
    @Param('magazordOrderId') magazordOrderId: string,
  ) {
    return this.routing.resolve({
      sourceMagazordAccountId: sourceAccountId,
      magazordOrderId,
    });
  }

  @Get(':sourceAccountId/magazord-orders/:magazordOrderId/split-preview')
  splitPreview(
    @Param('sourceAccountId') sourceAccountId: string,
    @Param('magazordOrderId') magazordOrderId: string,
  ) {
    return this.split.preview(sourceAccountId, magazordOrderId);
  }
}
