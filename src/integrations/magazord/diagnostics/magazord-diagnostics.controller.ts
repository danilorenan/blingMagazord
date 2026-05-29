import { Controller, Get, Param, Post } from '@nestjs/common';
import { MagazordAuthStatus, MagazordConnectionTestResult } from '../auth/magazord-auth.types';
import { MagazordDiagnosticsService } from './magazord-diagnostics.service';

@Controller('admin/magazord/auth')
export class MagazordDiagnosticsController {
  constructor(private readonly diagnosticsService: MagazordDiagnosticsService) {}

  @Get(':accountId/status')
  getAuthStatus(@Param('accountId') accountId: string): Promise<MagazordAuthStatus> {
    return this.diagnosticsService.getAuthStatus(accountId);
  }

  @Post(':accountId/test-connection')
  testConnection(@Param('accountId') accountId: string): Promise<MagazordConnectionTestResult> {
    return this.diagnosticsService.testConnection(accountId);
  }
}
