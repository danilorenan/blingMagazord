import { Injectable } from '@nestjs/common';
import { OrderSubMapping, OrderSubMappingStatus, Prisma } from '@prisma/client';
import { maskSensitiveData } from '../../common/utils/mask-sensitive-data';
import { DatabaseService } from '../../database/database.service';
import { toOptionalPrismaJson } from '../../database/prisma-json';

export const ORDER_SUB_MAPPING_STATUSES = [
  'PENDING',
  'READY',
  'BLOCKED',
  'IMPORTED_TO_BLING',
  'LINKED_AFTER_PROVIDER_SUCCESS',
  'ERROR',
  'CANCELED_MANUALLY',
] as const satisfies readonly OrderSubMappingStatus[];

export interface OrderSubMappingIdentityInput {
  sourceMagazordAccountId: string;
  sourceMagazordOrderId: string;
  depositId: string;
  targetBlingAccountId?: string;
  targetBlingAccountSlug?: string;
}

export interface OrderSubMappingPreviewInput extends OrderSubMappingIdentityInput {
  depositName?: string;
  totalProdutos?: number;
  totalFrete?: number;
  totalVenda?: number;
  itemSkus?: string[];
  itemCount?: number;
  rawSplitPreview?: unknown;
}

export interface CreateOrderSubMappingDraftsInput {
  sourceMagazordAccountId: string;
  magazordOrderId: string;
  splitPreview: unknown;
  force?: boolean;
}

@Injectable()
export class OrderSubMappingService {
  constructor(private readonly database: DatabaseService) {}

  buildNumeroLoja(magazordOrderId: string, depositId: string): string {
    return `MAGAZORD-${magazordOrderId}-DEP${depositId}`;
  }

  buildSuborderIdentity(input: OrderSubMappingIdentityInput) {
    return {
      sourceMagazordAccountId: input.sourceMagazordAccountId,
      sourceMagazordOrderId: input.sourceMagazordOrderId,
      depositId: input.depositId,
      targetBlingAccountId: input.targetBlingAccountId,
      targetBlingAccountSlug: input.targetBlingAccountSlug ?? 'TARGET_NOT_RESOLVED',
      numeroLoja: this.buildNumeroLoja(input.sourceMagazordOrderId, input.depositId),
      idempotencyKey: this.buildIdempotencyKey(input),
    };
  }

  buildIdempotencyKey(input: OrderSubMappingIdentityInput): string {
    return [
      'ORDER_SUB',
      input.sourceMagazordAccountId,
      input.sourceMagazordOrderId,
      input.depositId,
      input.targetBlingAccountId ?? input.targetBlingAccountSlug ?? 'TARGET_NOT_RESOLVED',
    ].join(':');
  }

  async findByIdentity(input: OrderSubMappingIdentityInput): Promise<OrderSubMapping | null> {
    const targetSlug = input.targetBlingAccountSlug ?? 'TARGET_NOT_RESOLVED';
    return this.database.orderSubMapping.findFirst({
      where: {
        sourceMagazordAccountId: input.sourceMagazordAccountId,
        magazordOrderId: input.sourceMagazordOrderId,
        depositId: input.depositId,
        targetBlingAccountSlug: targetSlug,
      },
    });
  }

  async findById(id: string): Promise<OrderSubMapping | null> {
    return this.database.orderSubMapping.findUnique({ where: { id } });
  }

  async findByNumeroLoja(
    targetBlingAccountSlug: string,
    numeroLoja: string,
  ): Promise<OrderSubMapping | null> {
    return this.database.orderSubMapping.findUnique({
      where: {
        targetBlingAccountSlug_numeroLoja: {
          targetBlingAccountSlug,
          numeroLoja,
        },
      },
    });
  }

  async listBySourceOrder(
    sourceMagazordAccountId: string,
    magazordOrderId: string,
  ): Promise<OrderSubMapping[]> {
    return this.database.orderSubMapping.findMany({
      where: { sourceMagazordAccountId, magazordOrderId },
      orderBy: [{ depositId: 'asc' }, { updatedAt: 'desc' }],
    });
  }

  previewFromSplitGroup(input: OrderSubMappingPreviewInput, existing?: OrderSubMapping | null) {
    const identity = this.buildSuborderIdentity(input);
    return maskSensitiveData({
      ...identity,
      status: existing?.status ?? 'PENDING',
      existingOrderSubMapping: Boolean(existing),
      localSubMappingId: existing?.id,
      localSubMappingStatus: existing?.status,
      existingBlingOrderId: existing?.blingOrderId,
      idempotencyStatus: this.toIdempotencyStatus(existing),
      wouldCreateLocalSubMapping: !existing,
      wouldUseNumeroLoja: identity.numeroLoja,
      itemSkus: input.itemSkus ?? [],
      itemCount: input.itemCount ?? input.itemSkus?.length ?? 0,
      totalProdutos: input.totalProdutos,
      totalFrete: input.totalFrete,
      totalVenda: input.totalVenda,
      rawSplitPreview: maskSensitiveData(input.rawSplitPreview),
    });
  }

