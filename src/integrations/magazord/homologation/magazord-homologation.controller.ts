import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { z, ZodError } from 'zod';
import { ValidationDomainError } from '../../../common/errors/domain-errors';
import {
  MagazordHomologationDryRunSchema,
  MagazordRealWriteConfirmationSchema,
} from './magazord-homologation.schemas';
import { MagazordHomologationService } from './magazord-homologation.service';
import { MagazordRealWriteConfirmationRequiredError } from './magazord-homologation.errors';
import { MagazordRealSyncGuardService } from './magazord-real-sync-guard.service';

@Controller('admin/magazord/homologation')
export class MagazordHomologationController {
  constructor(
    private readonly homologation: MagazordHomologationService,
    private readonly guard: MagazordRealSyncGuardService,
  ) {}

  @Get(':accountId/status')
  status(@Param('accountId') accountId: string) {
    return this.homologation.getHomologationStatus(accountId);
  }

  @Get(':accountId/guard-check/:sku')
  guardCheck(@Param('accountId') accountId: string, @Param('sku') sku: string) {
    return this.guard.getGuardStatus(accountId, decodeURIComponent(sku));
  }

  @Post(':accountId/test-connection-real')
  testConnectionReal(@Param('accountId') accountId: string) {
    return this.homologation.validateRealConnection(accountId);
  }

  @Post(':accountId/catalog-paths/validate')
  validateCatalogPaths(@Param('accountId') accountId: string) {
    return this.homologation.validateCatalogPaths(accountId);
  }

  @Post(':accountId/products/:sku/dry-run-full')
  dryRunFull(
    @Param('accountId') accountId: string,
    @Param('sku') sku: string,
    @Body() body: unknown,
  ) {
    return this.homologation.dryRunFullCatalogPayload(
      accountId,
      decodeURIComponent(sku),
      parseInput(MagazordHomologationDryRunSchema, body),
    );
  }

  @Post(':accountId/products/:sku/sync-simple-real')
  syncSimpleReal(
    @Param('accountId') accountId: string,
    @Param('sku') sku: string,
    @Body() body: unknown,
  ) {
    return this.homologation.runRealSimpleProductSync(
      accountId,
      decodeURIComponent(sku),
      parseRealWriteInput(body),
    );
  }

  @Post(':accountId/products/:sku/price-real')
  priceReal(
    @Param('accountId') accountId: string,
    @Param('sku') sku: string,
    @Body() body: unknown,
  ) {
    return this.homologation.runRealPriceSync(
      accountId,
      decodeURIComponent(sku),
      parseRealWriteInput(body),
    );
  }

  @Post(':accountId/products/:sku/stock-real')
  stockReal(
    @Param('accountId') accountId: string,
    @Param('sku') sku: string,
    @Body() body: unknown,
  ) {
    return this.homologation.runRealStockSync(
      accountId,
      decodeURIComponent(sku),
      parseRealWriteInput(body),
    );
  }

  @Post(':accountId/products/:sku/images-real')
  imagesReal(
    @Param('accountId') accountId: string,
    @Param('sku') sku: string,
    @Body() body: unknown,
  ) {
    return this.homologation.runRealImageSync(
      accountId,
      decodeURIComponent(sku),
      parseRealWriteInput(body),
    );
  }

  @Post(':accountId/products/:sku/variations-real')
  variationsReal(
    @Param('accountId') accountId: string,
    @Param('sku') sku: string,
    @Body() body: unknown,
  ) {
    return this.homologation.runRealVariationSync(
      accountId,
      decodeURIComponent(sku),
      parseRealWriteInput(body),
    );
  }

  @Get(':accountId/products/:sku/report')
  report(@Param('accountId') accountId: string, @Param('sku') sku: string) {
    return this.homologation.generateHomologationReport(accountId, decodeURIComponent(sku));
  }
}

function parseRealWriteInput(value: unknown) {
  try {
    return MagazordRealWriteConfirmationSchema.parse(value);
  } catch (error) {
    if (error instanceof ZodError) {
      if (
        error.issues.some((issue) =>
          ['confirmRealMagazordWrite', 'confirmationPhrase'].includes(String(issue.path[0])),
        )
      ) {
        throw new MagazordRealWriteConfirmationRequiredError();
      }
      throw new ValidationDomainError('Invalid request payload', { issues: error.issues });
    }
    throw error;
  }
}

function parseInput<T>(schema: z.ZodType<T>, value: unknown): T {
  try {
    return schema.parse(value);
  } catch (error) {
    if (error instanceof ZodError) {
      throw new ValidationDomainError('Invalid request payload', { issues: error.issues });
    }
    throw error;
  }
}
