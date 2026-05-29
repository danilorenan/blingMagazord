import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { maskSensitiveData } from '../../common/utils/mask-sensitive-data';
import {
  ReconciliationActionType,
  ReconciliationEntityType,
  ReconciliationFinding,
  ReconciliationSeverity,
  SuggestedReconciliationAction,
} from '../reconciliation.types';

const MAX_SAFE_TEXT = 500;

@Injectable()
export class ReconciliationSafetyService {
  buildFinding(input: {
    accountId?: string;
    entityType: ReconciliationEntityType;
    entityId: string;
    code: string;
    severity: ReconciliationSeverity;
    title: string;
    message: string;
    relatedEntities?: ReconciliationFinding['relatedEntities'];
    blockers?: string[];
    warnings?: string[];
    suggestedActions?: SuggestedReconciliationAction[];
    safeMetadata?: Record<string, unknown>;
  }): ReconciliationFinding {
    const blockers = input.blockers ?? [];
    const warnings = input.warnings ?? [];
    const suggestedActions = input.suggestedActions ?? [];

    return {
      id: this.findingId(input.accountId, input.entityType, input.entityId, input.code),
      accountId: input.accountId,
      entityType: input.entityType,
      entityId: input.entityId,
      code: input.code,
      severity: input.severity,
      status: 'OPEN',
      title: this.safeText(input.title),
      message: this.safeText(input.message),
      detectedAt: new Date().toISOString(),
      relatedEntities: input.relatedEntities ?? [],
      blockers,
      warnings,
      suggestedActions,
      safeMetadata: this.safeObject(input.safeMetadata ?? {}),
      nextRecommendedAction: this.nextRecommendedAction(suggestedActions, blockers, warnings),
    };
  }

  suggestedAction(input: {
    actionType: ReconciliationActionType;
    label: string;
    reason: string;
    riskLevel?: 'LOW' | 'MEDIUM' | 'HIGH';
    requiresConfirmation?: boolean;
    jobPayloadPreview?: Record<string, unknown>;
  }): SuggestedReconciliationAction {
    return {
      actionType: input.actionType,
      label: this.safeText(input.label),
      reason: this.safeText(input.reason),
      riskLevel: input.riskLevel ?? 'LOW',
      requiresConfirmation: input.requiresConfirmation ?? true,
      jobPayloadPreview: input.jobPayloadPreview
        ? this.safeObject(input.jobPayloadPreview)
        : undefined,
    };
  }

  findingId(
    accountId: string | undefined,
    entityType: ReconciliationEntityType,
    entityId: string,
    code: string,
  ): string {
    return createHash('sha256')
      .update(`${accountId ?? 'global'}|${entityType}|${entityId}|${code}`)
      .digest('hex');
  }

  safeText(value: unknown): string {
    const raw = typeof value === 'string' ? value : JSON.stringify(maskSensitiveData(value));
    return raw
      .replace(/<\?xml[\s\S]*$/i, '[XML_REDACTED]')
      .replace(/<nfeProc[\s\S]*$/i, '[XML_REDACTED]')
      .replace(/<NFe[\s\S]*$/i, '[XML_REDACTED]')
      .slice(0, MAX_SAFE_TEXT);
  }

  safeObject<T extends Record<string, unknown>>(value: T): T {
    return maskSensitiveData(value);
  }

  private nextRecommendedAction(
    actions: SuggestedReconciliationAction[],
    blockers: string[],
    warnings: string[],
  ): string {
    if (actions.length > 0) {
      return actions[0].label;
    }
    if (blockers.length > 0) {
      return `Resolve blocker: ${blockers[0]}`;
    }
    if (warnings.length > 0) {
      return `Review warning: ${warnings[0]}`;
    }
    return 'No automatic action is available for this finding.';
  }
}