  planDraftsFromSplitPreview(input: {
    sourceMagazordAccountId: string;
    magazordOrderId: string;
    splitPreview: unknown;
  }): unknown {
    const groups = readArray(readPath(input.splitPreview, ['orderSplitPreview', 'groups']));
    const plannedSubMappings = groups.map((group) => this.toPlannedDraft(input, group));
    return maskSensitiveData({
      sourceAccountId: input.sourceMagazordAccountId,
      sourceMagazordAccountId: input.sourceMagazordAccountId,
      magazordOrderId: input.magazordOrderId,
      splitSummary: {
        splitRequired: readPath(input.splitPreview, ['orderSplitPreview', 'splitRequired']),
        itemCount: readPath(input.splitPreview, ['orderSplitPreview', 'itemCount']),
        distinctDeposits: readPath(input.splitPreview, ['orderSplitPreview', 'distinctDeposits']),
        modelReadiness: readPath(input.splitPreview, ['orderSplitPreview', 'modelReadiness']),
      },
      plannedSubMappings,
      writesPerformed: false,
    });
  }

  async createDraftsFromSplitPreview(input: CreateOrderSubMappingDraftsInput): Promise<unknown> {
    const plan = this.planDraftsFromSplitPreview(input) as { plannedSubMappings: PlannedDraft[] };
    const results = await this.database.$transaction(async (tx) => {
      const output: DraftCreateResult[] = [];
      for (const draft of plan.plannedSubMappings) {
        const existing = await tx.orderSubMapping.findFirst({
          where: {
            sourceMagazordAccountId: input.sourceMagazordAccountId,
            magazordOrderId: input.magazordOrderId,
            depositId: draft.depositId,
            targetBlingAccountSlug: draft.targetBlingAccountSlug,
          },
        });
        if (existing && !input.force) {
          output.push({
            action: 'SKIPPED',
            reason: 'LOCAL_SUBORDER_MAPPING_EXISTS',
            subMapping: this.toReadDto(existing),
          });
          continue;
        }
        if (existing && input.force) {
          const updated = await tx.orderSubMapping.update({
            where: { id: existing.id },
            data: this.toDraftPersistence(draft),
          });
          output.push({ action: 'UPDATED', subMapping: this.toReadDto(updated) });
          continue;
        }
        const created = await tx.orderSubMapping.create({
          data: {
            sourceMagazordAccountId: input.sourceMagazordAccountId,
            magazordOrderId: input.magazordOrderId,
            ...this.toDraftPersistence(draft),
          },
        });
        output.push({ action: 'CREATED', subMapping: this.toReadDto(created) });
      }
      return output;
    });

    return maskSensitiveData({
      sourceAccountId: input.sourceMagazordAccountId,
      sourceMagazordAccountId: input.sourceMagazordAccountId,
      magazordOrderId: input.magazordOrderId,
      createdCount: results.filter((result) => result.action === 'CREATED').length,
      updatedCount: results.filter((result) => result.action === 'UPDATED').length,
      skippedCount: results.filter((result) => result.action === 'SKIPPED').length,
      blockedCount: results.filter((result) => isResultStatus(result, 'BLOCKED')).length,
      subMappings: results,
      writesPerformed: results.some(
        (result) => result.action === 'CREATED' || result.action === 'UPDATED',
      ),
      providerWritesPerformed: false,
      nextRecommendedAction:
        'Review local OrderSubMapping drafts. Real suborder execution remains disabled.',
    });
  }

  toReadDto(mapping: OrderSubMapping): unknown {
    return maskSensitiveData({
      id: mapping.id,
      sourceMagazordAccountId: mapping.sourceMagazordAccountId,
      targetBlingAccountId: mapping.targetBlingAccountId,
      targetBlingAccountSlug: mapping.targetBlingAccountSlug,
      magazordOrderId: mapping.magazordOrderId,
      magazordOrderNumber: mapping.magazordOrderNumber,
      depositId: mapping.depositId,
      depositName: mapping.depositName,
      numeroLoja: mapping.numeroLoja,
      blingOrderId: mapping.blingOrderId,
      blingOrderNumber: mapping.blingOrderNumber,
      status: mapping.status,
      totalProdutos: decimalToNumber(mapping.totalProdutos),
      totalFrete: decimalToNumber(mapping.totalFrete),
      totalVenda: decimalToNumber(mapping.totalVenda),
      itemSkus: mapping.itemSkus,
      itemCount: mapping.itemCount,
      lastSyncedAt: mapping.lastSyncedAt,
      createdAt: mapping.createdAt,
      updatedAt: mapping.updatedAt,
    });
  }

  private toIdempotencyStatus(existing?: OrderSubMapping | null): string {
    if (!existing) return 'NEW';
    if (
      existing.status === 'IMPORTED_TO_BLING' ||
      existing.status === 'LINKED_AFTER_PROVIDER_SUCCESS' ||
      existing.blingOrderId
    ) {
      return 'LOCAL_SUBORDER_ALREADY_IMPORTED';
    }
    return 'LOCAL_SUBORDER_MAPPING_EXISTS';
  }

