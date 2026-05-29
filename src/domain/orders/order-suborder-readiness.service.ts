import { Injectable, NotFoundException } from '@nestjs/common';
import { OrderSubMapping, OrderSubMappingStatus, Prisma } from '@prisma/client';
import { maskSensitiveData } from '../../common/utils/mask-sensitive-data';
import { DatabaseService } from '../../database/database.service';
import { BlingOrderPayloadSchema } from '../../integrations/bling/orders/bling-orders.schemas';
import { BlingOrderPayload } from '../../integrations/bling/orders/bling-orders.types';
import { MagazordOrderToCanonicalMapper } from '../../mappers/magazord/magazord-order-to-canonical.mapper';
import { ProductMappingService } from '../products/product-mapping.service';
import { ProductVariationMappingService } from '../products/product-variation-mapping.service';
import { OrderBlingPayloadValidationIssue } from './order-bling-sync.types';
import { validateBlingOrderPayloadForRealExecution } from './order-bling-real-payload-validation';
import { OrderDepositSplitService } from './order-deposit-split.service';
import { OrderMappingService } from './order-mapping.service';
import {
  SUBORDER_ONLY_CONFIRMATION_PHRASE,
  SUBORDER_REAL_EXECUTION_CONFIRMATION_PHRASE,
  SUBORDER_WARNING_ACCEPTANCE_PHRASE,
} from './order-suborder-real-execution.schemas';
import { OrderSubMappingService } from './order-sub-mapping.service';

const SUBORDER_EXECUTION_IMPLEMENTED = false;
const OFFICIAL_DEPOSITS = new Set(['251', '250', '249']);
const PAYLOAD_ALLOWED_STATUSES: OrderSubMappingStatus[] = ['READY', 'PENDING'];

@Injectable()
export class OrderSuborderReadinessService {
  private readonly orderMapper = new MagazordOrderToCanonicalMapper();

  constructor(
    private readonly database: DatabaseService,
    private readonly orderMappings: OrderMappingService,
    private readonly split: OrderDepositSplitService,
    private readonly subMappings: OrderSubMappingService,
    private readonly productMappings: ProductMappingService,
    private readonly variationMappings: ProductVariationMappingService,
  ) {}

  async getBatchReadiness(sourceAccountId: string, magazordOrderId: string) {
    const mappings = await this.subMappings.listBySourceOrder(sourceAccountId, magazordOrderId);
    const orderSubMappings = await Promise.all(
      mappings.map((mapping) =>
        this.getSuborderReadiness(sourceAccountId, magazordOrderId, mapping.id),
      ),
    );
    return maskSensitiveData({
      sourceMagazordAccountId: sourceAccountId,
      magazordOrderId,
      orderSubMappings,
      summary: {
        total: orderSubMappings.length,
        readyForPayloadPreviewCount: orderSubMappings.filter((item) => item.readyForPayloadPreview)
          .length,
        blockedCount: orderSubMappings.filter((item) => item.blockers.length > 0).length,
        targetMissingCount: orderSubMappings.filter((item) =>
          item.blockers.includes('TARGET_BLING_ACCOUNT_NOT_CONFIGURED'),
        ).length,
        executionAllowed: false,
      },
      writesPerformed: false,
    });
  }

