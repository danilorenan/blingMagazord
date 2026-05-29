import { Injectable } from '@nestjs/common';
import { FirstRealOrderEnvGuideService } from '../../first-real-order-prep/services/first-real-order-env-guide.service';
import {
  FIRST_REAL_ORDER_OPERATION_REQUIRED_ENVS,
  FIRST_REAL_ORDER_OPERATION_SAFE_OFF_ENVS,
} from '../first-real-order-operation.types';
import { FirstRealOrderOperationSafetyService } from './first-real-order-operation-safety.service';

@Injectable()
export class FirstRealOrderOperationPlanService {
  constructor(
    private readonly envGuide: FirstRealOrderEnvGuideService,
    private readonly safety: FirstRealOrderOperationSafetyService,
  ) {}

  async getPlan(accountId: string) {
    const envGuide = await this.envGuide.getEnvGuide(accountId);
    return this.safety.sanitizeOperationPlan({
      accountId,
      goal: 'Ler um pedido Magazord por ID, analisar SKUs, preparar localmente e rodar dry-run Bling.',
      steps: [
        'Confirmar backup recente, Bling OAuth e Magazord test-connection.',
        'Habilitar localmente apenas leitura Magazord por ID e allowlists da prep.',
        'Manter todas as flags de escrita Bling e REAL_CONTROLLED desligadas.',
        'Executar read-and-analyze para MAGAZORD_ORDER_ID_PILOTO.',
        'Criar mappings manuais se houver SKUs ausentes.',
        'Validar mappings, criar sessão, preparar e rodar dry-run.',
      ],
      envGuide,
      envToEnableForThisStage: FIRST_REAL_ORDER_OPERATION_REQUIRED_ENVS,
      envThatMustRemainOff: FIRST_REAL_ORDER_OPERATION_SAFE_OFF_ENVS,
      curls: [
        `curl http://localhost:3000/admin/first-real-order-operation/plan/${accountId} -H "<ADMIN_AUTH_HEADER>: SUA_CHAVE_ADMIN"`,
        `curl -X POST http://localhost:3000/admin/first-real-order-operation/${accountId}/read-and-analyze -H "Content-Type: application/json" -H "<ADMIN_AUTH_HEADER>: SUA_CHAVE_ADMIN" -d "{\\"magazordOrderId\\":\\"MAGAZORD_ORDER_ID_PILOTO\\"}"`,
      ],
      writesPerformed: false,
      envChangedAutomatically: false,
      nextRecommendedAction:
        'Configure the read-only envs locally, restart the app, then read one order by ID.',
    });
  }
}
