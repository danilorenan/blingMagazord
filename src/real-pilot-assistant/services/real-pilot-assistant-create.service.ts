import { Injectable } from '@nestjs/common';
import { RealPilotService } from '../../real-pilot/services/real-pilot.service';
import {
  RealPilotAssistantInvalidModeError,
  RealPilotAssistantSetupNotReadyError,
} from '../real-pilot-assistant.errors';
import { PilotAssistantCreateDryRunInput } from '../real-pilot-assistant.schemas';
import { RealPilotSetupPreviewService } from './real-pilot-setup-preview.service';
import { sanitizeAssistantData } from './real-pilot-assistant-safety.service';

@Injectable()
export class RealPilotAssistantCreateService {
  constructor(
    private readonly setup: RealPilotSetupPreviewService,
    private readonly pilot: RealPilotService,
  ) {}

  async createDryRun(input: PilotAssistantCreateDryRunInput) {
    const preview = (await this.setup.preview({
      accountId: input.accountId,
      mode: 'DRY_RUN_ONLY',
      allowedSkus: input.allowedSkus,
      allowedMagazordOrderIds: input.allowedMagazordOrderIds,
      allowedBlingInvoiceIds: input.allowedBlingInvoiceIds,
      allowedAccessKeys: input.allowedAccessKeys,
    })) as { ready?: boolean; blockers?: string[] };
    if (!preview.ready) throw new RealPilotAssistantSetupNotReadyError(preview.blockers ?? []);
    const run = (await this.pilot.createPilotRun({
      accountId: input.accountId,
      name: input.name,
      mode: 'DRY_RUN_ONLY',
      allowedSkus: input.allowedSkus,
      allowedMagazordOrderIds: input.allowedMagazordOrderIds,
      allowedBlingInvoiceIds: input.allowedBlingInvoiceIds,
      allowedAccessKeys: input.allowedAccessKeys,
    })) as { id?: string; steps?: unknown[] };
    if (!run.id) throw new RealPilotAssistantInvalidModeError();
    return sanitizeAssistantData({
      pilotRunId: run.id,
      mode: 'DRY_RUN_ONLY',
      nextSteps: [
        'Run /run-dry-sequence.',
        'Review ready-for-real-controlled report.',
        'Do not enable real flags in this stage.',
      ],
      run,
    });
  }
}
