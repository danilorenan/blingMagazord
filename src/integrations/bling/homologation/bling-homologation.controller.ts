import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { ValidationDomainError } from '../../../common/errors/domain-errors';
import { BlingRealWriteConfirmationRequiredError } from './bling-homologation.errors';
import {
  BlingHomologationDryRunFullSchema,
  BlingHomologationGuardCheckQuerySchema,
  BlingRealInvoiceListPreviewSchema,
  BlingRealWriteConfirmationSchema,
} from './bling-homologation.schemas';
import { BlingHomologationService } from './bling-homologation.service';
import { REAL_BLING_WRITE_CONFIRMATION_PHRASE } from './bling-homologation.types';
import { BlingRealOperationGuardService } from './bling-real-operation-guard.service';

@Controller('admin/bling/homologation/:accountId')
export class BlingHomologationController {
  constructor(
    private readonly homologation: BlingHomologationService,
    private readonly guard: BlingRealOperationGuardService,
  ) {}

  @Get('status')
  status(@Param('accountId') accountId: string) {
    return this.homologation.getHomologationStatus(accountId);
  }

  @Get('guard-check')
  guardCheck(@Param('accountId') accountId: string, @Query() query: unknown) {
    const input = parseHomologationInput(BlingHomologationGuardCheckQuerySchema, query);
    return this.guard.getGuardStatus(accountId, input);
  }

  @Post('test-read-connection-real')
  testReadConnection(@Param('accountId') accountId: string) {
    return this.homologation.validateRealReadConnection(accountId);
  }

  @Post('orders/:magazordOrderId/dry-run-full')
  dryRunFull(
    @Param('accountId') accountId: string,
    @Param('magazordOrderId') magazordOrderId: string,
    @Body() body: unknown,
  ) {
    parseHomologationInput(BlingHomologationDryRunFullSchema, body ?? {});
    return this.homologation.dryRunOrderToBling(accountId, magazordOrderId);
  }

  @Post('orders/:magazordOrderId/sync-real')
  syncReal(
    @Param('accountId') accountId: string,
    @Param('magazordOrderId') magazordOrderId: string,
    @Body() body: unknown,
  ) {
    const rawBody = this.objectBody(body);
    if (
      rawBody.confirmRealBlingWrite !== true ||
      rawBody.confirmationPhrase !== REAL_BLING_WRITE_CONFIRMATION_PHRASE
    ) {
      throw new BlingRealWriteConfirmationRequiredError();
    }
    const input = parseHomologationInput(BlingRealWriteConfirmationSchema, {
      ...rawBody,
      magazordOrderId,
    });
    return this.homologation.runRealOrderSync(accountId, magazordOrderId, input);
  }

  @Post('invoices/:blingInvoiceId/read-real')
  readInvoiceReal(
    @Param('accountId') accountId: string,
    @Param('blingInvoiceId') blingInvoiceId: string,
  ) {
    return this.homologation.runRealInvoiceLookup(accountId, blingInvoiceId);
  }

  @Post('invoices/list-real-preview')
  listInvoicesRealPreview(@Param('accountId') accountId: string, @Body() body: unknown) {
    const input = parseHomologationInput(BlingRealInvoiceListPreviewSchema, body ?? {});
    return this.homologation.runRealInvoicesSafeList(accountId, input);
  }

  @Get('report')
  report(
    @Param('accountId') accountId: string,
    @Query('magazordOrderId') magazordOrderId?: string,
  ) {
    return this.homologation.generateBlingHomologationReport(accountId, magazordOrderId);
  }

  private objectBody(body: unknown): Record<string, unknown> {
    return body && typeof body === 'object' && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {};
  }
}

function parseHomologationInput<T extends z.ZodType>(schema: T, value: unknown): z.infer<T> {
  try {
    return schema.parse(value);
  } catch (error) {
    throw new ValidationDomainError('Invalid Bling homologation request', {
      issues: error instanceof z.ZodError ? error.issues.map((issue) => issue.path.join('.')) : [],
    });
  }
}