  async getSuborderReadiness(
    sourceAccountId: string,
    magazordOrderId: string,
    orderSubMappingId: string,
  ) {
    const context = await this.loadContext(sourceAccountId, magazordOrderId, orderSubMappingId);
    const target = await this.loadTargetAccount(context.subMapping);
    const group = findGroup(context.splitPreview, context.subMapping.depositId);
    const itemFiltering = buildItemFiltering(context.subMapping, context.splitPreview);
    const skuMappings = await this.resolveSkuMappings(context.subMapping, group.items);
    const customerData = readCustomerDataPresence(context.order.rawMagazordOrder);
    const totalsValid = areTotalsCoherent(context.subMapping);

    const checks = [
      check('ORDER_SUBMAPPING_EXISTS', true),
      check(
        'ORDER_SUBMAPPING_STATUS_ALLOWED',
        PAYLOAD_ALLOWED_STATUSES.includes(context.subMapping.status),
        'ORDER_SUBMAPPING_STATUS_BLOCKED',
      ),
      check(
        'TARGET_BLING_ACCOUNT_CONFIGURED',
        context.subMapping.targetBlingAccountId !== null && target.exists,
        'TARGET_BLING_ACCOUNT_NOT_CONFIGURED',
      ),
      check(
        'TARGET_BLING_ACCOUNT_ACTIVE',
        target.exists && target.active,
        'TARGET_BLING_ACCOUNT_INACTIVE',
      ),
      check(
        'TARGET_BLING_OAUTH_READY',
        target.hasBlingAccessToken && target.hasBlingRefreshToken,
        'TARGET_BLING_OAUTH_NOT_READY',
      ),
      check(
        'ONLY_ITEMS_FROM_DEPOSIT',
        itemFiltering.allItemsMatchDeposit,
        'SUBORDER_CONTAINS_ITEM_FROM_OTHER_DEPOSIT',
      ),
      check('HAS_ITEMS', itemFiltering.filteredItemCount > 0, 'SUBORDER_ITEMS_MISSING'),
      check(
        'SKUS_MAPPED_FOR_TARGET',
        skuMappings.every((item) => item.hasBlingProductId),
        'SUBORDER_SKU_MAPPING_MISSING_FOR_TARGET',
      ),
      check('CUSTOMER_DATA_PRESENT', customerData.present, 'CUSTOMER_DATA_MISSING'),
      check('PAYMENT_SPLIT_POLICY_READY', false, 'PAYMENT_SPLIT_POLICY_REQUIRES_REVIEW'),
      check(
        'FREIGHT_SPLIT_READY',
        context.subMapping.totalFrete !== null,
        'FREIGHT_SPLIT_NOT_READY',
      ),
      check('TOTALS_VALID', totalsValid, 'SUBORDER_TOTALS_INVALID'),
      check(
        'SUBORDER_EXECUTION_IMPLEMENTED',
        SUBORDER_EXECUTION_IMPLEMENTED,
        'SUBORDER_REAL_EXECUTION_NOT_IMPLEMENTED',
      ),
    ];

    if (!OFFICIAL_DEPOSITS.has(context.subMapping.depositId)) {
      checks.push(
        check(
          'OFFICIAL_DEPOSIT_ROUTE_CONFIGURED',
          false,
          'ORDER_ROUTING_NOT_CONFIGURED_FOR_DEPOSIT',
        ),
      );
    }

    const blockers = unique(checks.filter((item) => !item.passed).map((item) => item.blocker));
    const warnings = unique([
      'SUBORDER_REAL_EXECUTION_NOT_IMPLEMENTED',
      'PAYMENT_SPLIT_POLICY_REQUIRES_REVIEW',
    ]);

    return maskSensitiveData({
      sourceMagazordAccountId: sourceAccountId,
      magazordOrderId,
      orderSubMappingId: context.subMapping.id,
      depositId: context.subMapping.depositId,
      depositName: context.subMapping.depositName,
      targetBlingAccountSlug: context.subMapping.targetBlingAccountSlug,
      targetBlingAccountId: context.subMapping.targetBlingAccountId,
      numeroLoja: context.subMapping.numeroLoja,
      status: context.subMapping.status,
      readyForPayloadPreview:
        checks.find((item) => item.id === 'ORDER_SUBMAPPING_EXISTS')?.passed === true &&
        itemFiltering.filteredItemCount > 0,
      readyForContactPreparation:
        context.subMapping.targetBlingAccountId !== null && customerData.present,
      readyForProviderAntiDuplicationCheck:
        context.subMapping.targetBlingAccountId !== null &&
        Boolean(context.subMapping.numeroLoja) &&
        itemFiltering.filteredItemCount > 0,
      readyForRealExecution: false,
      executionAllowed: false,
      blockers,
      warnings,
      checks,
      skuMappings,
      itemFiltering,
      writesPerformed: false,
    });
  }

