import { Injectable } from '@nestjs/common';
import { RunbookTopicNotFoundError } from '../production-readiness.errors';
import { RunbookTopic } from '../production-readiness.types';

@Injectable()
export class RunbookDiagnosticsService {
  private readonly topics = {
    'prisma-advisory-lock': this.topic(
      'prisma-advisory-lock',
      'Prisma advisory lock/local shadow DB',
      [
        'npm run prisma:migrate:dev trava',
        'migrate dev nao retorna',
        'sessao Prisma idle no Postgres',
      ],
      [
        'docker exec bling-magazord-postgres psql -U postgres -d bling_magazord -c "select pid,state,wait_event_type,wait_event,query from pg_stat_activity;"',
        'npx prisma migrate status',
      ],
      [
        'Nao mascare o problema com codigo.',
        'Finalize apenas sessoes idle/orfas claramente ligadas ao Prisma.',
        'Rode npx prisma migrate status.',
        'Rode npm run prisma:migrate:deploy; se necessario, PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK=1.',
      ],
      'Se migrations continuarem inconsistentes, pare e investigue antes de qualquer escrita real.',
      ['Comandos de terminate backend sao destrutivos para a sessao alvo; use com cuidado.'],
      'docs/runbooks/prisma-advisory-lock.md',
    ),
    docker: this.topic(
      'docker',
      'Docker/containers nao sobem',
      ['docker compose up falha', 'container unhealthy', 'porta ocupada'],
      ['docker compose ps', 'docker compose logs --tail=200', 'docker compose up -d --build'],
      [
        'Verifique Docker Desktop.',
        'Confira health de Postgres/Redis.',
        'Rebuild apenas depois de entender logs.',
      ],
      'Se volume de banco estiver corrompido, faca backup antes de qualquer limpeza.',
      ['Nao remova volumes sem backup aprovado.'],
      'docs/runbooks/docker.md',
    ),
    postgres: this.topic(
      'postgres',
      'Postgres indisponivel',
      ['health falha em database', 'Prisma nao conecta', 'container postgres unhealthy'],
      ['docker compose ps', 'docker compose logs postgres', 'npx prisma migrate status'],
      [
        'Verifique container.',
        'Confirme a configuração local de conexão sem imprimir valor.',
        'Faça backup antes de mudancas estruturais.',
      ],
      'Se o banco nao subir, priorize backup/restore documentado.',
      ['Nao exponha string de conexão ou senha em tickets/logs.'],
      'docs/runbooks/postgres.md',
    ),
    redis: this.topic(
      'redis',
      'Redis/BullMQ indisponivel',
      ['filas indisponiveis', 'jobs nao processam', 'Redis ping falha'],
      ['docker compose ps', 'docker compose logs redis', 'curl /admin/observability/queues'],
      [
        'Verifique container Redis.',
        'Reinicie app somente apos Redis healthy.',
        'Use observability para backlog.',
      ],
      'Se Redis perder estado, reprocessamento deve ser via reconciliation/jobs.',
      ['Nao coloque payloads com secrets em retries manuais.'],
      'docs/runbooks/redis.md',
    ),
    'jobs-dead': this.topic(
      'jobs-dead',
      'Jobs DEAD/falhados',
      ['JobAttempt DEAD', 'fila failed crescente', 'entidade travada'],
      ['curl /admin/observability/errors', 'curl /admin/reconciliation/report'],
      [
        'Identifique entidade.',
        'Use preview action.',
        'Execute retry apenas com confirmacao quando seguro.',
      ],
      'Se falha for de dados, corrija mapping/config antes de retry.',
      ['Retry cego pode repetir erro de dados.'],
      'docs/runbooks/jobs-dead.md',
    ),
    'bling-oauth': this.topic(
      'bling-oauth',
      'OAuth Bling nao pronto',
      ['Bling OAuth not ready', 'refresh token ausente/vencido', '401 seguro'],
      [
        'curl /admin/bling/homologation/{accountId}/status',
        'curl /admin/observability/accounts/{accountId}/status',
      ],
      ['Reautorize via fluxo OAuth.', 'Confirme tokens criptografados.', 'Nao cole token no chat.'],
      'Se refresh falhar repetidamente, reautorize a conta.',
      ['Nunca exponha access_token/refresh_token.'],
      'docs/runbooks/bling-oauth.md',
    ),
    'magazord-auth': this.topic(
      'magazord-auth',
      'Autenticacao Magazord falhando',
      ['Magazord not ready', 'credenciais ausentes', 'guard bloqueia escrita real'],
      [
        'curl /admin/observability/accounts/{accountId}/homologation-readiness',
        'curl /admin/http-client-info',
      ],
      [
        'Verifique conta e auth strategy.',
        'Use homologacao controlada.',
        'Confirme allowlist antes de escrita real.',
      ],
      'Se houver 401/403 real, revise credenciais localmente fora do chat.',
      ['Nao exponha magazordApiToken/magazordApiSecret.'],
      'docs/runbooks/magazord-auth.md',
    ),
    'invoice-xml': this.topic(
      'invoice-xml',
      'XML de nota ausente',
      ['Invoice readiness not ready', 'xmlHash ausente', 'sync NF-e bloqueado'],
      [
        'curl /admin/reconciliation/accounts/{accountId}/invoices',
        'curl /admin/observability/accounts/{accountId}/sync',
      ],
      [
        'Reprepare nota com XML seguro.',
        'Verifique polling de notas.',
        'Nao retorne XML inteiro em resposta.',
      ],
      'Se XML nao existir no Bling, aguarde status fiscal correto antes de sync.',
      ['XML completo nunca deve ir para logs/job payload.'],
      'docs/runbooks/invoice-xml.md',
    ),
    'admin-auth': this.topic(
      'admin-auth',
      'AdminAuth bloqueando acesso',
      ['401 sem key', '403 scope denied', '429 rate limit'],
      ['curl /admin/security/auth-status', 'gerar hash sha256:<hex>'],
      [
        'Use header x-admin-api-key.',
        'Verifique hash localmente.',
        'Aguarde janela de rate limit se excedida.',
      ],
      'Se perdeu a chave, rotacione gerando uma nova e atualizando apenas o hash.',
      ['Nunca cole API key no chat ou commit.'],
      'docs/runbooks/admin-auth.md',
    ),
  } satisfies Record<string, RunbookTopic>;

  getRunbook(topic: string): RunbookTopic {
    if (!Object.prototype.hasOwnProperty.call(this.topics, topic)) {
      throw new RunbookTopicNotFoundError(topic);
    }
    return this.topics[topic as keyof typeof this.topics];
  }

  listTopics(): string[] {
    return Object.keys(this.topics);
  }

  private topic(
    topic: string,
    title: string,
    symptoms: string[],
    safeChecks: string[],
    recoverySteps: string[],
    escalation: string,
    warnings: string[],
    docsReference: string,
  ): RunbookTopic {
    return {
      topic,
      title,
      symptoms,
      safeChecks,
      recoverySteps,
      escalation,
      warnings,
      docsReference,
    };
  }
}
