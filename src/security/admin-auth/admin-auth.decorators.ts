import { SetMetadata } from '@nestjs/common';
import { ADMIN_AUTH_METADATA_KEYS } from './admin-auth.types';

export const AdminScopes = (...scopes: string[]) =>
  SetMetadata(ADMIN_AUTH_METADATA_KEYS.scopes, scopes);

export const SkipAdminAuth = () => SetMetadata(ADMIN_AUTH_METADATA_KEYS.skip, true);

export const AdminSensitiveOperation = () => SetMetadata(ADMIN_AUTH_METADATA_KEYS.sensitive, true);
