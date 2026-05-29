import { Injectable } from '@nestjs/common';
import { maskSensitiveData } from '../../common/utils/mask-sensitive-data';
import { OrderRoutingEvidenceService } from '../../domain/orders/order-routing-evidence.service';
import { OrderDepositSplitService } from '../../domain/orders/order-deposit-split.service';
import {
  collectCandidateValues,
  OrderRoutingResolverService,
} from '../../domain/orders/order-routing-resolver.service';
import { OrderMappingService } from '../../domain/orders/order-mapping.service';

@Injectable()
export class RealOrderPilotRoutingDebugService {
  constructor(
    private readonly orders: OrderMappingService,
    private readonly evidence: OrderRoutingEvidenceService,
    private readonly routing: OrderRoutingResolverService,
    private readonly split: OrderDepositSplitService,
  ) {}

  async debug(accountId: string, magazordOrderId: string): Promise<unknown> {
    const mapping = await this.orders.getByMagazordOrderId(accountId, magazordOrderId);
    const rawPayload = mapping.rawMagazordOrder ?? {};
    const decision = await this.routing.resolve({
      sourceMagazordAccountId: accountId,
      magazordOrderId,
      rawPayload,
    });
    const splitPreview = await this.split.previewFromRaw({
      sourceMagazordAccountId: accountId,
      magazordOrderId,
      rawPayload,
    });
    const skuCandidates = collectCandidateValues(
      rawPayload,
      /sku|codigo|produtoDerivacaoCodigo/i,
    ).map((candidate) => String(candidate.value));
    const rawFieldCandidates = sanitizeCandidates(
      collectCandidateValues(
        rawPayload,
        /loja|lojaId|empresa|empresaId|vendedor|vendedorId|seller|sellerId|marketplace|canal|origem|origemPedido|unidade|parceiro|clienteLoja|pedidoLoja|site|centroDistribuicao/i,
      ),
      100,
    );
    return maskSensitiveData({
      accountId,
      magazordOrderId,
      topLevelKeys: Object.keys(toRecord(rawPayload)).slice(0, 80),
      candidateRoutingFields: rawFieldCandidates,
      candidateStoreFields: sanitizeCandidates(
        collectCandidateValues(rawPayload, /loja|empresa|unidade|site/i),
      ),
      candidateSellerFields: sanitizeCandidates(
        collectCandidateValues(rawPayload, /vendedor|seller|parceiro/i),
      ),
      candidateMarketplaceFields: sanitizeCandidates(
        collectCandidateValues(rawPayload, /marketplace|canal/i),
      ),
      candidateOriginFields: sanitizeCandidates(
        collectCandidateValues(rawPayload, /origem|origemPedido|pedidoLoja/i),
      ),
      candidateCustomerFields: sanitizeCandidates(
        collectCandidateValues(rawPayload, /cliente|comprador|pessoa/i),
      ),
      candidateItemsFields: sanitizeCandidates(
        collectCandidateValues(rawPayload, /pedidoItem|produto|sku|codigo|marca|categoria/i),
        80,
      ),
      candidateSkuPrefixes: Array.from(
        new Set(
          skuCandidates
            .filter(Boolean)
            .map((sku) => sku.split('-').slice(0, 1).join('-'))
            .filter(Boolean),
        ),
      ).slice(0, 30),
      candidateBrandCategoryFields: sanitizeCandidates(
        collectCandidateValues(rawPayload, /marca|brand|categoria|category/i),
      ),
      routingIdentityStatus: decision.status,
      confidence: decision.confidence,
      decision,
      routingEvidenceDiscovery: this.evidence.discover(rawPayload),
      orderSplitPreview: readPath(splitPreview, ['orderSplitPreview']),
      missingRoutingEvidence:
        decision.status === 'NOT_FOUND'
          ? [
              'No configured routing rule matched this order.',
              'Inspect rawFieldCandidates and candidateSkuPrefixes before enabling ORDER_ROUTING_REQUIRED.',
            ]
          : [],
      suggestedNextInspection:
        decision.status === 'NOT_FOUND'
          ? [
              'Check whether loja/empresa/vendedor/seller/canal/origem fields identify the merchant.',
              'If no field exists, use MANUAL_ORDER_ALLOWLIST or SKU_PREFIX only as a controlled fallback.',
            ]
          : ['Validate the matched target Bling account before any real execution.'],
      rawFieldCandidates,
      fieldsFound: {
        storeOrSeller: decision.matchedRules.length > 0,
        skuPrefixes: skuCandidates.length > 0,
      },
      piiRedactionApplied: true,
      writesPerformed: false,
    });
  }
}

function readPath(source: unknown, path: string[]): unknown {
  return path.reduce<unknown>((current, key) => {
    if (!current || typeof current !== 'object' || Array.isArray(current)) return undefined;
    return (current as Record<string, unknown>)[key];
  }, source);
}

function sanitizeCandidates(
  candidates: { path: string; value: unknown }[],
  limit = 50,
): { path: string; value: unknown }[] {
  return candidates.slice(0, limit).map((candidate) => ({
    path: candidate.path,
    value: sanitizeValue(candidate.path, candidate.value),
  }));
}

function sanitizeValue(path: string, value: unknown): unknown {
  if (typeof value !== 'string' && typeof value !== 'number') return value;
  const stringValue = String(value);
  if (/documento|cpf|cnpj|email|telefone|celular|endereco|logradouro|cep/i.test(path)) {
    return `${stringValue.slice(0, 3)}***${stringValue.slice(-2)}`;
  }
  return stringValue.length > 80 ? `${stringValue.slice(0, 77)}...` : stringValue;
}

function toRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
