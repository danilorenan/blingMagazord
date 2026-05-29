import { sanitizePilotData } from '../../real-pilot/services/real-pilot-safety.service';

export function sanitizeAssistantData<T>(value: T): T {
  return sanitizePilotData(value);
}

export function placeholderEnv(accountSlug: string): string[] {
  return [
    'REAL_PILOT_ENABLED=false',
    `REAL_PILOT_ALLOWED_ACCOUNT_SLUGS=${accountSlug || 'loja-real-oauth'}`,
    'REAL_PILOT_ALLOWED_SKUS=SKU_PILOTO',
    'REAL_PILOT_ALLOWED_MAGAZORD_ORDER_IDS=MAGAZORD_ORDER_ID_PILOTO',
    'REAL_PILOT_ALLOWED_BLING_INVOICE_IDS=BLING_INVOICE_ID_PILOTO',
    'REAL_PILOT_ALLOWED_ACCESS_KEYS=ACCESS_KEY_PILOTO',
    'BLING_REAL_SYNC_ENABLED=false',
    'MAGAZORD_REAL_SYNC_ENABLED=false',
    'REAL_PILOT_ALLOW_REAL_BLING_WRITE=false',
    'REAL_PILOT_ALLOW_REAL_MAGAZORD_WRITE=false',
  ];
}

export function buildAssistantCurls(accountId: string): string[] {
  return [
    'curl http://localhost:3000/admin/real-pilot-assistant/status -H "x-admin-api-key: SUA_CHAVE_ADMIN"',
    `curl -X POST http://localhost:3000/admin/real-pilot-assistant/setup-preview -H "Content-Type: application/json" -H "x-admin-api-key: SUA_CHAVE_ADMIN" -d "{\\"accountId\\":\\"${accountId}\\",\\"mode\\":\\"DRY_RUN_ONLY\\",\\"allowedSkus\\":[\\"SKU_PILOTO\\"],\\"allowedMagazordOrderIds\\":[\\"MAGAZORD_ORDER_ID_PILOTO\\"]}"`,
    `curl -X POST http://localhost:3000/admin/real-pilot-assistant/create-dry-run -H "Content-Type: application/json" -H "x-admin-api-key: SUA_CHAVE_ADMIN" -d "{\\"accountId\\":\\"${accountId}\\",\\"name\\":\\"Piloto seco loja-real-oauth\\",\\"allowedSkus\\":[\\"SKU_PILOTO\\"],\\"allowedMagazordOrderIds\\":[\\"MAGAZORD_ORDER_ID_PILOTO\\"]}"`,
    'curl -X POST http://localhost:3000/admin/real-pilot-assistant/runs/{pilotRunId}/run-dry-sequence -H "Content-Type: application/json" -H "x-admin-api-key: SUA_CHAVE_ADMIN" -d "{\\"stopOnFirstFailure\\":true}"',
    'curl http://localhost:3000/admin/real-pilot-assistant/runs/{pilotRunId}/ready-for-real-controlled -H "x-admin-api-key: SUA_CHAVE_ADMIN"',
  ];
}