  async debugSuborderBlingPayload(
    sourceAccountId: string,
    magazordOrderId: string,
    orderSubMappingId: string,
  ) {
    const context = await this.loadContext(sourceAccountId, magazordOrderId, orderSubMappingId);
    const group = findGroup(context.splitPreview, context.subMapping.depositId);
    const skuMappings = await this.resolveSkuMappings(context.subMapping, group.items);
    const payload = this.buildPayload(context, group, skuMappings);
    const validation = validateBlingOrderPayloadForRealExecution(payload);
    const schemaErrors = parsePayloadErrors(payload);
    const readiness = await this.getSuborderReadiness(
      sourceAccountId,
      magazordOrderId,
      orderSubMappingId,
    );
    const blockers = unique([
      ...readiness.blockers,
      ...validation.blockers,
      ...schemaErrors.map((issue) => issue.message),
      'SUBORDER_REAL_EXECUTION_NOT_IMPLEMENTED',
    ]);
    const warnings = unique([
      ...readiness.warnings,
      'PAYMENT_SPLIT_POLICY_REQUIRES_REVIEW',
      'SUBORDER_PAYLOAD_PREVIEW_ONLY',
    ]);

    return maskSensitiveData({
      orderSubMapping: this.subMappings.toReadDto(context.subMapping),
      payloadPreview: payload,
      providerContractPreview: {
        contatoHasBlingId: Boolean(payload.contato.id),
        contatoBlingLookupPlanned: true,
        itemProductMappings: skuMappings,
        parcelas: payload.parcelas?.map((parcela, index) => ({
          index,
          dataVencimento: parcela.dataVencimento,
          valor: parcela.valor,
        })),
      },
      outboundBlingRequestDebug: buildOutboundDebug(payload),
      itemFiltering: buildItemFiltering(context.subMapping, context.splitPreview),
      totals: {
        totalProdutos: payload.totalProdutos,
        frete: payload.transporte?.frete ?? 0,
        totalVenda: payload.totalVenda,
        freightAllocationMethod: group.freightAllocationMethod,
        paymentSplitPolicy: 'REVIEW_REQUIRED',
      },
      localValidationErrors: [...validation.localValidationErrors, ...schemaErrors],
      blockers,
      warnings,
      validForRealExecution: false,
      writesPerformed: false,
    });
  }

