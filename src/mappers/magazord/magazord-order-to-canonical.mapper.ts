import {
  CanonicalAddress,
  CanonicalOrder,
  CanonicalOrderItem,
  CanonicalPayment,
} from '../../domain/orders/canonical-order.schema';
import {
  compareOrderTotals,
  detectDocumentType,
  normalizeAddressText,
  normalizeCustomerName,
  normalizeDocument,
  normalizeEmail,
  normalizeOptionalOrderMoney,
  normalizeOrderExternalId,
  normalizeOrderMoney,
  normalizeOrderNumber,
  normalizeOrderQuantity,
  normalizeOrderStatus,
  normalizePhone,
  normalizePostalCode,
  normalizeState,
} from '../../domain/orders/order-normalization';
import {
  OrderDataValidationError,
  OrderItemSkuMissingError,
} from '../../domain/orders/order.errors';
import {
  MagazordAddressRaw,
  MagazordOrderItemRaw,
} from '../../integrations/magazord/orders/magazord-orders.types';
import { MagazordOrderRawSchema } from '../../integrations/magazord/orders/magazord-orders.schemas';

export interface MagazordOrderMapResult {
  order: CanonicalOrder;
  warnings: string[];
}

export class MagazordOrderToCanonicalMapper {
  mapOrder(accountId: string, raw: unknown): MagazordOrderMapResult {
    const parsed = MagazordOrderRawSchema.parse(unwrapOrderPayload(raw));
    const warnings: string[] = [];
    const externalId = normalizeOrderExternalId(parsed.codigo ?? parsed.id ?? parsed.numeroPedido);
    const orderNumber = normalizeOrderNumber(parsed.numero ?? parsed.numeroPedido ?? parsed.codigo);
    const customerRaw = {
      ...(parsed.cliente ?? parsed.comprador ?? {}),
      nome: parsed.cliente?.nome ?? parsed.comprador?.nome ?? parsed.pessoaNome,
      documento:
        parsed.cliente?.documento ??
        parsed.comprador?.documento ??
        parsed.cliente?.cpf ??
        parsed.cliente?.cnpj ??
        parsed.comprador?.cpf ??
        parsed.comprador?.cnpj ??
        parsed.pessoaCpfCnpj,
      email: parsed.cliente?.email ?? parsed.comprador?.email ?? parsed.pessoaEmail,
      telefone:
        parsed.cliente?.telefone ??
        parsed.comprador?.telefone ??
        parsed.pessoaTelefone ??
        parsed.pessoaCelular,
      celular: parsed.cliente?.celular ?? parsed.comprador?.celular ?? parsed.pessoaCelular,
    };
    const document = normalizeDocument(
      customerRaw.documento ?? customerRaw.cpf ?? customerRaw.cnpj,
    );
    const email = normalizeEmail(customerRaw.email);
    if ((customerRaw.email ?? null) && !email) warnings.push('CUSTOMER_EMAIL_INVALID');

    const shippingAddress = this.mapAddress(
      parsed.enderecoEntrega ??
        parsed.endereco ?? {
          nome: parsed.nomeDestinatario,
          destinatario: parsed.nomeDestinatario,
          logradouro: parsed.logradouro,
          numero: parsed.numeroEndereco,
          complemento: parsed.complemento,
          bairro: parsed.bairro,
          cidade: parsed.cidadeNome ?? parsed.cidade ?? parsed.municipio,
          municipio: parsed.municipio ?? parsed.cidadeNome ?? parsed.cidade,
          uf: parsed.estadoSigla ?? parsed.uf ?? parsed.estado,
          estado: parsed.estado ?? parsed.estadoSigla ?? parsed.uf,
          cep: parsed.cep,
          pais: parsed.paisNome,
        },
      warnings,
    );
    const itemsRaw = getMagazordOrderItems(parsed);
    if (itemsRaw.length === 0) throw new OrderDataValidationError('Order must contain items');
    const items = itemsRaw.map((item, index) => this.mapItem(item, index));
    const shippingAmount =
      normalizeOptionalOrderMoney(
        parsed.frete?.valor ?? parsed.frete?.amount ?? parsed.envio?.valor ?? parsed.valorFrete,
      ) ?? 0;
    const discountAmount =
      normalizeOptionalOrderMoney(parsed.desconto ?? parsed.valorDesconto) ?? 0;
    const productsAmount =
      normalizeOptionalOrderMoney(parsed.valorProdutos ?? parsed.valorProduto) ??
      items.reduce((sum, item) => sum + item.total, 0);
    const totalAmount = normalizeOrderMoney(
      parsed.valorTotalFinal ?? parsed.valorTotal ?? parsed.total ?? productsAmount,
    );
    const payments = this.mapPayments(parsed);
    warnings.push(
      ...compareOrderTotals({
        items,
        shippingAmount,
        discountAmount,
        totalAmount,
      }),
    );

    return {
      order: {
        accountId,
        externalSource: 'MAGAZORD',
        externalId,
        orderNumber,
        number: orderNumber ?? externalId,
        status: normalizeOrderStatus(parsed.status ?? parsed.situacao),
        placedAt: normalizeDate(parsed.data ?? parsed.dataCriacao),
        updatedAt: normalizeDate(parsed.dataAtualizacao, true),
        customer: {
          name: normalizeCustomerName(customerRaw.nome ?? customerRaw.razaoSocial),
          document,
          documentType: detectDocumentType(document),
          email: email ?? undefined,
          phone: normalizePhone(customerRaw.telefone ?? customerRaw.celular),
          rawPayload: customerRaw,
        },
        billingAddress: parsed.enderecoCobranca
          ? this.mapAddress(parsed.enderecoCobranca, warnings)
          : undefined,
        shippingAddress,
        items,
        payments,
        payment: payments[0],
        shipping: {
          method: normalizeAddressText(parsed.frete?.metodo ?? parsed.envio?.metodo) ?? undefined,
          amount: shippingAmount,
          carrierName:
            normalizeAddressText(parsed.transportadora?.nome ?? parsed.frete?.transportadora) ??
            undefined,
          serviceName: normalizeAddressText(parsed.frete?.servico) ?? undefined,
          rawPayload: parsed.frete ?? parsed.envio ?? {},
        },
        freight: {
          method: normalizeAddressText(parsed.frete?.metodo ?? parsed.envio?.metodo) ?? undefined,
          amount: shippingAmount,
          rawPayload: parsed.frete ?? parsed.envio ?? { valorFrete: parsed.valorFrete },
        },
        totals: {
          productsAmount,
          discountAmount,
          shippingAmount,
          totalAmount,
        },
        discounts: discountAmount,
        total: totalAmount,
        notes: normalizeAddressText(parsed.observacoes),
        rawPayload: parsed,
      },
      warnings,
    };
  }

