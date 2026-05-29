import { Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { BlingOAuthStateExpiredError, BlingOAuthStateInvalidError } from './bling-auth.errors';
import { BlingOAuthStateRepository } from './bling-oauth-state.repository';

const STATE_TTL_MS = 10 * 60 * 1000;

@Injectable()
export class BlingOAuthStateService {
  constructor(private readonly repository: BlingOAuthStateRepository) {}

  async generateState(
    accountId: string,
    redirectUri: string,
    metadata?: Record<string, unknown>,
  ): Promise<{ state: string; expiresAt: Date }> {
    const state = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + STATE_TTL_MS);

    await this.repository.create({
      accountId,
      stateHash: this.hashState(state),
      redirectUri,
      status: 'PENDING',
      expiresAt,
      metadata,
    });

    return { state, expiresAt };
  }

  async validateAndConsumeState(
    state: string,
  ): Promise<{ accountId: string; redirectUri: string }> {
    const stateRow = await this.repository.findByStateHash(this.hashState(state));

    if (!stateRow) {
      throw new BlingOAuthStateInvalidError();
    }

    if (stateRow.status !== 'PENDING') {
      throw new BlingOAuthStateInvalidError();
    }

    if (stateRow.expiresAt.getTime() <= Date.now()) {
      await this.repository.markExpired(stateRow.id);
      throw new BlingOAuthStateExpiredError();
    }

    return { accountId: stateRow.accountId, redirectUri: stateRow.redirectUri };
  }

  markUsedByState(state: string): Promise<unknown> {
    return this.repository.findByStateHash(this.hashState(state)).then((stateRow) => {
      if (!stateRow) {
        throw new BlingOAuthStateInvalidError();
      }
      return this.repository.markUsed(stateRow.id);
    });
  }

  expireOldStates(): Promise<unknown> {
    return this.repository.expireOldStates();
  }

  hashState(state: string): string {
    return createHash('sha256').update(state).digest('hex');
  }
}
