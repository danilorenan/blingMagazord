import { Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ZodError } from 'zod';
import { ValidationDomainError } from '../../../common/errors/domain-errors';
import { SkipAdminAuth } from '../../../security/admin-auth/admin-auth.decorators';
import { BlingAuthService } from './bling-auth.service';
import { BlingOAuthCallbackQuerySchema } from './bling-auth.schemas';
import {
  BlingAuthorizationUrlResult,
  BlingAuthStatus,
  BlingOAuthCallbackResult,
  BlingRefreshResult,
} from './bling-auth.types';

@Controller('admin/bling')
export class BlingAuthController {
  constructor(private readonly blingAuthService: BlingAuthService) {}

  @Get('auth/:accountId/authorize-url')
  buildAuthorizationUrl(
    @Param('accountId') accountId: string,
  ): Promise<BlingAuthorizationUrlResult> {
    return this.blingAuthService.buildAuthorizationUrl(accountId);
  }

  @Get('oauth/callback')
  @SkipAdminAuth()
  handleOAuthCallback(@Query() query: unknown): Promise<BlingOAuthCallbackResult> {
    try {
      return this.blingAuthService.handleOAuthCallback(BlingOAuthCallbackQuerySchema.parse(query));
    } catch (error) {
      if (error instanceof ZodError) {
        throw new ValidationDomainError('Invalid Bling OAuth callback query', {
          issues: error.issues,
        });
      }
      throw error;
    }
  }

  @Post('auth/:accountId/refresh-token')
  refreshAccessToken(@Param('accountId') accountId: string): Promise<BlingRefreshResult> {
    return this.blingAuthService.refreshAccessToken(accountId);
  }

  @Get('auth/:accountId/status')
  getStatus(@Param('accountId') accountId: string): Promise<BlingAuthStatus> {
    return this.blingAuthService.getAuthStatus(accountId);
  }

  @Post('auth/:accountId/disconnect')
  disconnect(@Param('accountId') accountId: string): Promise<BlingAuthStatus> {
    return this.blingAuthService.disconnect(accountId);
  }
}
