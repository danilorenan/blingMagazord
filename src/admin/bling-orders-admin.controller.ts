import { Controller, Get, Param } from '@nestjs/common';
import { BlingOrderDiagnosticsService } from '../integrations/bling/orders/bling-order-diagnostics.service';
import { AdminScopes } from '../security/admin-auth/admin-auth.decorators';

@Controller('admin/bling/orders')
@AdminScopes('admin:read')
export class BlingOrdersAdminController {
  constructor(private readonly diagnostics: BlingOrderDiagnosticsService) {}

  @Get(':accountId/by-numero-loja/:numeroLoja')
  findByNumeroLoja(@Param('accountId') accountId: string, @Param('numeroLoja') numeroLoja: string) {
    return this.diagnostics.findByNumeroLoja(accountId, decodeURIComponent(numeroLoja));
  }

  @Get(':accountId/by-id/:blingOrderId')
  findById(@Param('accountId') accountId: string, @Param('blingOrderId') blingOrderId: string) {
    return this.diagnostics.findById(accountId, decodeURIComponent(blingOrderId));
  }
}
