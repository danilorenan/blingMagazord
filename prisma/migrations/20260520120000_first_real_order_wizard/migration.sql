-- CreateEnum
CREATE TYPE "FirstRealOrderWizardStatus" AS ENUM (
  'CREATED',
  'PRECHECKING',
  'WAITING_FOR_ORDER_SELECTION',
  'ORDER_PREVIEWED',
  'WAITING_FOR_SKU_MAPPING',
  'ORDER_PREPARED',
  'DRY_RUN_READY',
  'DRY_RUN_PASSED',
  'READY_FOR_PROMOTION',
  'PROMOTED_REAL_CONTROLLED',
  'READY_FOR_REAL_EXECUTION',
  'REAL_EXECUTION_DONE',
  'MANUAL_VERIFICATION_PENDING',
  'COMPLETED',
  'PAUSED',
  'ABORTED',
  'FAILED'
);

-- CreateEnum
CREATE TYPE "FirstRealOrderWizardMode" AS ENUM (
  'ASSISTED_DRY_RUN',
  'ASSISTED_REAL_CONTROLLED'
);

-- CreateTable
CREATE TABLE "FirstRealOrderWizardSession" (
  "id" TEXT NOT NULL,
  "accountId" TEXT NOT NULL,
  "accountSlug" TEXT,
  "magazordOrderId" TEXT NOT NULL,
  "pilotRunId" TEXT,
  "status" "FirstRealOrderWizardStatus" NOT NULL DEFAULT 'CREATED',
  "mode" "FirstRealOrderWizardMode" NOT NULL DEFAULT 'ASSISTED_DRY_RUN',
  "allowedSkus" JSONB,
  "detectedSkus" JSONB,
  "checklist" JSONB,
  "lastPreviewAt" TIMESTAMP(3),
  "preparedAt" TIMESTAMP(3),
  "dryRunAt" TIMESTAMP(3),
  "promotedAt" TIMESTAMP(3),
  "realExecutedAt" TIMESTAMP(3),
  "manualVerifiedAt" TIMESTAMP(3),
  "finalReport" JSONB,
  "blockers" JSONB,
  "warnings" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "FirstRealOrderWizardSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FirstRealOrderWizardSession_accountId_idx" ON "FirstRealOrderWizardSession"("accountId");
CREATE INDEX "FirstRealOrderWizardSession_pilotRunId_idx" ON "FirstRealOrderWizardSession"("pilotRunId");
CREATE INDEX "FirstRealOrderWizardSession_magazordOrderId_idx" ON "FirstRealOrderWizardSession"("magazordOrderId");
CREATE INDEX "FirstRealOrderWizardSession_status_idx" ON "FirstRealOrderWizardSession"("status");
CREATE INDEX "FirstRealOrderWizardSession_mode_idx" ON "FirstRealOrderWizardSession"("mode");
CREATE INDEX "FirstRealOrderWizardSession_createdAt_idx" ON "FirstRealOrderWizardSession"("createdAt");

-- AddForeignKey
ALTER TABLE "FirstRealOrderWizardSession"
ADD CONSTRAINT "FirstRealOrderWizardSession_accountId_fkey"
FOREIGN KEY ("accountId") REFERENCES "IntegrationAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
