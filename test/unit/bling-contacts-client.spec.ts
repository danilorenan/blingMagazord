import { AppConfigService } from '../../src/config/app-config.service';
import { RetryPolicyService } from '../../src/domain/sync/retry-policy.service';
import { BlingContactsClient } from '../../src/integrations/bling/contacts/bling-contacts.client';
import { BlingContactValidationError } from '../../src/integrations/bling/contacts/bling-contacts.errors';
import { ExternalHttpClient } from '../../src/http/external-http-client';
import { ExternalHttpStatusError } from '../../src/http/external-http-client.errors';
import {
  ExternalHttpTransport,
  NormalizedExternalHttpRequest,
} from '../../src/http/external-http-client.types';
import { ExternalHttpClientMetrics } from '../../src/http/external-http-client.metrics';
import { InMemoryRateLimitStore } from '../../src/http/rate-limit/in-memory-rate-limit-store';
import { RateLimitService } from '../../src/http/rate-limit/rate-limit.service';
import { SecretRedactionService } from '../../src/security/secret-redaction.service';

class CapturingTransport implements ExternalHttpTransport {
  requests: NormalizedExternalHttpRequest[] = [];

  constructor(private readonly responses: unknown[]) {}

  // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
  request = async <T>(request: NormalizedExternalHttpRequest) => {
    this.requests.push(request);
    const response = this.responses.shift();
    if (response instanceof Error) throw response;
    return { status: 200, statusText: 'OK', headers: {}, data: response as T };
  };
}

describe('BlingContactsClient', () => {
  it('sends Bling v3 contact payload as non-empty JSON body', async () => {
    const transport = new CapturingTransport([{ data: { id: 'bling-contact-1' } }]);
    const client = makeClient(transport);

    await expect(client.createContact('account-1', validContactPayload())).resolves.toMatchObject({
      contact: { id: 'bling-contact-1' },
      request: { providerName: 'BLING', status: 200 },
    });

    expect(transport.requests).toHaveLength(1);
    expect(transport.requests[0]).toMatchObject({
      method: 'POST',
      path: '/contatos',
      headers: { 'content-type': 'application/json' },
      body: {
        nome: 'Cliente Teste',
        tipo: 'F',
        situacao: 'A',
        numeroDocumento: '12345678901',
        indicadorIe: 9,
        endereco: {
          geral: expect.objectContaining({ uf: 'SP', cep: '01001000' }),
          cobranca: expect.objectContaining({ uf: 'SP', cep: '01001000' }),
        },
      },
    });
    expect(transport.requests[0]?.body).not.toEqual({});
  });

  it('translates Bling contact 400 validation errors into sanitized domain errors', async () => {
    const providerBody = {
      error: {
        type: 'VALIDATION_ERROR',
        message: 'Nao foi possivel salvar contato',
        fields: [
          {
            code: 10,
            element: 'numeroDocumento',
            msg: 'Documento invalido',
            numeroDocumento: '12345678901',
            email: 'cliente@example.com',
            telefone: '11999999999',
            endereco: 'Rua Teste',
          },
        ],
      },
    };
    const transport = new CapturingTransport([
      new ExternalHttpStatusError(400, 'Bad Request', providerBody),
    ]);
    const client = makeClient(transport);

    let caught: unknown;
    try {
      await client.createContact('account-1', validContactPayload());
    } catch (error) {
      caught = error;
    }

    expect(caught).toMatchObject({
      code: 'BLING_CONTACT_PAYLOAD_VALIDATION_ERROR',
      details: {
        providerStatus: 400,
        providerErrorCode: 'VALIDATION_ERROR',
        providerMessage: 'Nao foi possivel salvar contato',
        providerPath: '/contatos',
        operation: 'CREATE_BLING_CONTACT',
        externalRequestId: expect.any(String),
        providerValidationErrors: [
          {
            code: 10,
            element: 'numeroDocumento',
            msg: 'Documento invalido',
            numeroDocumento: '[REDACTED]',
            email: '[REDACTED]',
            telefone: '[REDACTED]',
            endereco: '[REDACTED]',
          },
        ],
      },
    });
    expect(caught).toBeInstanceOf(BlingContactValidationError);
    const serialized = JSON.stringify((caught as BlingContactValidationError).details);
    expect(serialized).not.toContain('12345678901');
    expect(serialized).not.toContain('cliente@example.com');
    expect(serialized).not.toContain('11999999999');
    expect(serialized).not.toContain('Rua Teste');
  });

  it('keeps contact upsert idempotent when a document already exists', async () => {
    const transport = new CapturingTransport([
      {
        data: [
          {
            id: 'bling-contact-existing',
            nome: 'Cliente Teste',
            numeroDocumento: '12345678901',
          },
        ],
      },
    ]);
    const client = makeClient(transport);

    await expect(
      client.upsertContactByDocument('account-1', validContactPayload()),
    ).resolves.toMatchObject({
      action: 'SKIPPED',
      blingContactId: 'bling-contact-existing',
      foundBeforeCreate: true,
    });
    expect(transport.requests.map((request) => request.method)).toEqual(['GET']);
  });
});

function makeClient(transport: ExternalHttpTransport): BlingContactsClient {
  return new BlingContactsClient(
    {
      blingContactsByDocumentPath: '/contatos?pesquisa={document}',
      blingContactsPath: '/contatos',
    } as AppConfigService,
    { getValidAccessToken: jest.fn().mockResolvedValue('internal-token') } as never,
    {
      createApiClient: () =>
        new ExternalHttpClient(
          {
            providerName: 'BLING',
            baseUrl: 'https://api.bling.test',
            timeoutMs: 1000,
            retryEnabled: false,
          },
          transport,
          new SecretRedactionService(),
          new RetryPolicyService(),
          new RateLimitService(new InMemoryRateLimitStore()),
          new ExternalHttpClientMetrics(),
          'test',
          undefined,
          async () => undefined,
        ),
    } as never,
  );
}

function validContactPayload() {
  return {
    nome: 'Cliente Teste',
    tipo: 'F' as const,
    situacao: 'A' as const,
    numeroDocumento: '12345678901',
    email: 'cliente@example.com',
    telefone: '11999999999',
    indicadorIe: 9,
    ie: '',
    pais: { nome: 'Brasil' },
    endereco: {
      geral: {
        endereco: 'Rua Teste',
        numero: '123',
        bairro: 'Centro',
        municipio: 'Sao Paulo',
        uf: 'SP',
        cep: '01001000',
      },
      cobranca: {
        endereco: 'Rua Teste',
        numero: '123',
        bairro: 'Centro',
        municipio: 'Sao Paulo',
        uf: 'SP',
        cep: '01001000',
      },
    },
  };
}
