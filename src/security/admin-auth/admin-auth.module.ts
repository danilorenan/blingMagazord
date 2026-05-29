import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { DatabaseModule } from '../../database/database.module';
import { AdminAuthAuditService } from './admin-auth-audit.service';
import { AdminAuthGuard } from './admin-auth.guard';
import { AdminAuthService } from './admin-auth.service';
import { AdminRateLimitService } from './admin-rate-limit.service';

@Module({
  imports: [DatabaseModule],
  providers: [
    AdminAuthService,
    AdminAuthAuditService,
    AdminRateLimitService,
    {
      provide: APP_GUARD,
      useClass: AdminAuthGuard,
    },
  ],
  exports: [AdminAuthService, AdminAuthAuditService, AdminRateLimitService],
})
export class AdminAuthModule {}
