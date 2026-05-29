-- Extend order mappings for Magazord order preparation/readiness.
ALTER TABLE "OrderMapping"
  ADD COLUMN "syncStatus" "SyncStatus" NOT NULL DEFAULT 'PENDING',
  ADD COLUMN "customerDocument" TEXT,
  ADD COLUMN "customerName" TEXT,
  ADD COLUMN "customerEmail" TEXT,
  ADD COLUMN "totalAmount" DECIMAL(18, 4),
  ADD COLUMN "sourceHash" TEXT,
  ADD COLUMN "targetHash" TEXT,
  ADD COLUMN "lastSyncedAt" TIMESTAMP(3);

ALTER TABLE "OrderItemMapping"
  ADD COLUMN "accountId" TEXT,
  ADD COLUMN "externalItemId" TEXT,
  ADD COLUMN "productMappingId" TEXT,
  ADD COLUMN "variationMappingId" TEXT,
  ADD COLUMN "name" TEXT,
  ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

UPDATE "OrderItemMapping"
SET "externalItemId" = "magazordItemId"
WHERE "externalItemId" IS NULL AND "magazordItemId" IS NOT NULL;

CREATE INDEX "OrderMapping_syncStatus_idx" ON "OrderMapping"("syncStatus");
CREATE INDEX "OrderMapping_sourceHash_idx" ON "OrderMapping"("sourceHash");
CREATE INDEX "OrderMapping_targetHash_idx" ON "OrderMapping"("targetHash");
CREATE INDEX "OrderItemMapping_accountId_idx" ON "OrderItemMapping"("accountId");
CREATE INDEX "OrderItemMapping_externalItemId_idx" ON "OrderItemMapping"("externalItemId");
CREATE INDEX "OrderItemMapping_productMappingId_idx" ON "OrderItemMapping"("productMappingId");
CREATE INDEX "OrderItemMapping_variationMappingId_idx" ON "OrderItemMapping"("variationMappingId");
CREATE UNIQUE INDEX "OrderItemMapping_orderMappingId_externalItemId_key" ON "OrderItemMapping"("orderMappingId", "externalItemId");
