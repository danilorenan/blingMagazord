-- CreateEnum
CREATE TYPE "CancellationEventType" AS ENUM ('INVOICE_CANCELED', 'INVOICE_REJECTED', 'INVOICE_DENIED', 'ORDER_CANCELED', 'UNKNOWN');

-- AlterTable
ALTER TABLE "CancellationEvent"
ADD COLUMN "eventType" "CancellationEventType" NOT NULL DEFAULT 'UNKNOWN',
ADD COLUMN "externalEventId" TEXT,
ADD COLUMN "blingInvoiceId" TEXT,
ADD COLUMN "magazordInvoiceId" TEXT,
ADD COLUMN "accessKey" TEXT,
ADD COLUMN "fiscalStatus" TEXT,
ADD COLUMN "eventDate" TIMESTAMP(3),
ADD COLUMN "syncStatus" "SyncStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN "sourceHash" TEXT,
ADD COLUMN "targetHash" TEXT,
ADD COLUMN "rawMagazordResponse" JSONB,
ADD COLUMN "lastSyncedAt" TIMESTAMP(3),
ADD COLUMN "lastError" TEXT,
ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Backfill updatedAt for existing rows then remove default to match Prisma @updatedAt behavior.
ALTER TABLE "CancellationEvent" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- CreateIndex
CREATE UNIQUE INDEX "CancellationEvent_accountId_eventType_accessKey_key" ON "CancellationEvent"("accountId", "eventType", "accessKey");

-- CreateIndex
CREATE UNIQUE INDEX "CancellationEvent_accountId_externalEventId_key" ON "CancellationEvent"("accountId", "externalEventId");

-- CreateIndex
CREATE UNIQUE INDEX "CancellationEvent_accountId_blingInvoiceId_eventType_key" ON "CancellationEvent"("accountId", "blingInvoiceId", "eventType");

-- CreateIndex
CREATE INDEX "CancellationEvent_accessKey_idx" ON "CancellationEvent"("accessKey");

-- CreateIndex
CREATE INDEX "CancellationEvent_eventType_idx" ON "CancellationEvent"("eventType");

-- CreateIndex
CREATE INDEX "CancellationEvent_syncStatus_idx" ON "CancellationEvent"("syncStatus");

-- CreateIndex
CREATE INDEX "CancellationEvent_sourceHash_idx" ON "CancellationEvent"("sourceHash");

-- CreateIndex
CREATE INDEX "CancellationEvent_targetHash_idx" ON "CancellationEvent"("targetHash");
