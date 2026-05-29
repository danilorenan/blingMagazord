import { Injectable } from '@nestjs/common';
import { PilotStepDefinition, REAL_PILOT_STEP_KEYS } from '../real-pilot.types';

@Injectable()
export class RealPilotStepService {
  getDefinitions(): PilotStepDefinition[] {
    return REAL_PILOT_STEP_KEYS.map((stepKey, index) => ({
      stepKey,
      stepOrder: index + 1,
      title: titleFor(stepKey),
      description: descriptionFor(stepKey),
      requiresConfirmation: stepKey.startsWith('REAL_SYNC') || stepKey.includes('REAL'),
      requiresManualVerification: stepKey.startsWith('MANUAL_VERIFY'),
      realWrite: stepKey.startsWith('REAL_SYNC'),
      dryRunStepKey: dryRunFor(stepKey),
      optional: stepKey.startsWith('OPTIONAL') || stepKey === 'REAL_SYNC_CATALOG',
    }));
  }

  getDefinition(stepKey: string): PilotStepDefinition | undefined {
    return this.getDefinitions().find((step) => step.stepKey === stepKey);
  }
}

function titleFor(stepKey: string): string {
  return stepKey
    .split('_')
    .map((part) => part[0] + part.slice(1).toLowerCase())
    .join(' ');
}

function descriptionFor(stepKey: string): string {
  const descriptions: Record<string, string> = {
    PRECHECK_ADMIN_AUTH: 'Verifica proteção administrativa antes do piloto.',
    PRECHECK_BACKUP: 'Verifica backup recente sem executar backup automaticamente.',
    PRECHECK_PRODUCTION_READINESS: 'Valida readiness de produção/deploy.',
    PRECHECK_OBSERVABILITY: 'Valida observabilidade operacional.',
    PRECHECK_RECONCILIATION: 'Valida reconciliação antes do piloto.',
    PRECHECK_ACCOUNT: 'Valida conta ativa, OAuth/readiness e allowlist.',
    DRY_RUN_ORDER_TO_BLING: 'Gera dry-run do pedido Magazord para Bling.',
    REAL_SYNC_ORDER_TO_BLING: 'Executa escrita real controlada de um pedido no Bling.',
    DRY_RUN_INVOICE_TO_MAGAZORD: 'Gera dry-run da NF-e para Magazord.',
    REAL_SYNC_INVOICE_TO_MAGAZORD: 'Executa envio real controlado da NF-e para Magazord.',
    FINAL_RECONCILIATION: 'Roda reconciliação final sem escrita real.',
    FINAL_REPORT: 'Gera relatório final do piloto.',
  };
  return descriptions[stepKey] ?? 'Passo auditável do piloto real controlado.';
}

function dryRunFor(stepKey: string): PilotStepDefinition['dryRunStepKey'] {
  if (stepKey === 'REAL_SYNC_ORDER_TO_BLING') return 'DRY_RUN_ORDER_TO_BLING';
  if (stepKey === 'REAL_SYNC_INVOICE_TO_MAGAZORD') return 'DRY_RUN_INVOICE_TO_MAGAZORD';
  if (stepKey === 'OPTIONAL_FISCAL_EVENT_REAL_SYNC') return 'OPTIONAL_FISCAL_EVENT_DRY_RUN';
  if (stepKey === 'REAL_SYNC_CATALOG') return 'DRY_RUN_CATALOG';
  return undefined;
}
