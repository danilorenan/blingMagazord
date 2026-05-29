import { BadRequestException, Body, Controller, Get, Param, Post } from '@nestjs/common';
import { z } from 'zod';
import { OrderDepositSplitService } from '../domain/orders/order-deposit-split.service';
import { ExecuteOneSuborderRealRequestSchema } from '../domain/orders/order-suborder-real-execution.schemas';
import { OrderSubMappingService } from '../domain/orders/order-sub-mapping.service';
import { OrderSuborderReadinessService } from '../domain/orders/order-suborder-readiness.service';
import { AdminScopes } from '../security/admin-auth/admin-auth.decorators';

const CONFIRM_LOCAL_DRAFT_CREATION = 'I_UNDERSTAND_THIS_ONLY_CREATES_LOCAL_ORDER_SUBMAPPING_DRAFTS';

const CreateDraftsSchema = z.object({
  confirmLocalDraftCreation: z.literal(true),
  confirmationPhrase: z.literal(CONFIRM_LOCAL_DRAFT_CREATION),
  force: z.boolean().optional().default(false),
});

@Controller('admin/order-sub-mappings')
@AdminScopes('admin:read')
export class OrderSubMappingsAdminController {
  constructor(
    private readonly orderSubMappings: OrderSubMappingService,
    private readonly split: OrderDepositSplitService,
    private readonly suborderReadiness: OrderSuborderReadinessService,
  ) {}

  @Get(':sourceAccountId/magazord-orders/:magazordOrderId')
  async listBySourceOrder(
    @Param('sourceAccountId') sourceAccountId: string,
    @Param('magazordOrderId') magazordOrderId: string,
  ) {
    const subMappings = await this.orderSubMappings.listBySourceOrder(
      sourceAccountId,
      magazordOrderId,
    );
    return {
      sourceAccountId,
      magazordOrderId,
      count: subMappings.length,
      subMappings: subMappings.map((mapping) => this.orderSubMappings.toReadDto(mapping)),
      writesPerformed: false,
    };
  }

  @Get(':sourceAccountId/magazord-orders/:magazordOrderId/draft-preview')
  async draftPreview(
    @Param('sourceAccountId') sourceAccountId: string,
    @Param('magazordOrderId') magazordOrderId: string,
  ): Promise<unknown> {
    const splitPreview = await this.split.preview(sourceAccountId, magazordOrderId);
    return this.orderSubMappings.planDraftsFromSplitPreview({
      sourceMagazordAccountId: sourceAccountId,
      magazordOrderId,
      splitPreview,
    });
  }

  @Get(':sourceAccountId/magazord-orders/:magazordOrderId/readiness')
  async orderReadiness(
    @Param('sourceAccountId') sourceAccountId: string,
    @Param('magazordOrderId') magazordOrderId: string,
  ): Promise<unknown> {
    return this.suborderReadiness.getBatchReadiness(sourceAccountId, magazordOrderId);
  }

  @Get(':sourceAccountId/magazord-orders/:magazordOrderId/suborders/:orderSubMappingId/readiness')
  async suborderReadinessById(
    @Param('sourceAccountId') sourceAccountId: string,
    @Param('magazordOrderId') magazordOrderId: string,
    @Param('orderSubMappingId') orderSubMappingId: string,
  ): Promise<unknown> {
    return this.suborderReadiness.getSuborderReadiness(
      sourceAccountId,
      magazordOrderId,
      orderSubMappingId,
    );
  }

  @Get(
    ':sourceAccountId/magazord-orders/:magazordOrderId/suborders/:orderSubMappingId/bling-payload-debug',
  )
  async suborderBlingPayloadDebug(
    @Param('sourceAccountId') sourceAccountId: string,
    @Param('magazordOrderId') magazordOrderId: string,
    @Param('orderSubMappingId') orderSubMappingId: string,
  ): Promise<unknown> {
    return this.suborderReadiness.debugSuborderBlingPayload(
      sourceAccountId,
      magazordOrderId,
      orderSubMappingId,
    );
  }

  @Get(
    ':sourceAccountId/magazord-orders/:magazordOrderId/suborders/:orderSubMappingId/execution-preview',
  )
  async suborderExecutionPreview(
    @Param('sourceAccountId') sourceAccountId: string,
    @Param('magazordOrderId') magazordOrderId: string,
    @Param('orderSubMappingId') orderSubMappingId: string,
  ): Promise<unknown> {
    return this.suborderReadiness.getExecutionPreview(
      sourceAccountId,
      magazordOrderId,
      orderSubMappingId,
    );
  }

  @Post(
    ':sourceAccountId/magazord-orders/:magazordOrderId/suborders/:orderSubMappingId/execute-one-suborder-real',
  )
  @AdminScopes('admin:write')
  async executeOneSuborderRealBlocked(
    @Param('sourceAccountId') sourceAccountId: string,
    @Param('magazordOrderId') magazordOrderId: string,
    @Param('orderSubMappingId') orderSubMappingId: string,
    @Body() body: unknown,
  ): Promise<unknown> {
    const parsed = ExecuteOneSuborderRealRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'SUBORDER_REAL_EXECUTION_CONFIRMATION_REQUIRED',
        message: 'Future suborder real execution requires explicit confirmations.',
      });
    }
    return this.suborderReadiness.blockedExecuteOneSuborderReal(
      sourceAccountId,
      magazordOrderId,
      orderSubMappingId,
    );
  }

  @Post(':sourceAccountId/magazord-orders/:magazordOrderId/create-drafts-from-split')
  @AdminScopes('admin:write')
  async createDraftsFromSplit(
    @Param('sourceAccountId') sourceAccountId: string,
    @Param('magazordOrderId') magazordOrderId: string,
    @Body() body: unknown,
  ): Promise<unknown> {
    const parsed = CreateDraftsSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'ORDER_SUBMAPPING_DRAFT_CONFIRMATION_REQUIRED',
        message: 'Local OrderSubMapping draft creation requires explicit confirmation.',
      });
    }
    const splitPreview = await this.split.preview(sourceAccountId, magazordOrderId);
    return this.orderSubMappings.createDraftsFromSplitPreview({
      sourceMagazordAccountId: sourceAccountId,
      magazordOrderId,
      splitPreview,
      force: parsed.data.force,
    });
  }
}