  private mapItem(raw: MagazordOrderItemRaw, index: number): CanonicalOrderItem {
    const sku = normalizeAddressText(
      raw.produtoDerivacaoCodigo ??
        raw.pedidoInfo?.source?.codigo ??
        raw.codigoPai ??
        raw.sku ??
        raw.codigo ??
        raw.produtoCodigo ??
        raw.referencia,
    );
    if (!sku) throw new OrderItemSkuMissingError();
    const quantity = normalizeOrderQuantity(raw.quantidade ?? 1);
    const unitPrice = normalizeOrderMoney(raw.valorUnitario ?? raw.preco ?? 0);
    const discount = normalizeOptionalOrderMoney(raw.desconto) ?? 0;
    const total =
      normalizeOptionalOrderMoney(raw.valorTotal ?? raw.valorItem) ??
      Math.round((quantity * unitPrice - discount) * 100) / 100;
    return {
      externalId:
        normalizeAddressText(raw.id ?? raw.produtoDerivacaoId ?? raw.produtoId) ??
        `${sku}-${String(index)}`,
      externalItemId:
        normalizeAddressText(raw.id ?? raw.produtoDerivacaoId ?? raw.produtoId) ??
        `${sku}-${String(index)}`,
      sku,
      name:
        normalizeAddressText(
          raw.nome ??
            raw.descricao ??
            raw.produtoTitulo ??
            raw.produtoNome ??
            raw.produtoDerivacaoNome,
        ) ?? sku,
      quantity,
      unitPrice,
      discount,
      total,
      totalPrice: total,
      rawPayload: raw,
    };
  }

