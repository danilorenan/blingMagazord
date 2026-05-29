CREATE TYPE "PollingSource" AS ENUM ('MAGAZORD', 'BLING');
CREATE TYPE "PollingResource" AS ENUM ('ORDERS', 'INVOICES', 'FISCAL_EVENTS');
CREATE TYPE "PollingCursorStatus" AS ENUM ('IDLE', 'RUNNING', 'ERROR');
CREATE TYPE "PollingRunStatus" AS ENUM ('RUNNING', 'SUCCESS', 'PARTIAL', 'ERROR', 'SKIPPED');
CREATE TYPE "PollingRunMode" AS ENUM ('MANUAL', 'SCHEDULED');

CREATE TABLE "PollingCursor" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "source" "PollingSource" NOT NULL,
    "resource" "PollingResource" NOT NULL,
    "cursorValue" TEXT,
    "lastSuccessfulRunAt" TIMESTAMP(3),
    "lastAttemptedRunAt" TIMESTAMP(3),
    "lastFetchedUpdatedAt" TIMESTAMP(3),
    "lastFetchedExternalId" TEXT,
    "status" "PollingCursorStatus" NOT NULL DEFAULT 'IDLE',
    "lastError" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PollingCursor_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PollingRun" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "source" "PollingSource" NOT NULL,
    "resource" "PollingResource" NOT NULL,
    "status" "PollingRunStatus" NOT NULL DEFAULT 'RUNNING',
    "mode" "PollingRunMode" NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "windowStart" TIMESTAMP(3),
    "windowEnd" TIMESTAMP(3),
    "cursorBefore" TEXT,
    "cursorAfter" TEXT,
    "fetchedCount" INTEGER NOT NULL DEFAULT 0,
    "enqueuedCount" INTEGER NOT NULL DEFAULT 0,
    "skippedCount" INTEGER NOT NULL DEFAULT 0,
    "failedCount" INTEGER NOT NULL DEFAULT 0,
    "pageCount" INTEGER NOT NULL DEFAULT 0,
    "limit" INTEGER,
    "error" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PollingRun_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PollingCursor_accountId_source_resource_key" ON "PollingCursor"("accountId", "source", "resource");
CREATE INDEX "PollingCursor_accountId_idx" ON "PollingCursor"("accountId");
CREATE INDEX "PollingCursor_source_resource_idx" ON "PollingCursor"("source", "resource");
CREATE INDEX "PollingCursor_status_idx" ON "PollingCursor"("status");

CREATE INDEX "PollingRun_accountId_idx" ON "PollingRun"("accountId");
CREATE INDEX "PollingRun_source_resource_idx" ON "PollingRun"("source", "resource");
CREATE INDEX "PollingRun_status_idx" ON "PollingRun"("status");
CREATE INDEX "PollingRun_mode_idx" ON "PollingRun"("mode");
CREATE INDEX "PollingRun_startedAt_idx" ON "PollingRun"("startedAt");

ALTER TABLE "PollingCursor" ADD CONSTRAINT "PollingCursor_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "IntegrationAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PollingRun" ADD CONSTRAINT "PollingRun_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "IntegrationAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
