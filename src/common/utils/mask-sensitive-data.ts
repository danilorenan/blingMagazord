import { redactSensitiveData } from '../../security/secret-redaction.service';

export function maskSensitiveData<T>(value: T): T {
  return redactSensitiveData(value);
}