  async getExecutionPreview(
    sourceAccountId: string,
    magazordOrderId: string,
    orderSubMappingId: string,
  ) {
    const context = await this.loadContext(sourceAccountId, magazordOrderId, orderSubMappingId);
    const [readiness, payloadDebug] = await Promise.all([
      this.getSuborderReadiness(sourceAccountId, magazordOrderId, orderSubMappingId),
      this.debugSuborderBlingPayload(sourceAccountId, magazordOrderId, orderSubMappingId),
    ]);
    const readinessRecord = toRecord(readiness);
    const payloadRecord = toRecord(payloadDebug);
    const readinessBlockers = readStringArray(readinessRecord.blockers);
    const payloadBlockers = readStringArray(payloadRecord.blockers);
    const blockers = unique([
      'SUBORDER_REAL_EXECUTION_NOT_ENABLED',
      'SUBORDER_EXECUTION_IMPLEMENTATION_PENDING',
      ...readinessBlockers,
      ...payloadBlockers,
      ...providerContractBlockers(payloadBlockers),
      ...(context.subMapping.status === 'READY' ? [] : ['ORDER_SUBMAPPING_STATUS_NOT_READY']),
      ...(OFFICIAL_DEPOSITS.has(context.subMapping.depositId)
        ? []
        : ['DEPOSIT_NOT_IN_OFFICIAL_INITIAL_ROUTES']),
      ...(context.subMapping.blingOrderId ? ['ORDER_SUBORDER_ALREADY_SYNCED_TO_BLING'] : []),
    ]);
    const warnings = unique([
      ...readStringArray(readinessRecord.warnings),
      ...readStringArray(payloadRecord.warnings),
    ]);

    return maskSensitiveData({
      sourceMagazordAccountId: sourceAccountId,
      magazordOrderId,
      orderSubMappingId: context.subMapping.id,
      depositId: context.subMapping.depositId,
      targetBlingAccountSlug: context.subMapping.targetBlingAccountSlug,
      targetBlingAccountId: context.subMapping.targetBlingAccountId,
      numeroLoja: context.subMapping.numeroLoja,
      currentStatus: context.subMapping.status,
      readinessSummary: {
        readyForPayloadPreview: readinessRecord.readyForPayloadPreview === true,
        readyForContactPreparation: readinessRecord.readyForContactPreparation === true,
        readyForProviderAntiDuplicationCheck:
          readinessRecord.readyForProviderAntiDuplicationCheck === true,
        readyForRealExecution: false,
        executionAllowed: false,
        blockers: readinessBlockers,
      },
      payloadSummary: {
        validForRealExecution: false,
        itemFiltering: payloadRecord.itemFiltering,
        totals: payloadRecord.totals,
        outboundBlingRequestDebug: payloadRecord.outboundBlingRequestDebug,
        blockers: payloadBlockers,
      },
      idempotencyPlan: {
        localBlingOrderId: context.subMapping.blingOrderId,
        localStatus: context.subMapping.status,
        idempotencyKey: this.subMappings.buildIdempotencyKey({
          sourceMagazordAccountId: context.subMapping.sourceMagazordAccountId,
          sourceMagazordOrderId: context.subMapping.magazordOrderId,
          depositId: context.subMapping.depositId,
          targetBlingAccountId: context.subMapping.targetBlingAccountId ?? undefined,
          targetBlingAccountSlug: context.subMapping.targetBlingAccountSlug,
        }),
        wouldBlockIfAlreadyLinked: Boolean(context.subMapping.blingOrderId),
      },
      antiDuplicationPlan: {
        exactNumeroLoja: context.subMapping.numeroLoja,
        targetBlingAccountSlug: context.subMapping.targetBlingAccountSlug,
        localChecks: [
          'OrderSubMapping.blingOrderId',
          'OrderSubMapping.status IMPORTED_TO_BLING/LINKED_AFTER_PROVIDER_SUCCESS',
        ],
        futureProviderChecks: [
          'GET /Api/v3/pedidos/vendas?numeroLoja={numeroLoja} on target Bling account',
          'accept only exact numeroLoja match',
          'never accept contains, startsWith or first list item',
        ],
        providerLookupPlanned: true,
        providerLookupPerformed: false,
      },
      requiredConfirmations: {
        confirmRealExecution: true,
        confirmationPhrase: SUBORDER_REAL_EXECUTION_CONFIRMATION_PHRASE,
        confirmSuborderOnly: true,
        suborderConfirmationPhrase: SUBORDER_ONLY_CONFIRMATION_PHRASE,
        warningAcceptancePhrase: SUBORDER_WARNING_ACCEPTANCE_PHRASE,
      },
      futureStatusTransitions: [
        'READY -> EXECUTING -> IMPORTED_TO_BLING',
        'READY -> ERROR',
        'ERROR -> READY after controlled reset',
        'IMPORTED_TO_BLING -> CANCELED_MANUALLY',
        'LINKED_AFTER_PROVIDER_SUCCESS when provider created but post-processing failed',
      ],
      warnings,
      blockers,
      executionAllowed: false,
      providerWritesPlanned: false,
      writesPerformed: false,
      nextRecommendedAction:
        'Keep suborder real execution disabled. Use readiness and payload debug until contact, product mappings, payment split, freight split and anti-duplication are fully validated.',
    });
  }

