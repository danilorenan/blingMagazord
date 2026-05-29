import { OrderItemMapping, OrderMapping } from '@prisma/client';
import { AppConfigService } from '../../config/app-config.service';
import { CanonicalOrder } from '../../domain/orders/canonical-order.schema';
import { BlingOrderPayload } from '../../integrations/bling/orders/bling-orders.types';

export interface CanonicalOrderToBlingOrderMappingResult {
  payload: BlingOrderPayload;
  warnings: string[];
  missingRequirements: string[];
}

export class CanonicalOrderToBlingOrderMapper {
  constructor(
    private readonly config: Pick<AppConfigService, 'blingOrderExternalReferencePrefix'>,
  ) {}

  map(
    canonical: CanonicalOrder,
    orderMapping: OrderMapping,
    itemMappings: OrderItemMapping[],
  ): CanonicalOrderToBlingOrderMappingResult {
    const warnings: string[] = [];
    const missingRequirements: string[] = [];
    const externalReference = `${this.config.blingOrderExternalReferencePrefix}-${orderMapping.magazordOrderId}`;

    if (!canonical.customer.name) {
      missingRequirements.push('CUSTOMER_NAME_MISSING');
    }
    if (!canonical.customer.document) {
      warnings.push('CUSTOMER_DOCUMENT_MISSING');
    }
    if (itemMappings.length === 0) {
      missingRequirements.push('ORDER_ITEMS_MISSING');
    }

    const items = itemMappings.map((item, index) => {
      if (!item.sku) {
        missingRequirements.push(`ITEM_SKU_MISSING:${String(index)}`);
      }
      if (!item.productMappingId && !item.variationMappingId) {
        missingRequirements.push(`ITEM_PRODUCT_MAPPING_MISSING:${item.sku || String(index)}`);
      }

      const quantity = decimalToNumber(item.quantity);
      const unitPrice = decimalToNumber(item.unitPrice);
      if (quantity <= 0) {
        missingRequirements.push(`ITEM_QUANTITY_INVALID:${item.sku || String(index)}`);
      }
      if (unitPrice < 0) {
        missingRequirements.push(`ITEM_PRICE_INVALID:${item.sku || String(index)}`);
      }

      return {
        codigo: item.sku,
        descricao: item.name ?? item.sku,
        quantidade: quantity,
        valor: unitPrice,
        desconto: item.discount ? decimalToNumber(item.discount) : undefined,
      };
    });

    const payload: BlingOrderPayload = {
      numeroLoja: externalReference,
      data: canonical.placedAt.toISOString().slice(0, 10),
      contato: {
        nome: canonical.customer.name,
        tipoPessoa: toBlingPersonType(canonical.customer.documentType),
        numeroDocumento: canonical.customer.document ?? undefined,
        email: canonical.customer.email,
        telefone: canonical.customer.phone ?? undefined,
      },
      enderecoEntrega: {
        endereco: canonical.shippingAddress.street,
        numero: canonical.shippingAddress.number,
        complemento: canonical.shippingAddress.complement,
        bairro: canonical.shippingAddress.district,
        municipio: canonical.shippingAddress.city,
        uf: canonical.shippingAddress.state,
        cep: canonical.shippingAddress.postalCode,
        pais: canonical.shippingAddress.country,
      },
      itens: items,
      parcelas: canonical.payments.map((payment) => ({
        formaPagamento: payment.method,
        valor: payment.amount,
        parcelas: payment.installments,
        dataVencimento: canonical.placedAt.toISOString().slice(0, 10),
        observacao: payment.transactionId,
      })),
      transporte: canonical.shipping
        ? {
            frete: canonical.shipping.amount,
            transportador: canonical.shipping.carrierName,
            servico: canonical.shipping.serviceName ?? canonical.shipping.method,
          }
        : undefined,
      observacoes: buildNotes(orderMapping, canonical.notes),
      totalProdutos: canonical.totals?.productsAmount,
      totalVenda: canonical.totals?.totalAmount ?? canonical.total,
    };

    return {
      payload,
      warnings: unique(warnings),
      missingRequirements: unique(missingRequirements),
    };
  }
}

function toBlingPersonType(documentType: CanonicalOrder['customer']['documentType']) {
  if (documentType === 'CPF') return 'F' as const;
  if (documentType === 'CNPJ') return 'J' as const;
  return 'E' as const;
}

function buildNotes(orderMapping: OrderMapping, notes?: string | null): string {
  return [`Pedido Magazord: ${orderMapping.magazordOrderId}`, notes]
    .filter((value): value is string => Boolean(value))
    .join(' | ');
}

function decimalToNumber(value: { toString(): string }): number {
  return Number(value.toString());
}

function unique(values: string[]): string[] {
  return Array.from(new Set(values));
}
