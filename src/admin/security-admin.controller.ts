import { Controller, Get } from '@nestjs/common';
import { AdminScopes } from '../security/admin-auth/admin-auth.decorators';
import { AdminAuthService } from '../security/admin-auth/admin-auth.service';
import { AdminAuthStatus } from '../security/admin-auth/admin-auth.types';

@Controller('admin/security')
export class SecurityAdminController {
  constructor(private readonly adminAuthService: AdminAuthService) {}

  @Get('auth-status')
  @AdminScopes('security:read')
  getAuthStatus(): AdminAuthStatus {
    return this.adminAuthService.getAuthStatus();
  }
}
