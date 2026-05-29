import { Injectable } from '@nestjs/common';
import { maskSensitiveData } from '../../common/utils/mask-sensitive-data';
import { OrderMappingService } from './order-mapping.service';
import { OrderRoutingResolverService } from './order-routing-resolver.service';
import { OrderSubMappingService } from './order-sub-mapping.service';

const MISSING_DEPOSIT_ID = 'MISSING_DEPOSIT';
const OFFICIAL_DEPOSIT_NAMES: Record<string, string> = {
  '251': 'CAME KIDS',
  '250': 'DETERMINE',
  '249': 'MIMAR E AMAR',
};
const SUBORDER_EXECUTION_IMPLEMENTED = false;

@Injectable()
export class OrderDepositSplitService {
  constructor(
    private readonly orders: OrderMappingService,
    private readonly routing: OrderRoutingResolverService,
    private readonly subMappings: OrderSubMappingService,
  ) {}

  async preview(sourceMagazordAccountId: string, magazordOrderId: string): Promise<unknown> {
    const mapping = await this.orders.getByMagazordOrderId(
      sourceMagazordAccountId,
      magazordOrderId,
    );
    return this.previewFromRaw({
      sourceMagazordAccountId,
      magazordOrderId,
      rawPayload: mapping.rawMagazordOrder ?? {},
    });
  }