  async blockedExecuteOneSuborderReal(
    sourceAccountId: string,
    magazordOrderId: string,
    orderSubMappingId: string,
  ) {
    const preview = await this.getExecutionPreview(
      sourceAccountId,
      magazordOrderId,
      orderSubMappingId,
    );
    return maskSensitiveData({
      success: false,
      code: 'SUBORDER_REAL_EXECUTION_NOT_ENABLED',
      message: 'Real suborder execution is not enabled or implemented in this stage.',
      executionPreview: preview,
      executionAllowed: false,
      providerWritesPerformed: false,
      writesPerformed: false,
    });
  }

  private async loadContext(
    sourceAccountId: string,
    magazordOrderId: string,
    orderSubMappingId: string,
  ) {
    const subMapping = await this.subMappings.findById(orderSubMappingId);
    if (!subMapping) {
      throw new NotFoundException({
        code: 'ORDER_SUBMAPPING_NOT_FOUND',
        message: 'OrderSubMapping was not found for the requested source order.',
      });
    }
    if (
      subMapping.sourceMagazordAccountId !== sourceAccountId ||
      subMapping.magazordOrderId !== magazordOrderId
    ) {
      throw new NotFoundException({
        code: 'ORDER_SUBMAPPING_NOT_FOUND',
        message: 'OrderSubMapping was not found for the requested source order.',
      });
    }
    const [order, splitPreview] = await Promise.all([
      this.orderMappings.getByMagazordOrderId(sourceAccountId, magazordOrderId),
      this.split.preview(sourceAccountId, magazordOrderId),
    ]);
    if (!order.rawMagazordOrder) {
      throw new NotFoundException({
        code: 'RAW_MAGAZORD_ORDER_MISSING',
        message: 'Raw Magazord order payload is required for suborder readiness.',
      });
    }
    const canonical = this.orderMapper.mapOrder(sourceAccountId, order.rawMagazordOrder).order;
    return { subMapping, order, splitPreview, canonical };
  }

  private async loadTargetAccount(mapping: OrderSubMapping) {
    const target = mapping.targetBlingAccountId
      ? await this.database.integrationAccount.findUnique({
          where: { id: mapping.targetBlingAccountId },
        })
      : null;
    return {
      exists: Boolean(target),
      active: Boolean(target?.active),
      slug: target?.slug ?? mapping.targetBlingAccountSlug,
      hasBlingAccessToken: Boolean(target?.blingAccessTokenEncrypted),
      hasBlingRefreshToken: Boolean(target?.blingRefreshTokenEncrypted),
    };
  }

  private async resolveSkuMappings(mapping: OrderSubMapping, items: SplitPreviewItem[]) {
    if (!mapping.targetBlingAccountId) {
      return items.map((item) => ({
        sku: item.sku,
        hasBlingProductId: false,
        blingProductId: undefined,
        source: 'TARGET_NOT_CONFIGURED',
      }));
    }

    const targetBlingAccountId = mapping.targetBlingAccountId;
    return Promise.all(
      items.map(async (item) => {
        const variation = await this.variationMappings.findByVariationSku(
          targetBlingAccountId,
          item.sku,
        );
        if (variation?.blingVariationId) {
          return {
            sku: item.sku,
            hasBlingProductId: true,
            blingProductId: variation.blingVariationId,
            source: 'ProductVariationMapping',
          };
        }
        const product = await this.productMappings.findBySku(targetBlingAccountId, item.sku);
        return {
          sku: item.sku,
          hasBlingProductId: Boolean(product?.blingProductId),
          blingProductId: product?.blingProductId,
          source: product ? 'ProductMapping' : 'MISSING',
        };
      }),
    );
  }

