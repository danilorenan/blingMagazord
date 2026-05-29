CREATE TYPE "BlingOAuthStateStatus" AS ENUM ('PENDING', 'USED', 'EXPIRED', 'INVALIDATED');

ALTER TABLE "IntegrationAccount"
ADD COLUMN "blingTokenType" TEXT,
ADD COLUMN "blingScopes" TEXT,
ADD COLUMN "blingAuthorizedAt" TIMESTAMP(3),
ADD COLUMN "blingLastRefreshAt" TIMESTAMP(3);

CREATE TABLE "BlingOAuthState" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "stateHash" TEXT NOT NULL,
    "redirectUri" TEXT NOT NULL,
    "status" "BlingOAuthStateStatus" NOT NULL DEFAULT 'PENDING',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "BlingOAuthState_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "BlingOAuthState_accountId_stateHash_key" ON "BlingOAuthState"("accountId", "stateHash");
CREATE INDEX "BlingOAuthState_stateHash_idx" ON "BlingOAuthState"("stateHash");
CREATE INDEX "BlingOAuthState_status_idx" ON "BlingOAuthState"("status");
CREATE INDEX "BlingOAuthState_expiresAt_idx" ON "BlingOAuthState"("expiresAt");

ALTER TABLE "BlingOAuthState" ADD CONSTRAINT "BlingOAuthState_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "IntegrationAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
