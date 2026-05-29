import { Controller, Get, Param, Query } from '@nestjs/common';
import { z, ZodError } from 'zod';
import { ValidationDomainError } from '../common/errors/domain-errors';
import { MagazordDepositDiscoveryService } from '../domain/products/magazord-deposit-discovery.service';

const DepositDebugQuerySchema = z.object({
  orderId: z.string().trim().min(1).optional(),
});

const DepositPathProbeQuerySchema = z.object({
  productId: z.string().trim().min(1).optional(),
  variationId: z.string().trim().min(1).optional(),
  sku: z.string().trim().min(1).optional(),
  codigoPai: z.string().trim().min(1).optional(),
});

@Controller('admin/magazord/catalog')
export class MagazordCatalogDepositDebugAdminController {
  constructor(private readonly discovery: MagazordDepositDiscoveryService) {}

  @Get(':accountId/deposit-path-probe')
  depositPathProbe(@Param('accountId') accountId: string, @Query() query: unknown) {
    const parsed = parseInput(DepositPathProbeQuerySchema, query);
    return this.discovery.probeDepositPaths(accountId, parsed);
  }

  @Get(':accountId/products/:productId/deposit-debug')
  productDepositDebug(
    @Param('accountId') accountId: string,
    @Param('productId') productId: string,
    @Query() query: unknown,
  ) {
    const parsed = parseInput(DepositDebugQuerySchema, query);
    return this.discovery.debugProductDeposit(accountId, productId, parsed.orderId);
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