  private buildPayload(
    context: Awaited<ReturnType<OrderSuborderReadinessService['loadContext']>>,
    group: SplitPreviewGroup,
    skuMappings: Awaited<ReturnType<OrderSuborderReadinessService['resolveSkuMappings']>>,
  ): BlingOrderPayload {
    const placedAt = context.canonical.placedAt.toISOString().slice(0, 10);
    const totalProdutos = roundMoney(group.totalProdutos);
    const frete = roundMoney(group.freteEstimado);
    const totalVenda = roundMoney(group.totalVendaEstimado);
    return {
      numeroLoja: context.subMapping.numeroLoja,
      data: placedAt,
      contato: {
        nome: context.canonical.customer.name,
        tipoPessoa:
          context.canonical.customer.documentType === 'CPF'
            ? 'F'
            : context.canonical.customer.documentType === 'CNPJ'
              ? 'J'
              : 'E',
        numeroDocumento: context.canonical.customer.document ?? undefined,
        email: context.canonical.customer.email,
        telefone: context.canonical.customer.phone ?? undefined,
      },
      enderecoEntrega: {
        endereco: context.canonical.shippingAddress.street,
        numero: context.canonical.shippingAddress.number,
        complemento: context.canonical.shippingAddress.complement,
        bairro: context.canonical.shippingAddress.district,
        municipio: context.canonical.shippingAddress.city,
        uf: context.canonical.shippingAddress.state,
        cep: context.canonical.shippingAddress.postalCode,
        pais: context.canonical.shippingAddress.country,
      },
      itens: group.items.map((item) => {
        const productId = skuMappings.find((mapping) => mapping.sku === item.sku)?.blingProductId;
        return {
          codigo: item.sku,
          descricao: item.descricao ?? item.sku,
          quantidade: item.quantidade,
          valor: item.valorUnitario,
          desconto: 0,
          ...(productId ? { produto: { id: productId } } : {}),
        };
      }),
      parcelas: context.canonical.payments.length
        ? [
            {
              formaPagamento: context.canonical.payments[0].method,
              valor: totalVenda,
              parcelas: context.canonical.payments[0].installments,
              dataVencimento: placedAt,
              observacao: 'Suborder payment split preview only',
            },
          ]
        : [],
      transporte: { frete },
      observacoes: `Pedido Magazord: ${context.subMapping.magazordOrderId} | Subpedido deposito: ${context.subMapping.depositId}`,
      totalProdutos,
      totalVenda,
    };
  }
}

interface SplitPreviewItem {
  sku: string;
  descricao?: string;
  quantidade: number;
  valorUnitario: number;
  deposito?: string;
}

interface SplitPreviewGroup {
  depositId: string;
  items: SplitPreviewItem[];
  totalProdutos: number;
  freteEstimado: number;
  totalVendaEstimado: number;
  freightAllocationMethod?: string;
}

function findGroup(splitPreview: unknown, depositId: string): SplitPreviewGroup {
  const groups = readArray(readPath(splitPreview, ['orderSplitPreview', 'groups']));
  const group = groups.find((candidate) => String(candidate.depositId) === depositId);
  if (!group) {
    return {
      depositId,
      items: [],
      totalProdutos: 0,
      freteEstimado: 0,
      totalVendaEstimado: 0,
    };
  }
  return {
    depositId,
    items: readArray(group.items).map((item) => ({
      sku: readString(item.sku),
      descricao: optionalString(item.descricao),
      quantidade: readNumber(item.quantidade, 0),
      valorUnitario: readNumber(item.valorUnitario, 0),
      deposito: optionalString(item.deposito),
    })),
    totalProdutos: readNumber(group.totalProdutos, 0),
    freteEstimado: readNumber(group.freteEstimado, 0),
    totalVendaEstimado: readNumber(group.totalVendaEstimado, 0),
    freightAllocationMethod: optionalString(group.freightAllocationMethod),
  };
}

