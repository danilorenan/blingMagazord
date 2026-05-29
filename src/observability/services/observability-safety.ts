import { maskSensitiveData } from '../../common/utils/mask-sensitive-data';

const MAX_SAFE_TEXT_LENGTH = 500;

export function safeDate(value: Date | string | null | undefined): string | null {
  if (!value) {
    return null;
  }

  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export function safeMessage(value: unknown): string {
  const raw = typeof value === 'string' ? value : JSON.stringify(maskSensitiveData(value));
  const withoutXml = raw
    .replace(/<\?xml[\s\S]*$/i, '[XML_REDACTED]')
    .replace(/<nfeProc[\s\S]*$/i, '[XML_REDACTED]');
  return withoutXml.slice(0, MAX_SAFE_TEXT_LENGTH);
}

export function safeErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return safeMessage(error.message);
  }

  return safeMessage(error);
}

export function minutesAgo(minutes: number): Date {
  return new Date(Date.now() - minutes * 60_000);
}

export function secondsBetween(
  from: Date | number | null | undefined,
  to = Date.now(),
): number | null {
  if (!from) {
    return null;
  }

  const time = from instanceof Date ? from.getTime() : from;
  return Math.max(0, Math.floor((to - time) / 1000));
}

export function chooseNextAction(blockers: string[], warnings: string[]): string {
  if (blockers.length > 0) {
    return `Resolve blocker: ${blockers[0]}`;
  }

  if (warnings.length > 0) {
    return `Review warning: ${warnings[0]}`;
  }

  return 'System is ready for the next controlled operation.';
}