  async previewFromRaw(input: {
    sourceMagazordAccountId: string;
    magazordOrderId: string;
    rawPayload: unknown;
  }): Promise<unknown> {
    const items = collectOrderItems(input.rawPayload);
    const financials = readOrderFinancials(input.rawPayload);
    const itemCount = items.length;
    const groups = groupByDeposit(items);
    const distinctDeposits = groups.map((group) => group.depositId);
    const splitRequired = groups.length > 1;
    const freightAllocation = allocateFreight(groups, financials.orderFreight);
    const discountAllocation = allocateDiscount(groups, financials.orderDiscount);
    const groupPreviews = await Promise.all(
      groups.map(async (group) => {
        const rawPayload = buildGroupedRawPayload(input.rawPayload, group.items);
        const decision =
          group.depositId === MISSING_DEPOSIT_ID
            ? undefined
            : await this.routing.resolve({
                sourceMagazordAccountId: input.sourceMagazordAccountId,
                magazordOrderId: input.magazordOrderId,
                rawPayload,
              });
        const freight = freightAllocation.get(group.depositId) ?? 0;
        const discount = discountAllocation.get(group.depositId) ?? 0;
        const blockers = groupBlockers(group, decision?.blockers ?? []);
        const warnings = groupWarnings(group, decision?.warnings ?? [], splitRequired);
        const identity = this.subMappings.buildSuborderIdentity({
          sourceMagazordAccountId: input.sourceMagazordAccountId,
          sourceMagazordOrderId: input.magazordOrderId,
          depositId: group.depositId,
          targetBlingAccountId: decision?.targetBlingAccountId,
          targetBlingAccountSlug: decision?.targetBlingAccountSlug,
        });
        const existingSubMapping = await this.findExistingSubMappingSafe({
          sourceMagazordAccountId: input.sourceMagazordAccountId,
          sourceMagazordOrderId: input.magazordOrderId,
          depositId: group.depositId,
          targetBlingAccountId: decision?.targetBlingAccountId,
          targetBlingAccountSlug: decision?.targetBlingAccountSlug,
        });
        const numeroLojaSuggested = identity.numeroLoja;
        const idempotencyBlockers = suborderIdempotencyBlockers(blockers, decision);
        const suborderPreview = this.subMappings.previewFromSplitGroup(
          {
            sourceMagazordAccountId: input.sourceMagazordAccountId,
            sourceMagazordOrderId: input.magazordOrderId,
            depositId: group.depositId,
            depositName: group.depositName,
            targetBlingAccountId: decision?.targetBlingAccountId,
            targetBlingAccountSlug: decision?.targetBlingAccountSlug,
            totalProdutos: roundMoney(group.totalProdutos),
            totalFrete: roundMoney(freight),
            totalVenda: roundMoney(group.totalProdutos + freight - discount),
            itemSkus: unique(group.items.map((item) => item.sku).filter(Boolean)),
            itemCount: group.items.length,
          },
          existingSubMapping.mapping,
        ) as Record<string, unknown>;
        const previewIdempotencyStatus = suborderPreview.idempotencyStatus;
        const idempotencyStatus =
          idempotencyBlockers.length > 0
            ? 'BLOCKED'
            : typeof previewIdempotencyStatus === 'string'
              ? previewIdempotencyStatus
              : 'NEW';
        return {
          depositId: group.depositId === MISSING_DEPOSIT_ID ? null : group.depositId,
          depositName: group.depositName,
          merchantName: OFFICIAL_DEPOSIT_NAMES[group.depositId],
          targetBlingAccountSlug: decision?.targetBlingAccountSlug,
          targetBlingAccountId: decision?.targetBlingAccountId,
          routingStatus: toGroupRoutingStatus(group, decision),
          itemCount: group.items.length,
          skus: unique(group.items.map((item) => item.sku).filter(Boolean)),
          items: group.items.map(toItemPreview),
          totalProdutos: roundMoney(group.totalProdutos),
          freteEstimado: roundMoney(freight),
          freightAllocationMethod: group.freightMethod ?? financials.freightMethod,
          discountEstimated: roundMoney(discount),
          totalVendaEstimado: roundMoney(group.totalProdutos + freight - discount),
          paymentPreview: {
            status: splitRequired ? 'REQUIRES_REVIEW' : 'SINGLE_GROUP_PREVIEW',
            warning: splitRequired ? 'PAYMENT_SPLIT_POLICY_REQUIRES_REVIEW' : undefined,
          },
          numeroLojaSuggested,
          idempotencyPreview: {
            idempotencyKey: identity.idempotencyKey,
            sourceMagazordOrderId: input.magazordOrderId,
            sourceMagazordAccountId: input.sourceMagazordAccountId,
            depositId: group.depositId,
            targetBlingAccountSlug: decision?.targetBlingAccountSlug,
            targetBlingAccountId: decision?.targetBlingAccountId,
            numeroLojaSuggested,
            uniqueIdentity: {
              sourceMagazordAccountId: input.sourceMagazordAccountId,
              sourceMagazordOrderId: input.magazordOrderId,
              depositId: group.depositId,
              targetBlingAccountSlug: identity.targetBlingAccountSlug,
            },
            existingOrderSubMapping: existingSubMapping.available
              ? Boolean(existingSubMapping.mapping)
              : 'LOOKUP_UNAVAILABLE',
            existingLocalMapping: existingSubMapping.available
              ? Boolean(existingSubMapping.mapping)
              : 'LOOKUP_UNAVAILABLE',
            localSubMappingId: existingSubMapping.mapping?.id,
            localSubMappingStatus: existingSubMapping.mapping?.status,
            existingBlingOrderId: existingSubMapping.mapping?.blingOrderId,
            existingBlingLookupRecommended: true,
            wouldCreateNewSuborderMapping:
              idempotencyBlockers.length === 0 && !existingSubMapping.mapping,
            wouldCreateLocalSubMapping:
              idempotencyBlockers.length === 0 && !existingSubMapping.mapping,
            wouldLinkExistingProviderOrder: false,
            idempotencyStatus,
            idempotencyBlockers,
            warnings: existingSubMapping.available
              ? ['SUBORDER_EXECUTION_NOT_IMPLEMENTED']
              : ['ORDER_SUB_MAPPING_LOOKUP_UNAVAILABLE'],
          },
          blockers,
          warnings,
        };
      }),
    );
    const globalBlockers = unique(
      groupPreviews
        .flatMap((group) => group.blockers)
        .concat(splitRequired ? ['MULTI_DEPOSIT_ORDER_SPLIT_REQUIRED'] : []),
    );
    const globalWarnings = unique(
      groupPreviews
        .flatMap((group) => group.warnings)
        .concat(splitRequired ? ['PAYMENT_SPLIT_POLICY_REQUIRES_REVIEW'] : []),
    );

    return maskSensitiveData({
      orderSplitPreview: {
        sourceMagazordAccountId: input.sourceMagazordAccountId,
        sourceMagazordOrderId: input.magazordOrderId,
        originalNumeroLojaBase: `MAGAZORD-${input.magazordOrderId}`,
        itemCount,
        distinctDeposits,
        splitRequired,
        splitExecutionSupported: false,
        groups: groupPreviews,
        suborderPlanStatus: 'BLOCKED_MODEL_NOT_READY',
        modelReadiness: {
          orderSubMappingSupported: true,
          migrationRequired: false,
          migrationApplied: groupPreviews.every(
            (group) => group.idempotencyPreview.existingOrderSubMapping !== 'LOOKUP_UNAVAILABLE',
          ),
          suborderExecutionImplemented: SUBORDER_EXECUTION_IMPLEMENTED,
          executionAllowed: false,
          reason:
            'OrderSubMapping exists for local identity/readiness, but real multi-Bling suborder execution remains disabled until a controlled execution flow is implemented.',
          recommendedEntity: 'OrderSubMapping',
          recommendedUniqueKeys: [
            'sourceMagazordAccountId + sourceMagazordOrderId + depositId + targetBlingAccountId',
            'targetBlingAccountId + numeroLoja',
            'targetBlingAccountId + blingOrderId',
          ],
        },
        globalBlockers,
        globalWarnings,
        suborderIdempotencyPreview: groupPreviews.map((group) => group.idempotencyPreview),
        writesPerformed: false,
      },
      writesPerformed: false,
    });
  }

