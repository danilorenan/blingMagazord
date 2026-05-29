import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { BlingOrderDiagnosticsService } from '../../integrations/bling/orders/bling-order-diagnostics.service';

const REAL_ORDER_STEP = 'REAL_SYNC_ORDER_TO_BLING';

@Injectable()
export class RealOrderPilotBlingVerificationService {
  constructor(
    private readonly database: DatabaseService,
    private readonly blingOrders: BlingOrderDiagnosticsService,
  ) {}

  async verify(accountId: string, magazordOrderId: string): Promise<unknown> {
    const expectedNumeroLoja = `MAGAZORD-${magazordOrderId}`;
    const mapping = await this.database.orderMapping.findUnique({
      where: { accountId_magazordOrderId: { accountId, magazordOrderId } },
    });
    const wizardSession = await this.database.firstRealOrderWizardSession.findFirst({
      where: { accountId, magazordOrderId },
      orderBy: { updatedAt: 'desc' },
    });
    const pilotStep = wizardSession?.pilotRunId
      ? await this.database.pilotRunStep.findUnique({
          where: {
            pilotRunId_stepKey: {
              pilotRunId: wizardSession.pilotRunId,
              stepKey: REAL_ORDER_STEP,
            },
          },
        })
      : await this.database.pilotRunStep.findFirst({
          where: { stepKey: REAL_ORDER_STEP, pilotRun: { accountId } },
          orderBy: { updatedAt: 'desc' },
        });

    const byNumeroLoja = await this.blingOrders.findByNumeroLoja(accountId, expectedNumeroLoja);
    const byId = mapping?.blingOrderId
      ? await this.blingOrders.findById(accountId, mapping.blingOrderId)
      : { accountId, blingOrderId: null, found: false as const, request: undefined };

    const idsByNumeroLoja = byNumeroLoja.orders.map((order) => order.id);
    const visualNumbers = uniqueStrings([
      ...byNumeroLoja.orders.map((order) => order.numero),
      byId.found ? byId.numero : undefined,
    ]);
    const localBlingOrderId = mapping?.blingOrderId ?? null;
    const byIdOrderId = byId.found ? byId.id : null;
    const numeroLojaById = byId.found ? byId.numeroLoja : undefined;

    const consistency = {
      localHasBlingOrderId: Boolean(localBlingOrderId),
      apiFoundByNumeroLoja: byNumeroLoja.found,
      apiFoundById: byId.found,
      idMatchesLocal:
        Boolean(localBlingOrderId) &&
        (idsByNumeroLoja.includes(String(localBlingOrderId)) || byIdOrderId === localBlingOrderId),
      numeroLojaMatchesExpected:
        byNumeroLoja.orders.some((order) => order.numeroLoja === expectedNumeroLoja) ||
        numeroLojaById === expectedNumeroLoja,
      shouldOperatorSearchByVisualNumber: visualNumbers.length > 0,
      suggestedUiSearchTerms: uniqueStrings([
        expectedNumeroLoja,
        localBlingOrderId,
        byIdOrderId,
        ...idsByNumeroLoja,
        ...visualNumbers,
      ]),
    };

    return {
      accountId,
      magazordOrderId,
      expectedNumeroLoja,
      localMapping: mapping
        ? {
            orderMappingId: mapping.id,
            magazordOrderId: mapping.magazordOrderId,
            blingOrderId: mapping.blingOrderId,
            status: mapping.status,
            lastSyncedAt: mapping.lastSyncedAt,
          }
        : null,
      pilotStep: pilotStep
        ? {
            status: pilotStep.status,
            lastErrorPresent: Boolean(pilotStep.lastError),
            result: summarizeStepResult(pilotStep.result),
          }
        : null,
      blingLookupByNumeroLoja: {
        found: byNumeroLoja.found,
        count: byNumeroLoja.count,
        ids: idsByNumeroLoja,
        orders: byNumeroLoja.orders,
        request: byNumeroLoja.request,
      },
      blingLookupById: byId.found
        ? {
            found: true,
            id: byId.id,
            numero: byId.numero,
            numeroLoja: byId.numeroLoja,
            situacao: byId.situacao,
            itens: byId.itens,
            request: byId.request,
          }
        : {
            found: false,
            id: localBlingOrderId,
            request: byId.request,
          },
      consistency,
      nextRecommendedAction:
        byNumeroLoja.found || byId.found
          ? 'Open/locate order in Bling UI and manually verify.'
          : 'Do not re-execute; investigate idempotency/parser mismatch.',
    };
  }
}

function summarizeStepResult(value: unknown): unknown {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const record = value as Record<string, unknown>;
  return {
    action: stringValue(record.action),
    status: stringValue(record.status),
    writesPerformed: booleanValue(record.writesPerformed),
    blingOrderId: stringValue(record.blingOrderId),
  };
}

function uniqueStrings(values: (string | null | undefined)[]): string[] {
  return Array.from(
    new Set(
      values.filter((value): value is string => typeof value === 'string' && value.length > 0),
    ),
  );
}

function stringValue(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (typeof value === 'number') return String(value);
  return undefined;
}

function booleanValue(value: unknown): boolean | undefined {
  return typeof value === 'boolean' ? value : undefined;
}
