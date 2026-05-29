import { createHash } from 'crypto';
import { OperationalJobName } from '../queues/operational-queue.constants';
import { sanitizeOperationalJobPayload } from './operational-job-security';

export function buildOperationalJobId(jobName: OperationalJobName, payload: unknown): string {
  const basis = buildStableBasis(payload);
  const digest = createHash('sha256')
    .update(JSON.stringify({ jobName, basis }))
    .digest('hex')
    .slice(0, 32);

  return `${jobName}--${digest}`;
}

function buildStableBasis(payload: unknown): unknown {
  const sanitized = sanitizeOperationalJobPayload(payload);
  if (!sanitized || typeof sanitized !== 'object') {
    return sanitized;
  }

  const value = sanitized as Record<string, unknown>;
  return sortObject({
    accountId: value.accountId,
    magazordOrderId: value.magazordOrderId,
    blingInvoiceId: value.blingInvoiceId,
    cancellationEventId: value.cancellationEventId,
    force: value.force,
    rawMagazordOrder: pickRawIdentity(value.rawMagazordOrder),
    rawBlingInvoice: pickRawIdentity(value.rawBlingInvoice),
    rawFiscalEvent: pickRawIdentity(value.rawFiscalEvent),
  });
}

function pickRawIdentity(value: unknown): unknown {
  if (!value || typeof value !== 'object') {
    return undefined;
  }
  const record = value as Record<string, unknown>;
  return pickStableKeys(record, [
    'id',
    'codigo',
    'numero',
    'numeroPedido',
    'blingInvoiceId',
    'invoiceId',
    'notaId',
    'chaveAcesso',
    'chave',
    'status',
    'situacao',
    'dataAtualizacao',
    'updatedAt',
  ]);
}

function pickStableKeys(value: Record<string, unknown>, keys: string[]): Record<string, unknown> {
  return Object.fromEntries(keys.filter((key) => key in value).map((key) => [key, value[key]]));
}

function sortObject(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortObject);
  }
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return Object.keys(record)
      .sort()
      .reduce<Record<string, unknown>>((acc, key) => {
        acc[key] = sortObject(record[key]);
        return acc;
      }, {});
  }
  return value;
}
