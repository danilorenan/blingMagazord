-- CreateEnum
CREATE TYPE "PilotRunStatus" AS ENUM ('DRAFT', 'READY', 'RUNNING', 'PAUSED', 'ABORTED', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "PilotRunMode" AS ENUM ('DRY_RUN_ONLY', 'REAL_CONTROLLED');

-- CreateEnum
CREATE TYPE "PilotRunStepStatus" AS ENUM ('PENDING', 'READY', 'RUNNING', 'PASSED', 'FAILED', 'SKIPPED', 'MANUAL_VERIFICATION_REQUIRED');

-- CreateTable
CREATE TABLE "PilotRun" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "status" "PilotRunStatus" NOT NULL DEFAULT 'DRAFT',
    "mode" "PilotRunMode" NOT NULL DEFAULT 'DRY_RUN_ONLY',
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "abortedAt" TIMESTAMP(3),
    "abortReason" TEXT,
    "createdBy" TEXT,
    "accountSlug" TEXT,
    "allowedSkus" JSONB,
    "allowedMagazordOrderIds" JSONB,
    "allowedBlingInvoiceIds" JSONB,
    "allowedAccessKeys" JSONB,
    "preflightSnapshot" JSONB,
    "finalReport" JSONB,
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PilotRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PilotRunStep" (
    "id" TEXT NOT NULL,
    "pilotRunId" TEXT NOT NULL,
    "stepKey" TEXT NOT NULL,
    "status" "PilotRunStepStatus" NOT NULL DEFAULT 'PENDING',
    "stepOrder" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "requiresConfirmation" BOOLEAN NOT NULL DEFAULT false,
    "requiresManualVerification" BOOLEAN NOT NULL DEFAULT false,
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "lastError" TEXT,
    "result" JSONB,
    "dryRunResult" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PilotRunStep_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PilotRun_accountId_idx" ON "PilotRun"("accountId");
CREATE INDEX "PilotRun_status_idx" ON "PilotRun"("status");
CREATE INDEX "PilotRun_mode_idx" ON "PilotRun"("mode");
CREATE INDEX "PilotRun_createdAt_idx" ON "PilotRun"("createdAt");
CREATE UNIQUE INDEX "PilotRunStep_pilotRunId_stepKey_key" ON "PilotRunStep"("pilotRunId", "stepKey");
CREATE INDEX "PilotRunStep_status_idx" ON "PilotRunStep"("status");
CREATE INDEX "PilotRunStep_stepKey_idx" ON "PilotRunStep"("stepKey");

-- AddForeignKey
ALTER TABLE "PilotRun" ADD CONSTRAINT "PilotRun_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "IntegrationAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PilotRunStep" ADD CONSTRAINT "PilotRunStep_pilotRunId_fkey" FOREIGN KEY ("pilotRunId") REFERENCES "PilotRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;
