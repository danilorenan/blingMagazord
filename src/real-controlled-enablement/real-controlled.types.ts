import { RealPilotStepKey } from '../real-pilot/real-pilot.types';

export const REAL_CONTROLLED_REAL_STEPS = [
  'REAL_SYNC_CATALOG',
  'REAL_SYNC_ORDER_TO_BLING',
  'REAL_SYNC_INVOICE_TO_MAGAZORD',
  'OPTIONAL_FISCAL_EVENT_REAL_SYNC',
] as const satisfies RealPilotStepKey[];

export type RealControlledRealStepKey = (typeof REAL_CONTROLLED_REAL_STEPS)[number];

export const REAL_CONTROLLED_DRY_RUN_BY_REAL_STEP: Record<
  RealControlledRealStepKey,
  RealPilotStepKey
> = {
  REAL_SYNC_CATALOG: 'DRY_RUN_CATALOG',
  REAL_SYNC_ORDER_TO_BLING: 'DRY_RUN_ORDER_TO_BLING',
  REAL_SYNC_INVOICE_TO_MAGAZORD: 'DRY_RUN_INVOICE_TO_MAGAZORD',
  OPTIONAL_FISCAL_EVENT_REAL_SYNC: 'OPTIONAL_FISCAL_EVENT_DRY_RUN',
};

export interface RealControlledCheck {
  id: string;
  label: string;
  passed: boolean;
  severity: 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL';
  blocker?: string;
  nextRecommendedAction?: string;
}