  private mapAddress(raw: MagazordAddressRaw | undefined, warnings: string[]): CanonicalAddress {
    const source = raw ?? {};
    const state = normalizeState(source.uf ?? source.estado);
    if (!state) warnings.push('ADDRESS_STATE_INVALID_OR_MISSING');
    return {
      name: normalizeAddressText(source.nome ?? source.destinatario) ?? undefined,
      street:
        normalizeAddressText(source.logradouro ?? source.endereco) ?? 'Endereco nao informado',
      number: normalizeAddressText(source.numero) ?? 'S/N',
      complement: normalizeAddressText(source.complemento) ?? undefined,
      district: normalizeAddressText(source.bairro) ?? undefined,
      city: normalizeAddressText(source.cidade ?? source.municipio) ?? 'Cidade nao informada',
      state: state ?? 'NA',
      postalCode: normalizePostalCode(source.cep) ?? '00000000',
      country: normalizeAddressText(source.pais) ?? 'BR',
    };
  }

  private mapPayments(parsed: {
    pagamentos?: Record<string, unknown>[];
    pagamento?: Record<string, unknown>;
    formaPagamentoNome?: unknown;
    formaPagamentoId?: unknown;
    condicaoPagamentoNome?: unknown;
    condicaoPagamentoParcelas?: unknown;
    pedidoPagamentoPix?: Record<string, unknown>;
    valorTotal?: unknown;
    valorTotalFinal?: unknown;
    total?: unknown;
  }): CanonicalPayment[] {
    const sources =
      parsed.pagamentos ??
      (parsed.pagamento
        ? [parsed.pagamento]
        : parsed.formaPagamentoNome || parsed.pedidoPagamentoPix
          ? [
              {
                metodo: parsed.formaPagamentoNome,
                forma: parsed.formaPagamentoNome,
                tipo: parsed.formaPagamentoId,
                status: 'UNKNOWN',
                valor:
                  parsed.pedidoPagamentoPix?.valor ??
                  parsed.valorTotalFinal ??
                  parsed.valorTotal ??
                  parsed.total,
                parcelas: parsed.condicaoPagamentoParcelas,
                transacao:
                  parsed.pedidoPagamentoPix?.txid ??
                  parsed.pedidoPagamentoPix?.transactionId ??
                  parsed.condicaoPagamentoNome,
              },
            ]
          : []);
    return sources.map((source) => ({
      method: normalizeAddressText(source.metodo ?? source.forma ?? source.tipo) ?? 'UNKNOWN',
      status: normalizeOrderStatus(source.status ?? source.situacao),
      amount: normalizeOptionalOrderMoney(source.valor ?? source.amount) ?? 0,
      installments: normalizeInstallments(source.parcelas),
      transactionId: normalizeAddressText(source.transacao ?? source.transactionId) ?? undefined,
      rawPayload: source,
    }));
  }
}

function unwrapOrderPayload(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw;
  const record = raw as Record<string, unknown>;
  if (record.data && typeof record.data === 'object' && !Array.isArray(record.data)) {
    return record.data;
  }
  if (record.pedido && typeof record.pedido === 'object' && !Array.isArray(record.pedido)) {
    return record.pedido;
  }
  return raw;
}

function getMagazordOrderItems(parsed: {
  itens?: MagazordOrderItemRaw[];
  produtos?: MagazordOrderItemRaw[];
  items?: MagazordOrderItemRaw[];
  arrayPedidoRastreio?: { pedidoItem?: MagazordOrderItemRaw[] }[];
}): MagazordOrderItemRaw[] {
  if (parsed.itens?.length) return parsed.itens;
  if (parsed.produtos?.length) return parsed.produtos;
  if (parsed.items?.length) return parsed.items;
  return (
    parsed.arrayPedidoRastreio?.flatMap((tracking) =>
      Array.isArray(tracking.pedidoItem) ? tracking.pedidoItem : [],
    ) ?? []
  );
}

function normalizeDate(value: unknown, optional?: false): Date;
function normalizeDate(value: unknown, optional: true): Date | undefined;
function normalizeDate(value: unknown, optional = false): Date | undefined {
  if (!value && optional) return undefined;
  const date = value ? new Date(toDateString(value)) : new Date();
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

function toDateString(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  if (['string', 'number'].includes(typeof value)) return String(value);
  return '';
}

function normalizeInstallments(value: unknown): number | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
}
