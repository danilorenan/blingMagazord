import { Injectable } from '@nestjs/common';
import { OrderMappingService } from '../../domain/orders/order-mapping.service';

interface CandidatePath {
  path: string;
  found: boolean;
  value?: unknown;
}

const CUSTOMER_PATHS = [
  'cliente.nome',
  'comprador.nome',
  'pessoaNome',
  'cliente.documento',
  'cliente.cpf',
  'cliente.cnpj',
  'comprador.documento',
  'comprador.cpf',
  'comprador.cnpj',
  'pessoaCpfCnpj',
  'cliente.email',
  'comprador.email',
  'pessoaEmail',
  'cliente.telefone',
  'cliente.celular',
  'comprador.telefone',
  'comprador.celular',
  'pessoaTelefone',
  'pessoaCelular',
] as const;

const ADDRESS_PATHS = [
  'enderecoEntrega.logradouro',
  'enderecoEntrega.endereco',
  'enderecoEntrega.numero',
  'enderecoEntrega.bairro',
  'enderecoEntrega.cidade',
  'enderecoEntrega.municipio',
  'enderecoEntrega.uf',
  'enderecoEntrega.estado',
  'enderecoEntrega.cep',
  'endereco.logradouro',
  'endereco.endereco',
  'endereco.numero',
  'endereco.bairro',
  'endereco.cidade',
  'endereco.municipio',
  'endereco.uf',
  'endereco.estado',
  'endereco.cep',
  'nomeDestinatario',
  'logradouro',
  'numeroEndereco',
  'numero',
  'bairro',
  'cidadeNome',
  'cidade',
  'municipio',
  'estadoSigla',
  'uf',
  'estado',
  'cep',
  'paisNome',
] as const;

const PAYMENT_PATHS = [
  'pagamentos',
  'pagamento',
  'formaPagamentoNome',
  'formaPagamentoId',
  'condicaoPagamentoNome',
  'condicaoPagamentoParcelas',
  'pedidoPagamentoPix.valor',
  'pedidoPagamentoPix.txid',
] as const;

const TOTAL_PATHS = [
  'valorProduto',
  'valorProdutos',
  'valorFrete',
  'valorDesconto',
  'valorTotal',
  'valorTotalFinal',
  'total',
  'pedidoPromocoes.totalDesconto',
] as const;

@Injectable()
export class RealOrderPilotRawDataDebugService {
  constructor(private readonly orderMappings: OrderMappingService) {}

  async debug(accountId: string, magazordOrderId: string) {
    const mapping = await this.orderMappings.getByMagazordOrderId(accountId, magazordOrderId);
    const raw = asRecord(mapping.rawMagazordOrder);
    const customer = buildCandidates(raw, CUSTOMER_PATHS);
    const address = buildCandidates(raw, ADDRESS_PATHS);
    const payment = buildCandidates(raw, PAYMENT_PATHS);
    const totals = buildCandidates(raw, TOTAL_PATHS);
    const found = {
      customerName: hasAny(customer, ['cliente.nome', 'comprador.nome', 'pessoaNome']),
      customerDocument: hasAny(customer, [
        'cliente.documento',
        'cliente.cpf',
        'cliente.cnpj',
        'comprador.documento',
        'comprador.cpf',
        'comprador.cnpj',
        'pessoaCpfCnpj',
      ]),
      customerContact: hasAny(customer, [
        'cliente.email',
        'comprador.email',
        'pessoaEmail',
        'cliente.telefone',
        'cliente.celular',
        'comprador.telefone',
        'comprador.celular',
        'pessoaTelefone',
        'pessoaCelular',
      ]),
      addressStreet: hasAny(address, [
        'enderecoEntrega.logradouro',
        'enderecoEntrega.endereco',
        'endereco.logradouro',
        'endereco.endereco',
        'logradouro',
      ]),
      addressCity: hasAny(address, [
        'enderecoEntrega.cidade',
        'enderecoEntrega.municipio',
        'endereco.cidade',
        'endereco.municipio',
        'cidadeNome',
        'cidade',
        'municipio',
      ]),
      addressUf: hasAny(address, [
        'enderecoEntrega.uf',
        'enderecoEntrega.estado',
        'endereco.uf',
        'endereco.estado',
        'estadoSigla',
        'uf',
        'estado',
      ]),
      addressCep: hasAny(address, ['enderecoEntrega.cep', 'endereco.cep', 'cep']),
      payment: hasAny(payment, [
        'pagamentos',
        'pagamento',
        'formaPagamentoNome',
        'pedidoPagamentoPix.valor',
      ]),
      totals: hasAny(totals, [
        'valorProduto',
        'valorProdutos',
        'valorTotal',
        'valorTotalFinal',
        'total',
      ]),
      freight: hasAny(totals, ['valorFrete']),
    };
    const missing = Object.entries(found)
      .filter(([, value]) => !value)
      .map(([key]) => key);

    return {
      accountId,
      magazordOrderId,
      orderMappingId: mapping.id,
      topLevelKeys: Object.keys(raw).sort(),
      candidateCustomerPaths: sanitizeCandidates(customer),
      candidateAddressPaths: sanitizeCandidates(address),
      candidatePaymentPaths: sanitizeCandidates(payment),
      candidateTotalsPaths: sanitizeCandidates(totals),
      requiredFieldsFound: found,
      missingRequiredFields: missing,
      piiRedactionApplied: true,
    };
  }
}

