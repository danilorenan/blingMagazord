import { BlingOrderPayload } from '../../integrations/bling/orders/bling-orders.types';
import {
  OrderBlingPayloadValidationIssue,
  OrderBlingRealPayloadValidationResult,
} from './order-bling-sync.types';

const PLACEHOLDER_VALUES = new Set([
  'cliente sem nome',
  'endereco nao informado',
  'endereço não informado',
  'cidade nao informada',
  'cidade não informada',
  's/n',
]);

const VALID_UF = new Set([
  'AC',
  'AL',
  'AP',
  'AM',
  'BA',
  'CE',
  'DF',
  'ES',
  'GO',
  'MA',
  'MT',
  'MS',
  'MG',
  'PA',
  'PB',
  'PR',
  'PE',
  'PI',
  'RJ',
  'RN',
  'RS',
  'RO',
  'RR',
  'SC',
  'SP',
  'SE',
  'TO',
]);

export function validateBlingOrderPayloadForRealExecution(
  payload: BlingOrderPayload,
): OrderBlingRealPayloadValidationResult {
  const blockers: string[] = [];
  const warnings: string[] = [];
  const suspectedRiskFields: string[] = [];
  const localValidationErrors: OrderBlingPayloadValidationIssue[] = [];

  const customerName = normalizeText(payload.contato.nome);
  if (!customerName || isPlaceholder(customerName)) {
    addIssue(
      'CUSTOMER_NAME_PLACEHOLDER',
      'contato.nome',
      'Customer name is missing or still uses an operational placeholder.',
      blockers,
      suspectedRiskFields,
      localValidationErrors,
    );
  }

  const document = onlyDigits(payload.contato.numeroDocumento);
  if (!document) {
    addIssue(
      'CUSTOMER_DOCUMENT_MISSING',
      'contato.numeroDocumento',
      'Customer CPF/CNPJ is required before real Bling order creation.',
      blockers,
      suspectedRiskFields,
      localValidationErrors,
    );
  }

  if (!hasText((payload.contato as { id?: unknown }).id)) {
    addIssue(
      'BLING_CONTACT_ID_MISSING',
      'contato.id',
      'Bling sale creation requires an existing Bling contact id resolved by document.',
      blockers,
      suspectedRiskFields,
      localValidationErrors,
    );
  }

  const address = payload.enderecoEntrega;
  if (!address) {
    addIssue(
      'ADDRESS_PLACEHOLDER',
      'enderecoEntrega',
      'Shipping address is required before real Bling order creation.',
      blockers,
      suspectedRiskFields,
      localValidationErrors,
    );
  } else {
    for (const [path, value] of [
      ['enderecoEntrega.endereco', address.endereco],
      ['enderecoEntrega.municipio', address.municipio],
    ] as const) {
      const normalized = normalizeText(value);
      if (!normalized || isPlaceholder(normalized)) {
        addIssue(
          'ADDRESS_PLACEHOLDER',
          path,
          'Shipping address contains a missing value or operational placeholder.',
          blockers,
          suspectedRiskFields,
          localValidationErrors,
        );
      }
    }

    const uf = normalizeText(address.uf).toUpperCase();
    if (!VALID_UF.has(uf)) {
      addIssue(
        'ADDRESS_UF_INVALID',
        'enderecoEntrega.uf',
        'Shipping state must be a valid Brazilian UF.',
        blockers,
        suspectedRiskFields,
        localValidationErrors,
      );
    }

    const cep = onlyDigits(address.cep);
    if (cep.length !== 8 || /^0{8}$/.test(cep)) {
      addIssue(
        'ADDRESS_CEP_INVALID',
        'enderecoEntrega.cep',
        'Shipping CEP must contain 8 non-placeholder digits.',
        blockers,
        suspectedRiskFields,
        localValidationErrors,
      );
    }
  }

  if (!payload.parcelas || payload.parcelas.length === 0) {
    addIssue(
      'PAYMENT_NOT_PREPARED_IN_MAPPING',
      'parcelas',
      'At least one payment/installment entry must be prepared before real Bling order creation.',
      blockers,
      suspectedRiskFields,
      localValidationErrors,
    );
  } else {
    payload.parcelas.forEach((parcela, index) => {
      const dueDate = normalizeText((parcela as { dataVencimento?: unknown }).dataVencimento);
      if (!isValidDate(dueDate)) {
        addIssue(
          'PAYMENT_DUE_DATE_INVALID',
          `parcelas.${String(index)}.dataVencimento`,
          'Payment due date must be a real YYYY-MM-DD date before real Bling order creation.',
          blockers,
          suspectedRiskFields,
          localValidationErrors,
        );
      }
    });
  }

  payload.itens.forEach((item, index) => {
    const productId = (item as { produto?: { id?: unknown } }).produto?.id;
    if (!hasText(productId)) {
      addIssue(
        'ITEM_BLING_PRODUCT_ID_MISSING',
        `itens.${String(index)}.produto.id`,
        'Each real Bling sale item must reference an existing Bling product id.',
        blockers,
        suspectedRiskFields,
        localValidationErrors,
      );
    }
  });

  const totalsIssue = validateTotals(payload);
  if (totalsIssue) {
    addIssue(
      'TOTALS_MISMATCH',
      'totalVenda',
      totalsIssue,
      blockers,
      suspectedRiskFields,
      localValidationErrors,
    );
  }

  return {
    validForRealExecution: blockers.length === 0,
    blockers: unique(blockers),
    warnings: unique(warnings),
    suspectedRiskFields: unique(suspectedRiskFields),
    localValidationErrors,
  };
}

function validateTotals(payload: BlingOrderPayload): string | null {
  if (payload.totalVenda === undefined) return null;
  const itemsTotal = payload.itens.reduce(
    (sum, item) => sum + item.quantidade * item.valor - (item.desconto ?? 0),
    0,
  );
  const freight = payload.transporte?.frete ?? 0;
  const expectedTotal = roundMoney(itemsTotal + freight);
  const actualTotal = roundMoney(payload.totalVenda);
  if (Math.abs(expectedTotal - actualTotal) <= 0.01) return null;
  return `totalVenda must match items total plus freight. Expected ${expectedTotal.toFixed(
    2,
  )}, received ${actualTotal.toFixed(2)}.`;
}

function addIssue(
  code: string,
  path: string,
  message: string,
  blockers: string[],
  suspectedRiskFields: string[],
  localValidationErrors: OrderBlingPayloadValidationIssue[],
) {
  blockers.push(code);
  suspectedRiskFields.push(path);
  localValidationErrors.push({ path, message });
}

function normalizeText(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
}

function onlyDigits(value: unknown): string {
  return normalizeText(value).replace(/\D/g, '');
}

function isPlaceholder(value: string): boolean {
  return PLACEHOLDER_VALUES.has(value.toLowerCase());
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function hasText(value: unknown): boolean {
  return normalizeText(value).length > 0;
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value === '0000-00-00') return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function unique(values: string[]): string[] {
  return Array.from(new Set(values));
}
