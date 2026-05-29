import { Injectable } from '@nestjs/common';
import { BlingOAuthState, Prisma } from '@prisma/client';
import { DatabaseService } from '../../../database/database.service';
import { toOptionalPrismaJson } from '../../../database/prisma-json';

export interface CreateBlingOAuthStateParams {
  accountId: string;
  stateHash: string;
  redirectUri: string;
  status?: BlingOAuthState['status'];
  expiresAt: Date;
  metadata?: unknown;
}

@Injectable()
export class BlingOAuthStateRepository {
  constructor(private readonly database: DatabaseService) {}

  create(data: CreateBlingOAuthStateParams): Promise<BlingOAuthState> {
    return this.database.blingOAuthState.create({
      data: { ...data, metadata: toOptionalPrismaJson(data.metadata) },
    });
  }

  findByStateHash(stateHash: string): Promise<BlingOAuthState | null> {
    return this.database.blingOAuthState.findFirst({ where: { stateHash } });
  }

  markUsed(id: string): Promise<BlingOAuthState> {
    return this.database.blingOAuthState.update({
      where: { id },
      data: { status: 'USED', usedAt: new Date() },
    });
  }

  markExpired(id: string): Promise<BlingOAuthState> {
    return this.database.blingOAuthState.update({
      where: { id },
      data: { status: 'EXPIRED' },
    });
  }

  expireOldStates(now = new Date()): Promise<Prisma.BatchPayload> {
    return this.database.blingOAuthState.updateMany({
      where: { status: 'PENDING', expiresAt: { lt: now } },
      data: { status: 'EXPIRED' },
    });
  }
}