function buildItemFiltering(mapping: OrderSubMapping, splitPreview: unknown) {
  const groups = readArray(readPath(splitPreview, ['orderSplitPreview', 'groups']));
  const originalItems = groups.flatMap((group) => readArray(group.items));
  const group = findGroup(splitPreview, mapping.depositId);
  const excludedDeposits = unique(
    originalItems
      .map((item) => readString(item.deposito))
      .filter((deposit) => deposit && deposit !== mapping.depositId),
  );
  return {
    depositId: mapping.depositId,
    originalItemCount: originalItems.length,
    filteredItemCount: group.items.length,
    excludedItemCount: Math.max(originalItems.length - group.items.length, 0),
    excludedDeposits,
    allItemsMatchDeposit:
      group.items.length > 0 && group.items.every((item) => item.deposito === mapping.depositId),
  };
}

function readCustomerDataPresence(rawPayload: Prisma.JsonValue | null) {
  const data = toRecord(readPath(rawPayload, ['data']) ?? rawPayload);
  const customer = toRecord(data.cliente ?? data.comprador);
  const hasName = Boolean(
    readString(customer.nome ?? customer.razaoSocial ?? data.pessoaNome).trim(),
  );
  const hasDocument = Boolean(
    readString(customer.documento ?? customer.cpf ?? customer.cnpj ?? data.pessoaCpfCnpj).trim(),
  );
  return { present: hasName && hasDocument, hasName, hasDocument };
}

function areTotalsCoherent(mapping: OrderSubMapping): boolean {
  const products = decimalToNumber(mapping.totalProdutos);
  const freight = decimalToNumber(mapping.totalFrete) ?? 0;
  const sale = decimalToNumber(mapping.totalVenda);
  if (products === null || sale === null) return false;
  return Math.abs(roundMoney(products + freight) - roundMoney(sale)) <= 0.01;
}

function check(id: string, passed: boolean, blocker?: string) {
  return {
    id,
    passed,
    severity: passed ? 'INFO' : 'CRITICAL',
    blocker: blocker ?? id,
  };
}

function buildOutboundDebug(payload: unknown) {
  const serialized = JSON.stringify(payload);
  return {
    providerPath: '/Api/v3/pedidos/vendas',
    contentType: 'application/json',
    wouldSendBody: serialized.length > 0 && serialized !== '{}',
    bodyByteLength: Buffer.byteLength(serialized, 'utf8'),
    bodyTopLevelKeys: payload && typeof payload === 'object' ? Object.keys(payload) : [],
  };
}

function parsePayloadErrors(payload: unknown): OrderBlingPayloadValidationIssue[] {
  const result = BlingOrderPayloadSchema.safeParse(payload);
  if (result.success) return [];
  return result.error.issues.map((issue) => ({
    path: issue.path.join('.'),
    message: issue.message,
  }));
}

function providerContractBlockers(blockers: string[]): string[] {
  const mapped: string[] = [];
  if (blockers.includes('ITEM_BLING_PRODUCT_ID_MISSING')) mapped.push('PRODUCT_MAPPING_MISSING');
  if (blockers.includes('BLING_CONTACT_ID_MISSING')) mapped.push('CONTACT_NOT_READY_FOR_TARGET');
  if (blockers.includes('PAYMENT_SPLIT_POLICY_REQUIRES_REVIEW')) {
    mapped.push('PAYMENT_SPLIT_POLICY_REQUIRES_REVIEW');
  }
  if (blockers.includes('FREIGHT_SPLIT_NOT_READY'))
    mapped.push('FREIGHT_SPLIT_POLICY_REQUIRES_REVIEW');
  return mapped;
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

function readStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map(readString).filter(Boolean) : [];
}

function toRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function readString(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
}

function optionalString(value: unknown): string | undefined {
  const text = readString(value);
  return text.length > 0 ? text : undefined;
}

function readNumber(value: unknown, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function decimalToNumber(value: Prisma.Decimal | null): number | null {
  return value ? Number(value) : null;
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function unique(values: string[]): string[] {
  return Array.from(new Set(values.filter(Boolean)));
}
