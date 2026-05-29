-- AlterTable
ALTER TABLE "PriceSyncHistory"
ADD COLUMN "productMappingId" TEXT,
ADD COLUMN "variationMappingId" TEXT,
ADD COLUMN "oldPromotionalPrice" DECIMAL(18,4),
ADD COLUMN "newPromotionalPrice" DECIMAL(18,4),
ADD COLUMN "oldCostPrice" DECIMAL(18,4),
ADD COLUMN "newCostPrice" DECIMAL(18,4),
ADD COLUMN "action" TEXT,
ADD COLUMN "sourceHash" TEXT,
ADD COLUMN "targetHash" TEXT,
ADD COLUMN "rawPayload" JSONB,
ADD COLUMN "requestId" TEXT;

-- CreateIndex
CREATE INDEX "PriceSyncHistory_productMappingId_idx" ON "PriceSyncHistory"("productMappingId");

-- CreateIndex
CREATE INDEX "PriceSyncHistory_variationMappingId_idx" ON "PriceSyncHistory"("variationMappingId");

-- CreateIndex
CREATE INDEX "PriceSyncHistory_sourceHash_idx" ON "PriceSyncHistory"("sourceHash");

-- CreateIndex
CREATE INDEX "PriceSyncHistory_targetHash_idx" ON "PriceSyncHistory"("targetHash");
