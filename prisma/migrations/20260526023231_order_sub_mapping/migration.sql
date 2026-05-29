-- CreateEnum
CREATE TYPE "OrderSubMappingStatus" AS ENUM (
  'PENDING',
  'READY',
  'BLOCKED',
  'IMPORTED_TO_BLING',
  'LINKED_AFTER_PROVIDER_SUCCESS',
  'ERROR',
  'CANCELED_MANUALLY'
);

-- CreateTable
CREATE TABLE "OrderSubMapping" (
  "id" TEXT NOT NULL,
  "sourceMagazordAccountId" TEXT NOT NULL,
  "targetBlingAccountId" TEXT,
  "targetBlingAccountSlug" TEXT NOT NULL,
  "magazordOrderId" TEXT NOT NULL,
  "magazordOrderNumber" TEXT,
  "depositId" TEXT NOT NULL,
  "depositName" TEXT,
  "numeroLoja" TEXT NOT NULL,
  "blingOrderId" TEXT,
  "blingOrderNumber" TEXT,
  "status" "OrderSubMappingStatus" NOT NULL DEFAULT 'PENDING',
  "totalProdutos" DECIMAL(18,4),
  "totalFrete" DECIMAL(18,4),
  "totalVenda" DECIMAL(18,4),
  "itemSkus" JSONB,
  "itemCount" INTEGER,
  "rawSplitPreview" JSONB,
  "lastSyncedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "OrderSubMapping_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "OrderSubMapping_sourceMagazordAccountId_magazordOrderId_de_key" ON "OrderSubMapping"("sourceMagazordAccountId", "magazordOrderId", "depositId", "targetBlingAccountSlug");

-- CreateIndex
CREATE UNIQUE INDEX "OrderSubMapping_targetBlingAccountSlug_numeroLoja_key" ON "OrderSubMapping"("targetBlingAccountSlug", "numeroLoja");

-- CreateIndex
CREATE INDEX "OrderSubMapping_sourceMagazordAccountId_magazordOrderId_idx" ON "OrderSubMapping"("sourceMagazordAccountId", "magazordOrderId");

-- CreateIndex
CREATE INDEX "OrderSubMapping_targetBlingAccountId_idx" ON "OrderSubMapping"("targetBlingAccountId");

-- CreateIndex
CREATE INDEX "OrderSubMapping_targetBlingAccountSlug_idx" ON "OrderSubMapping"("targetBlingAccountSlug");

-- CreateIndex
CREATE INDEX "OrderSubMapping_depositId_idx" ON "OrderSubMapping"("depositId");

-- CreateIndex
CREATE INDEX "OrderSubMapping_status_idx" ON "OrderSubMapping"("status");

-- CreateIndex
CREATE INDEX "OrderSubMapping_blingOrderId_idx" ON "OrderSubMapping"("blingOrderId");

-- AddForeignKey
ALTER TABLE "OrderSubMapping" ADD CONSTRAINT "OrderSubMapping_sourceMagazordAccountId_fkey" FOREIGN KEY ("sourceMagazordAccountId") REFERENCES "IntegrationAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
