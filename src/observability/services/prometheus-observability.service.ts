import { Injectable } from '@nestjs/common';
import { ErrorObservabilityService } from './error-observability.service';
import { PollingObservabilityService } from './polling-observability.service';
import { QueueObservabilityService } from './queue-observability.service';
import { SyncObservabilityService } from './sync-observability.service';

@Injectable()
export class PrometheusObservabilityService {
  constructor(
    private readonly queues: QueueObservabilityService,
    private readonly polling: PollingObservabilityService,
    private readonly errors: ErrorObservabilityService,
    private readonly sync: SyncObservabilityService,
  ) {}

  async renderMetrics(): Promise<string> {
    const [queues, polling, errors, sync] = await Promise.all([
      this.queues.getQueuesStatus(),
      this.polling.getPollingStatus(),
      this.errors.getErrorSummary(),
      this.sync.getGlobalSyncStatus(),
    ]);

    const lines: string[] = [
      '# HELP bling_magazord_queue_waiting Waiting jobs by queue.',
      '# TYPE bling_magazord_queue_waiting gauge',
      ...queues.map(
        (queue) =>
          `bling_magazord_queue_waiting{queue="${queue.queueName}"} ${String(queue.waiting)}`,
      ),
      '# HELP bling_magazord_queue_failed Failed jobs by queue.',
      '# TYPE bling_magazord_queue_failed gauge',
      ...queues.map(
        (queue) =>
          `bling_magazord_queue_failed{queue="${queue.queueName}"} ${String(queue.failed)}`,
      ),
      '# HELP bling_magazord_polling_stale Stale polling cursors.',
      '# TYPE bling_magazord_polling_stale gauge',
      ...polling.cursors.map(
        (cursor) =>
          `bling_magazord_polling_stale{source="${cursor.source}",resource="${cursor.resource}"} ${
            cursor.stale ? '1' : '0'
          }`,
      ),
      '# HELP bling_magazord_jobs_dead_total Dead job attempts.',
      '# TYPE bling_magazord_jobs_dead_total gauge',
      `bling_magazord_jobs_dead_total ${String(sync.jobs.dead)}`,
      '# HELP bling_magazord_recent_errors_total Recent sanitized errors.',
      '# TYPE bling_magazord_recent_errors_total gauge',
      `bling_magazord_recent_errors_total ${String(errors.count)}`,
    ];

    return `${lines.join('\n')}\n`;
  }
}