  private async findExistingSubMappingSafe(input: {
    sourceMagazordAccountId: string;
    sourceMagazordOrderId: string;
    depositId: string;
    targetBlingAccountId?: string;
    targetBlingAccountSlug?: string;
  }) {
    try {
      return {
        available: true,
        mapping: await this.subMappings.findByIdentity(input),
      };
    } catch {
      return { available: false, mapping: null };
    }
  }
}

interface SplitItem {
  raw: Record<string, unknown>;
  depositId: string;
  depositName?: string;
  sku: string;
  descricao?: string;
  quantidade: number;
  valorUnitario: number;
  valorItem: number;
  freight?: number;
}

interface SplitGroup {
  depositId: string;
  depositName?: string;
  items: SplitItem[];
  totalProdutos: number;
  freightMethod?: string;
}

function collectOrderItems(rawPayload: unknown): SplitItem[] {
  return collectArraysByKey(rawPayload, /pedidoItem|itens|items/i)
    .flatMap((array) => array)
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item) => {
      const quantidade = readNumber(item.quantidade, 1);
      const valorUnitario = readNumber(item.valorUnitario ?? item.valor, 0);
      const valorItem = readNumber(item.valorItem, quantidade * valorUnitario);
      return {
        raw: item,
        depositId: readString(item.deposito) || MISSING_DEPOSIT_ID,
        depositName: readString(item.depositoNome),
        sku: readString(
          item.produtoDerivacaoCodigo ?? item.codigo ?? readPath(item, 'pedidoInfo.source.codigo'),
        ),
        descricao: readString(item.descricao ?? item.produtoNome ?? item.produtoTitulo),
        quantidade,
        valorUnitario,
        valorItem,
        freight: readOptionalNumber(
          item.valorTransportadora ?? item.valorFrete ?? item.frete ?? item.freteItem,
        ),
      };
    });
}

function groupByDeposit(items: SplitItem[]): SplitGroup[] {
  const groups = new Map<string, SplitItem[]>();
  for (const item of items) {
    groups.set(item.depositId, [...(groups.get(item.depositId) ?? []), item]);
  }
  return Array.from(groups.entries()).map(([depositId, groupItems]) => ({
    depositId,
    depositName: unique(
      groupItems.map((item) => item.depositName).filter((value): value is string => Boolean(value)),
    )[0],
    items: groupItems,
    totalProdutos: groupItems.reduce((sum, item) => sum + item.valorItem, 0),
  }));
}

function readOrderFinancials(rawPayload: unknown): {
  orderFreight: number;
  orderDiscount: number;
  freightMethod: string;
} {
  const itemFreight = collectOrderItems(rawPayload).reduce(
    (sum, item) => sum + (item.freight ?? 0),
    0,
  );
  const orderFreight = readOptionalNumber(
    readPath(rawPayload, 'data.valorFrete') ??
      readPath(rawPayload, 'data.frete') ??
      readPath(rawPayload, 'data.transporte.frete') ??
      readPath(rawPayload, 'valorFrete') ??
      readPath(rawPayload, 'frete'),
  );
  const orderDiscount =
    readOptionalNumber(
      readPath(rawPayload, 'data.valorDesconto') ??
        readPath(rawPayload, 'data.desconto') ??
        readPath(rawPayload, 'valorDesconto') ??
        readPath(rawPayload, 'desconto'),
    ) ?? 0;
  return {
    orderFreight: itemFreight > 0 ? itemFreight : (orderFreight ?? 0),
    orderDiscount,
    freightMethod:
      itemFreight > 0
        ? 'ITEM_FREIGHT_SUM'
        : orderFreight !== undefined
          ? 'PROPORTIONAL_BY_PRODUCTS'
          : 'UNKNOWN',
  };
}

function allocateFreight(groups: SplitGroup[], orderFreight: number): Map<string, number> {
  const itemFreightByGroup = new Map(
    groups.map((group) => [
      group.depositId,
      group.items.reduce((sum, item) => sum + (item.freight ?? 0), 0),
    ]),
  );
  if (Array.from(itemFreightByGroup.values()).some((value) => value > 0)) {
    for (const group of groups) group.freightMethod = 'ITEM_FREIGHT_SUM';
    return itemFreightByGroup;
  }
  return allocateProportionally(groups, orderFreight);
}

function allocateDiscount(groups: SplitGroup[], orderDiscount: number): Map<string, number> {
  return allocateProportionally(groups, orderDiscount);
}

