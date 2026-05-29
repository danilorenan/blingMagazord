import { Controller, Get } from '@nestjs/common';
import {
  AdminService,
  DatabaseInfoResponse,
  HttpClientInfoResponse,
  SystemInfoResponse,
} from './admin.service';

@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('system-info')
  getSystemInfo(): SystemInfoResponse {
    return this.adminService.getSystemInfo();
  }

  @Get('database-info')
  async getDatabaseInfo(): Promise<DatabaseInfoResponse> {
    return this.adminService.getDatabaseInfo();
  }

  @Get('http-client-info')
  getHttpClientInfo(): HttpClientInfoResponse {
    return this.adminService.getHttpClientInfo();
  }
}
