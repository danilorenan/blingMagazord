import { ValidationDomainError } from '../common/errors/domain-errors';

export interface BuildExternalUrlParams {
  baseUrl: string;
  path: string;
  query?: Record<string, string | number | boolean | null | undefined>;
  allowInsecureHttp?: boolean;
  environment: string;
}

export function normalizeBaseUrl(
  baseUrl: string,
  allowInsecureHttp: boolean,
  environment: string,
): string {
  let parsed: URL;

  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new ValidationDomainError('Invalid external HTTP baseUrl');
  }

  if (parsed.protocol !== 'https:') {
    const insecureAllowed =
      parsed.protocol === 'http:' && allowInsecureHttp && environment !== 'production';

    if (!insecureAllowed) {
      throw new ValidationDomainError('External HTTP baseUrl must use HTTPS');
    }
  }

  return parsed.toString().replace(/\/+$/, '');
}

export function buildExternalUrl(params: BuildExternalUrlParams): string {
  const baseUrl = normalizeBaseUrl(
    params.baseUrl,
    Boolean(params.allowInsecureHttp),
    params.environment,
  );
  const path = normalizePath(params.path);
  const url = new URL(`${baseUrl}/${path}`);

  for (const [key, value] of Object.entries(params.query ?? {})) {
    if (value !== undefined && value !== null) {
      url.searchParams.append(key, String(value));
    }
  }

  return url.toString();
}

export function normalizePath(path: string): string {
  if (!path || path.trim().length === 0) {
    throw new ValidationDomainError('External HTTP path is required');
  }

  if (/^[a-z][a-z\d+\-.]*:\/\//i.test(path)) {
    throw new ValidationDomainError('External HTTP path must be relative');
  }

  if (path.includes('\\')) {
    throw new ValidationDomainError('External HTTP path is invalid');
  }

  return path.replace(/^\/+/, '');
}