function allocateProportionally(groups: SplitGroup[], total: number): Map<string, number> {
  const result = new Map<string, number>();
  if (total <= 0 || groups.length === 0) {
    for (const group of groups) result.set(group.depositId, 0);
    return result;
  }
  const productTotal = groups.reduce((sum, group) => sum + group.totalProdutos, 0);
  let allocated = 0;
  groups.forEach((group, index) => {
    const value =
      index === groups.length - 1
        ? roundMoney(total - allocated)
        : roundMoney(
            productTotal > 0 ? total * (group.totalProdutos / productTotal) : total / groups.length,
          );
    allocated += value;
    result.set(group.depositId, value);
  });
  return result;
}

function buildGroupedRawPayload(rawPayload: unknown, items: SplitItem[]): unknown {
  const root = toRecord(rawPayload);
  const data = toRecord(root.data);
  return {
    ...root,
    data: {
      ...data,
      arrayPedidoRastreio: [
        {
          pedidoItem: items.map((item) => item.raw),
        },
      ],
    },
  };
}

function toGroupRoutingStatus(
  group: SplitGroup,
  decision?: { status: string; blockers: string[] },
): string {
  if (group.depositId === MISSING_DEPOSIT_ID) return 'NOT_FOUND';
  if (!decision) return 'NOT_FOUND';
  if (decision.blockers.includes('TARGET_BLING_ACCOUNT_NOT_CONFIGURED'))
    return 'TARGET_NOT_CONFIGURED';
  if (decision.blockers.includes('TARGET_BLING_ACCOUNT_INACTIVE')) return 'TARGET_INACTIVE';
  return decision.status;
}

function groupBlockers(group: SplitGroup, routingBlockers: string[]): string[] {
  const blockers = [...routingBlockers];
  blockers.push('MULTI_DEPOSIT_SUBORDER_EXECUTION_NOT_IMPLEMENTED');
  if (group.depositId === MISSING_DEPOSIT_ID) blockers.push('ITEM_DEPOSIT_MISSING');
  if (!OFFICIAL_DEPOSIT_NAMES[group.depositId] && group.depositId !== MISSING_DEPOSIT_ID) {
    blockers.push('ORDER_ROUTING_NOT_CONFIGURED_FOR_DEPOSIT');
  }
  return unique(blockers);
}

function suborderIdempotencyBlockers(
  groupBlockersValue: string[],
  decision?: { targetBlingAccountId?: string; blockers: string[] },
): string[] {
  const blockers = [...groupBlockersValue];
  if (!decision?.targetBlingAccountId) blockers.push('TARGET_BLING_ACCOUNT_NOT_CONFIGURED');
  blockers.push('MULTI_DEPOSIT_SUBORDER_EXECUTION_NOT_IMPLEMENTED');
  return unique(blockers);
}

function groupWarnings(
  group: SplitGroup,
  routingWarnings: string[],
  splitRequired: boolean,
): string[] {
  const warnings = [...routingWarnings];
  if (splitRequired) warnings.push('PAYMENT_SPLIT_POLICY_REQUIRES_REVIEW');
  if (!OFFICIAL_DEPOSIT_NAMES[group.depositId] && group.depositId !== MISSING_DEPOSIT_ID) {
    warnings.push('DEPOSIT_NOT_IN_OFFICIAL_INITIAL_ROUTES');
  }
  return unique(warnings);
}

function toItemPreview(item: SplitItem) {
  return {
    sku: item.sku,
    descricao: item.descricao,
    quantidade: item.quantidade,
    valorUnitario: roundMoney(item.valorUnitario),
    valorItem: roundMoney(item.valorItem),
    deposito: item.depositId === MISSING_DEPOSIT_ID ? undefined : item.depositId,
    depositoNome: item.depositName,
  };
}

function collectArraysByKey(source: unknown, keyPattern: RegExp): unknown[][] {
  if (!source || typeof source !== 'object') return [];
  if (Array.isArray(source)) return source.flatMap((item) => collectArraysByKey(item, keyPattern));
  return Object.entries(source as Record<string, unknown>).flatMap(([key, value]) => {
    const own = keyPattern.test(key) && Array.isArray(value) ? [value] : [];
    return [...own, ...collectArraysByKey(value, keyPattern)];
  });
}

function readPath(source: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((current, key) => {
    if (!current || typeof current !== 'object' || Array.isArray(current)) return undefined;
    return (current as Record<string, unknown>)[key];
  }, source);
}

function readString(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
}

function readNumber(value: unknown, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function readOptionalNumber(value: unknown): number | undefined {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function unique(values: string[]): string[] {
  return Array.from(new Set(values));
}

function toRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
