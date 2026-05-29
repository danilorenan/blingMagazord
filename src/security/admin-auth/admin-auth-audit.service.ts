import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { AppConfigService } from '../../config/app-config.service';
import { DatabaseService } from '../../database/database.service';
import { AdminAuditEventInput } from './admin-auth.types';

@Injectable()
export class AdminAuthAuditService {
  constructor(
    private readonly config: AppConfigService,
    private readonly database: DatabaseService,
  ) {}

  async record(type: string, input: AdminAuditEventInput): Promise<void> {
    if (!this.config.adminAuthAuditEnabled) {
      return;
    }

    const metadata = {
      requestId: input.requestId,
      method: input.method,
      path: input.path,
      ipHash: hashValue(input.ip),
      userAgentHash: hashValue(input.userAgent),
      authMethod: input.authMethod,
      scopes: input.scopes ?? [],
      status: input.status,
      reason: input.reason,
      timestamp: new Date().toISOString(),
    };

    try {
      await this.database.systemEvent.create({
        data: {
          type,
          message: `Admin auth event: ${input.status}`,
          metadata,
        },
      });
    } catch {
      // Auditing must never make an admin auth decision less safe or less available.
    }
  }
}

function hashValue(value: string | undefined): string | undefined {
  if (!value) {
    return undefined;
  }

  return createHash('sha256').update(value).digest('hex');
}
