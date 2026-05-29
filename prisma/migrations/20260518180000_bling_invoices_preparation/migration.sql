ALTER TABLE "InvoiceMapping"
  ALTER COLUMN "orderMappingId" DROP NOT NULL,
  ADD COLUMN "blingOrderId" TEXT,
  ADD COLUMN "magazordOrderId" TEXT,
  ADD COLUMN "fiscalStatus" TEXT,
  ADD COLUMN "issueDate" TIMESTAMP(3),
  ADD COLUMN "authorizedAt" TIMESTAMP(3),
  ADD COLUMN "canceledAt" TIMESTAMP(3),
  ADD COLUMN "xmlHash" TEXT,
  ADD COLUMN "totalAmount" DECIMAL(18, 4),
  ADD COLUMN "sourceHash" TEXT,
  ADD COLUMN "targetHash" TEXT,
  ADD COLUMN "lastSyncedAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "InvoiceMapping_accountId_blingInvoiceId_key"
  ON "InvoiceMapping"("accountId", "blingInvoiceId");

CREATE INDEX "InvoiceMapping_accountId_blingOrderId_idx" ON "InvoiceMapping"("accountId", "blingOrderId");
CREATE INDEX "InvoiceMapping_xmlHash_idx" ON "InvoiceMapping"("xmlHash");
CREATE INDEX "InvoiceMapping_sourceHash_idx" ON "InvoiceMapping"("sourceHash");
CREATE INDEX "InvoiceMapping_targetHash_idx" ON "InvoiceMapping"("targetHash");
