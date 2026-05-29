import { Injectable } from '@nestjs/common';
import { maskSensitiveData } from '../../../common/utils/mask-sensitive-data';
import { BlingContactsClient } from './bling-contacts.client';

@Injectable()
export class BlingContactDiagnosticsService {
  constructor(private readonly contacts: BlingContactsClient) {}

  async findByDocument(accountId: string, document: string) {
    const result = await this.contacts.findContactByDocument(accountId, document);
    return maskSensitiveData({
      accountId,
      document: maskDocument(document),
      found: result.found,
      count: result.count,
      contacts: result.contacts.map((contact) => ({
        id: contact.id,
        nome: maskName(contact.nome),
        numeroDocumento: maskDocument(contact.numeroDocumento),
        rawKeys: Object.keys(contact.rawPayload as Record<string, unknown>).sort(),
      })),
      exactContactId: result.exactContact?.id,
      request: result.request,
    });
  }
}

function maskDocument(value: unknown): string | undefined {
  if (typeof value !== 'string' && typeof value !== 'number') return undefined;
  const digits = String(value).replace(/\D/g, '');
  if (digits.length <= 4) return digits || undefined;
  return `${digits.slice(0, 3)}***${digits.slice(-2)}`;
}

function maskName(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return `${trimmed.slice(0, 3)}***`;
}
