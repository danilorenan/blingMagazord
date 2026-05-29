-- AlterTable
ALTER TABLE "StockSyncHistory"
ADD COLUMN "productMappingId" TEXT,
ADD COLUMN "variationMappingId" TEXT,
ADD COLUMN "reservedStock" DECIMAL(18,4),
ADD COLUMN "availableStock" DECIMAL(18,4),
ADD COLUMN "warehouseId" TEXT,
ADD COLUMN "warehouseName" TEXT,
ADD COLUMN "action" TEXT,
ADD COLUMN "sourceHash" TEXT,
ADD COLUMN "targetHash" TEXT,
ADD COLUMN "rawPayload" JSONB,
ADD COLUMN "requestId" TEXT;

-- CreateIndex
CREATE INDEX "StockSyncHistory_productMappingId_idx" ON "StockSyncHistory"("productMappingId");

-- CreateIndex
CREATE INDEX "StockSyncHistory_variationMappingId_idx" ON "StockSyncHistory"("variationMappingId");

-- CreateIndex
CREATE INDEX "StockSyncHistory_warehouseId_idx" ON "StockSyncHistory"("warehouseId");

-- CreateIndex
CREATE INDEX "StockSyncHistory_sourceHash_idx" ON "StockSyncHistory"("sourceHash");

-- CreateIndex
CREATE INDEX "StockSyncHistory_targetHash_idx" ON "StockSyncHistory"("targetHash");