  private toPlannedDraft(
    input: { sourceMagazordAccountId: string; magazordOrderId: string },
    group: Record<string, unknown>,
  ): PlannedDraft {
    const depositId = stringValue(group.depositId) || 'UNKNOWN';
    const targetSlug =
      stringValue(group.targetBlingAccountSlug) || `UNRESOLVED-DEPOSIT-${depositId}`;
    const targetId = optionalString(group.targetBlingAccountId);
    const blockers = readStringArray(group.blockers);
    const routingStatus = stringValue(group.routingStatus);
    const statusPlanned: OrderSubMappingStatus =
      routingStatus === 'RESOLVED' && targetId && blockers.every(isExecutionOnlyBlocker)
        ? 'READY'
        : 'BLOCKED';
    const identity = this.buildSuborderIdentity({
      sourceMagazordAccountId: input.sourceMagazordAccountId,
      sourceMagazordOrderId: input.magazordOrderId,
      depositId,
      targetBlingAccountId: targetId,
      targetBlingAccountSlug: targetSlug,
    });
    return {
      depositId,
      depositName: optionalString(group.depositName),
      targetBlingAccountSlug: targetSlug,
      targetBlingAccountId: targetId,
      numeroLoja: identity.numeroLoja,
      idempotencyKey: identity.idempotencyKey,
      statusPlanned,
      itemSkus: readStringArray(group.skus),
      itemCount: numberValue(group.itemCount),
      totalProdutos: optionalNumber(group.totalProdutos),
      totalFrete: optionalNumber(group.freteEstimado),
      totalVenda: optionalNumber(group.totalVendaEstimado),
      wouldCreate: true,
      wouldUpdate: false,
      wouldSkip: false,
      blockers: statusPlanned === 'READY' ? [] : blockers,
      warnings: readStringArray(group.warnings),
      rawSplitPreview: group,
    };
  }

  private toDraftPersistence(draft: PlannedDraft) {
    return {
      targetBlingAccountId: draft.targetBlingAccountId,
      targetBlingAccountSlug: draft.targetBlingAccountSlug,
      depositId: draft.depositId,
      depositName: draft.depositName,
      numeroLoja: draft.numeroLoja,
      status: draft.statusPlanned,
      totalProdutos:
        draft.totalProdutos === undefined ? undefined : new Prisma.Decimal(draft.totalProdutos),
      totalFrete: draft.totalFrete === undefined ? undefined : new Prisma.Decimal(draft.totalFrete),
      totalVenda: draft.totalVenda === undefined ? undefined : new Prisma.Decimal(draft.totalVenda),
      itemSkus: toOptionalPrismaJson(draft.itemSkus),
      itemCount: draft.itemCount,
      rawSplitPreview: toOptionalPrismaJson(
        maskSensitiveData({
          ...toRecord(draft.rawSplitPreview),
          plannedStatus: draft.statusPlanned,
          plannedBlockers: draft.blockers,
          plannedWarnings: draft.warnings,
        }),
      ),
    };
  }
}

interface PlannedDraft {
  depositId: string;
  depositName?: string;
  targetBlingAccountSlug: string;
  targetBlingAccountId?: string;
  numeroLoja: string;
  idempotencyKey: string;
  statusPlanned: OrderSubMappingStatus;
  itemSkus: string[];
  itemCount: number;
  totalProdutos?: number;
  totalFrete?: number;
  totalVenda?: number;
  wouldCreate: boolean;
  wouldUpdate: boolean;
  wouldSkip: boolean;
  blockers: string[];
  warnings: string[];
  rawSplitPreview: unknown;
}

interface DraftCreateResult {
  action: 'CREATED' | 'UPDATED' | 'SKIPPED';
  reason?: string;
  subMapping: unknown;
}

function decimalToNumber(value: Prisma.Decimal | null): number | null {
  return value ? Number(value) : null;
}

function readPath(source: unknown, path: string[]): unknown {
  return path.reduce<unknown>((current, key) => {
    if (!current || typeof current !== 'object' || Array.isArray(current)) return undefined;
    return (current as Record<string, unknown>)[key];
  }, source);
}

function readArray(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? value.filter(
        (item): item is Record<string, unknown> =>
          Boolean(item) && typeof item === 'object' && !Array.isArray(item),
      )
    : [];
}

function stringValue(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
}

function optionalString(value: unknown): string | undefined {
  const valueString = stringValue(value);
  return valueString.length > 0 ? valueString : undefined;
}

function optionalNumber(value: unknown): number | undefined {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function numberValue(value: unknown): number {
  return optionalNumber(value) ?? 0;
}

function readStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map(stringValue).filter(Boolean) : [];
}

function isExecutionOnlyBlocker(blocker: string): boolean {
  return blocker === 'MULTI_DEPOSIT_SUBORDER_EXECUTION_NOT_IMPLEMENTED';
}

function isResultStatus(result: DraftCreateResult, status: OrderSubMappingStatus): boolean {
  if (
    !result.subMapping ||
    typeof result.subMapping !== 'object' ||
    Array.isArray(result.subMapping)
  ) {
    return false;
  }
  return (result.subMapping as Record<string, unknown>).status === status;
}

function toRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
