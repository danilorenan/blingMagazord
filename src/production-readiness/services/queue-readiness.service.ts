import { Injectable } from '@nestjs/common';
import { QueueObservabilityService } from '../../observability/services/queue-observability.service';
import { ProductionReadinessCheck } from '../production-readiness.types';
import { safeErrorMessage } from './production-readiness-safety';

@Injectable()
export class QueueReadinessService {
  constructor(private readonly queues: QueueObservabilityService) {}

  async getChecks(): Promise<ProductionReadinessCheck[]> {
    try {
      const statuses = await this.queues.getQueuesStatus();
      const catalogAvailable = statuses.some((queue) => queue.group === 'catalog');
      const operationalAvailable = statuses.some((queue) => queue.group === 'operational');
      const failedTotal = statuses.reduce((sum, queue) => sum + queue.failed, 0);
      const waitingTotal = statuses.reduce((sum, queue) => sum + queue.waiting, 0);
      const unavailable = statuses.filter((queue) =>
        queue.warnings.some((warning) => warning.includes('QUEUE_UNAVAILABLE')),
      );

      return [
        this.check(
          'QUEUES_CATALOG_AVAILABLE',
          catalogAvailable && unavailable.length === 0,
          'Filas de catálogo disponíveis',
          'Filas de catálogo responderam via BullMQ.',
          'Verifique Redis e processors de catálogo.',
          'ERROR',
          { queues: statuses.filter((queue) => queue.group === 'catalog').length },
        ),
        this.check(
          'QUEUES_OPERATIONAL_AVAILABLE',
          operationalAvailable && unavailable.length === 0,
          'Filas operacionais disponíveis',
          'Filas operacionais responderam via BullMQ.',
          'Verifique Redis e processors operacionais.',
          'ERROR',
          { queues: statuses.filter((queue) => queue.group === 'operational').length },
        ),
        this.check(
          'QUEUES_NO_CRITICAL_BACKLOG',
          waitingTotal < 1000,
          'Backlog de filas controlado',
          'Backlog total calculado sem payload de job.',
          'Investigue filas acumuladas em observability.',
          'WARNING',
          { waitingTotal },
        ),
        this.check(
          'QUEUES_NO_EXCESSIVE_FAILED_JOBS',
          failedTotal === 0,
          'Jobs failed controlados',
          'Contagem de failed jobs calculada sem payload.',
          'Use observability/reconciliation para jobs falhos.',
          'WARNING',
          { failedTotal },
        ),
      ];
    } catch (error) {
      return [
        this.check(
          'QUEUES_OPERATIONAL_AVAILABLE',
          false,
          'Filas disponíveis',
          `Falha segura: ${safeErrorMessage(error)}`,
          'Verifique Redis/BullMQ.',
          'CRITICAL',
        ),
      ];
    }
  }

  private check(
    code: string,
    pass: boolean,
    title: string,
    message: string,
    nextRecommendedAction: string,
    severity: ProductionReadinessCheck['severity'],
    safeMetadata?: Record<string, unknown>,
  ): ProductionReadinessCheck {
    return {
      id: code.toLowerCase(),
      category: 'QUEUES',
      code,
      status: pass ? 'PASS' : severity === 'WARNING' ? 'WARNING' : 'FAIL',
      severity: pass ? 'INFO' : severity,
      title,
      message,
      nextRecommendedAction: pass ? 'Nenhuma ação necessária.' : nextRecommendedAction,
      safeMetadata,
      docsReference: 'docs/operational-jobs.md',
    };
  }
}
