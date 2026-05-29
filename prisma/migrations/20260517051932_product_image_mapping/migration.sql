-- CreateTable
CREATE TABLE "ProductImageMapping" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "productMappingId" TEXT NOT NULL,
    "variationMappingId" TEXT,
    "blingImageId" TEXT,
    "magazordImageId" TEXT,
    "sourceUrl" TEXT NOT NULL,
    "normalizedSourceUrl" TEXT NOT NULL,
    "sourceHash" TEXT,
    "targetHash" TEXT,
    "position" INTEGER NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "altText" TEXT,
    "mimeType" TEXT,
    "fileExtension" TEXT,
    "width" INTEGER,
    "height" INTEGER,
    "sizeBytes" INTEGER,
    "syncStatus" "SyncStatus" NOT NULL DEFAULT 'PENDING',
    "lastSyncedAt" TIMESTAMP(3),
    "lastError" TEXT,
    "rawBlingPayload" JSONB,
    "rawMagazordPayload" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProductImageMapping_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProductImageMapping_accountId_idx" ON "ProductImageMapping"("accountId");

-- CreateIndex
CREATE INDEX "ProductImageMapping_productMappingId_idx" ON "ProductImageMapping"("productMappingId");

-- CreateIndex
CREATE INDEX "ProductImageMapping_variationMappingId_idx" ON "ProductImageMapping"("variationMappingId");

-- CreateIndex
CREATE INDEX "ProductImageMapping_blingImageId_idx" ON "ProductImageMapping"("blingImageId");

-- CreateIndex
CREATE INDEX "ProductImageMapping_magazordImageId_idx" ON "ProductImageMapping"("magazordImageId");

-- CreateIndex
CREATE INDEX "ProductImageMapping_syncStatus_idx" ON "ProductImageMapping"("syncStatus");

-- CreateIndex
CREATE INDEX "ProductImageMapping_position_idx" ON "ProductImageMapping"("position");

-- CreateIndex
CREATE UNIQUE INDEX "ProductImageMapping_accountId_productMappingId_normalizedSo_key" ON "ProductImageMapping"("accountId", "productMappingId", "normalizedSourceUrl");

-- AddForeignKey
ALTER TABLE "ProductImageMapping" ADD CONSTRAINT "ProductImageMapping_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "IntegrationAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductImageMapping" ADD CONSTRAINT "ProductImageMapping_productMappingId_fkey" FOREIGN KEY ("productMappingId") REFERENCES "ProductMapping"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductImageMapping" ADD CONSTRAINT "ProductImageMapping_variationMappingId_fkey" FOREIGN KEY ("variationMappingId") REFERENCES "ProductVariationMapping"("id") ON DELETE SET NULL ON UPDATE CASCADE;
