import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { z, ZodError } from 'zod';
import { ValidationDomainError } from '../common/errors/domain-errors';
import {
  IntegrationAccountPublicDto,
  IntegrationAccountReadiness,
} from '../domain/accounts/integration-account.dto';
import {
  CreateIntegrationAccountSchema,
  UpdateIntegrationAccountSchema,
} from '../domain/accounts/integration-account.schemas';
import { IntegrationAccountService } from '../domain/accounts/integration-account.service';

@Controller('admin/integration-accounts')
export class AdminIntegrationAccountsController {
  constructor(private readonly integrationAccountService: IntegrationAccountService) {}

  @Post()
  createAccount(@Body() body: unknown): Promise<IntegrationAccountPublicDto> {
    return this.integrationAccountService.createAccount(
      parseBody(CreateIntegrationAccountSchema, body),
    );
  }

  @Get()
  listAccounts(): Promise<IntegrationAccountPublicDto[]> {
    return this.integrationAccountService.listAccounts();
  }

  @Get(':id')
  getAccountById(@Param('id') id: string): Promise<IntegrationAccountPublicDto> {
    return this.integrationAccountService.getAccountById(id);
  }

  @Patch(':id')
  updateAccount(
    @Param('id') id: string,
    @Body() body: unknown,
  ): Promise<IntegrationAccountPublicDto> {
    return this.integrationAccountService.updateAccount(
      id,
      parseBody(UpdateIntegrationAccountSchema, body),
    );
  }

  @Post(':id/deactivate')
  deactivateAccount(@Param('id') id: string): Promise<IntegrationAccountPublicDto> {
    return this.integrationAccountService.deactivateAccount(id);
  }

  @Post(':id/reactivate')
  reactivateAccount(@Param('id') id: string): Promise<IntegrationAccountPublicDto> {
    return this.integrationAccountService.reactivateAccount(id);
  }

  @Get(':id/readiness')
  getReadiness(@Param('id') id: string): Promise<IntegrationAccountReadiness> {
    return this.integrationAccountService.validateAccountReadiness(id);
  }
}

function parseBody<T>(schema: z.ZodType<T>, body: unknown): T {
  try {
    return schema.parse(body);
  } catch (error) {
    if (error instanceof ZodError) {
      throw new ValidationDomainError('Invalid request body', { issues: error.issues });
    }

    throw error;
  }
}
