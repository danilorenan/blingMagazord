import { Controller, Get, Param } from '@nestjs/common';
import { BlingContactDiagnosticsService } from '../integrations/bling/contacts/bling-contact-diagnostics.service';
import { AdminScopes } from '../security/admin-auth/admin-auth.decorators';

@Controller('admin/bling/contacts')
@AdminScopes('admin:read')
export class BlingContactsAdminController {
  constructor(private readonly diagnostics: BlingContactDiagnosticsService) {}

  @Get(':accountId/by-document/:document')
  findByDocument(@Param('accountId') accountId: string, @Param('document') document: string) {
    return this.diagnostics.findByDocument(accountId, decodeURIComponent(document));
  }
}