function buildCandidates(raw: Record<string, unknown>, paths: readonly string[]): CandidatePath[] {
  return paths.map((path) => {
    const value = getPath(raw, path);
    return { path, found: isUsable(value), value };
  });
}

function sanitizeCandidates(candidates: CandidatePath[]) {
  return candidates.map((candidate) => ({
    path: candidate.path,
    found: candidate.found,
    value: candidate.found ? sanitizeValue(candidate.path, candidate.value) : undefined,
  }));
}

function hasAny(candidates: CandidatePath[], paths: string[]): boolean {
  const wanted = new Set(paths);
  return candidates.some((candidate) => wanted.has(candidate.path) && candidate.found);
}

function getPath(raw: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce<unknown>((current, segment) => {
    if (!current || typeof current !== 'object' || Array.isArray(current)) return undefined;
    return (current as Record<string, unknown>)[segment];
  }, raw);
}

function isUsable(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

function sanitizeValue(path: string, value: unknown): unknown {
  if (Array.isArray(value)) return { type: 'array', count: value.length };
  if (value && typeof value === 'object')
    return { type: 'object', keys: Object.keys(value).sort() };
  const text =
    typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
      ? String(value)
      : '';
  const lowerPath = path.toLowerCase();
  if (lowerPath.includes('cpf') || lowerPath.includes('cnpj') || lowerPath.includes('documento')) {
    return maskDocument(text);
  }
  if (lowerPath.includes('email')) return maskEmail(text);
  if (lowerPath.includes('telefone') || lowerPath.includes('celular')) return maskPhone(text);
  if (
    lowerPath.includes('nome') ||
    lowerPath.includes('logradouro') ||
    lowerPath.includes('endereco') ||
    lowerPath.includes('bairro')
  ) {
    return maskText(text);
  }
  if (lowerPath.includes('cep')) return maskPostalCode(text);
  return text;
}

function maskDocument(value: string): string {
  const digits = value.replace(/\D/g, '');
  if (digits.length <= 4) return '***';
  return `${digits.slice(0, 3)}***${digits.slice(-2)}`;
}

function maskEmail(value: string): string {
  const [local, domain] = value.split('@');
  if (!local || !domain) return '***';
  return `${local.slice(0, 2)}***@${domain}`;
}

function maskPhone(value: string): string {
  const digits = value.replace(/\D/g, '');
  if (digits.length <= 4) return '***';
  return `***${digits.slice(-4)}`;
}

function maskPostalCode(value: string): string {
  const digits = value.replace(/\D/g, '');
  return digits.length >= 5 ? `${digits.slice(0, 5)}***` : '***';
}

function maskText(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '***';
  return `${trimmed.slice(0, Math.min(3, trimmed.length))}***`;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
