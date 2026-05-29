-- CreateEnum
CREATE TYPE "SyncStatus" AS ENUM ('PENDING', 'VALIDATING', 'CREATING', 'UPDATING', 'SYNCED', 'ERROR', 'DISABLED', 'SKIPPED');
CREATE TYPE "OrderSyncStatus" AS ENUM ('NEW', 'IMPORTING', 'IMPORTED_TO_BLING', 'WAITING_INVOICE', 'INVOICED', 'INVOICE_SENT_TO_MAGAZORD', 'CANCELLED', 'ERROR', 'SKIPPED');
CREATE TYPE "InvoiceStatus" AS ENUM ('WAITING', 'ISSUED', 'AUTHORIZED', 'SENT_TO_MAGAZORD', 'CANCELLED', 'REJECTED', 'ERROR', 'SKIPPED');
CREATE TYPE "SyncDirection" AS ENUM ('BLING_TO_MAGAZORD', 'MAGAZORD_TO_BLING', 'INTERNAL');
CREATE TYPE "SyncLogStatus" AS ENUM ('SUCCESS', 'ERROR', 'WARNING', 'INFO', 'RETRYING', 'SKIPPED');
CREATE TYPE "CancellationSource" AS ENUM ('BLING', 'MAGAZORD', 'MIDDLEWARE');
CREATE TYPE "JobAttemptStatus" AS ENUM ('PENDING', 'RUNNING', 'SUCCESS', 'ERROR', 'RETRYING', 'DEAD');
CREATE TYPE "IdempotencyStatus" AS ENUM ('LOCKED', 'COMPLETED', 'FAILED', 'EXPIRED');
CREATE TYPE "ProductType" AS ENUM ('SIMPLE', 'VARIATION_PARENT', 'VARIATION_CHILD', 'KIT', 'UNKNOWN');

-- CreateTable
CREATE TABLE "IntegrationAccount" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "blingAccessTokenEncrypted" TEXT,
    "blingRefreshTokenEncrypted" TEXT,
    "blingTokenExpiresAt" TIMESTAMP(3),
    "blingClientIdEncrypted" TEXT,
    "blingClientSecretEncrypted" TEXT,
    "magazordBaseUrl" TEXT,
    "magazordApiTokenEncrypted" TEXT,
    "settings" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "IntegrationAccount_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ProductMapping" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "blingProductId" TEXT,
    "magazordProductId" TEXT,
    "sku" TEXT NOT NULL,
    "productType" "ProductType" NOT NULL DEFAULT 'UNKNOWN',
    "syncStatus" "SyncStatus" NOT NULL DEFAULT 'PENDING',
    "lastSyncedAt" TIMESTAMP(3),
    "lastError" TEXT,
    "sourceHash" TEXT,
    "targetHash" TEXT,
    "rawBlingPayload" JSONB,
    "rawMagazordPayload" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ProductMapping_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ProductVariationMapping" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "productMappingId" TEXT NOT NULL,
    "parentSku" TEXT NOT NULL,
    "variationSku" TEXT NOT NULL,
    "blingVariationId" TEXT,
    "magazordVariationId" TEXT,
    "attributes" JSONB,
    "syncStatus" "SyncStatus" NOT NULL DEFAULT 'PENDING',
    "lastSyncedAt" TIMESTAMP(3),
    "lastError" TEXT,
    "sourceHash" TEXT,
    "targetHash" TEXT,
    "rawBlingPayload" JSONB,
    "rawMagazordPayload" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ProductVariationMapping_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CategoryMapping" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "blingCategoryId" TEXT NOT NULL,
    "magazordCategoryId" TEXT,
    "name" TEXT NOT NULL,
    "path" TEXT,
    "syncStatus" "SyncStatus" NOT NULL DEFAULT 'PENDING',
    "lastSyncedAt" TIMESTAMP(3),
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CategoryMapping_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BrandMapping" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "blingBrandId" TEXT,
    "magazordBrandId" TEXT,
    "name" TEXT NOT NULL,
    "syncStatus" "SyncStatus" NOT NULL DEFAULT 'PENDING',
    "lastSyncedAt" TIMESTAMP(3),
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "BrandMapping_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PriceSyncHistory" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "oldPrice" DECIMAL(18,4),
    "newPrice" DECIMAL(18,4) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'BRL',
    "status" "SyncStatus" NOT NULL DEFAULT 'PENDING',
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PriceSyncHistory_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "StockSyncHistory" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "oldStock" DECIMAL(18,4),
    "newStock" DECIMAL(18,4) NOT NULL,
    "status" "SyncStatus" NOT NULL DEFAULT 'PENDING',
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StockSyncHistory_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OrderMapping" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "magazordOrderId" TEXT NOT NULL,
    "magazordOrderNumber" TEXT,
    "blingOrderId" TEXT,
    "blingOrderNumber" TEXT,
    "status" "OrderSyncStatus" NOT NULL DEFAULT 'NEW',
    "importedAt" TIMESTAMP(3),
    "lastError" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "rawMagazordOrder" JSONB,
    "rawBlingResponse" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "OrderMapping_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OrderItemMapping" (
    "id" TEXT NOT NULL,
    "orderMappingId" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "blingProductId" TEXT,
    "magazordItemId" TEXT,
    "quantity" DECIMAL(18,4) NOT NULL,
    "unitPrice" DECIMAL(18,4) NOT NULL,
    "discount" DECIMAL(18,4),
    "total" DECIMAL(18,4) NOT NULL,
    "rawPayload" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "OrderItemMapping_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "InvoiceMapping" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "orderMappingId" TEXT NOT NULL,
    "blingInvoiceId" TEXT,
    "magazordInvoiceId" TEXT,
    "invoiceNumber" TEXT,
    "invoiceSeries" TEXT,
    "accessKey" TEXT,
    "xml" TEXT,
    "status" "InvoiceStatus" NOT NULL DEFAULT 'WAITING',
    "issuedAt" TIMESTAMP(3),
    "syncedToMagazordAt" TIMESTAMP(3),
    "lastError" TEXT,
    "rawBlingPayload" JSONB,
    "rawMagazordResponse" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "InvoiceMapping_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CancellationEvent" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "orderMappingId" TEXT,
    "invoiceMappingId" TEXT,
    "source" "CancellationSource" NOT NULL,
    "reason" TEXT,
    "status" "SyncStatus" NOT NULL DEFAULT 'PENDING',
    "rawPayload" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CancellationEvent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SyncLog" (
    "id" TEXT NOT NULL,
    "accountId" TEXT,
    "entity" TEXT NOT NULL,
    "entityId" TEXT,
    "action" TEXT NOT NULL,
    "direction" "SyncDirection" NOT NULL,
    "status" "SyncLogStatus" NOT NULL,
    "message" TEXT NOT NULL,
    "requestPayload" JSONB,
    "responsePayload" JSONB,
    "errorCode" TEXT,
    "errorStack" TEXT,
    "retryable" BOOLEAN,
    "requestId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SyncLog_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "JobAttempt" (
    "id" TEXT NOT NULL,
    "accountId" TEXT,
    "jobName" TEXT NOT NULL,
    "queueName" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" TEXT,
    "status" "JobAttemptStatus" NOT NULL DEFAULT 'PENDING',
    "attemptNumber" INTEGER NOT NULL,
    "maxAttempts" INTEGER NOT NULL,
    "nextRetryAt" TIMESTAMP(3),
    "lastError" TEXT,
    "payload" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "JobAttempt_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "IdempotencyKey" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" TEXT,
    "status" "IdempotencyStatus" NOT NULL DEFAULT 'LOCKED',
    "lockedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "IdempotencyKey_pkey" PRIMARY KEY ("id")
);

-- Unique constraints and indexes
CREATE UNIQUE INDEX "IntegrationAccount_slug_key" ON "IntegrationAccount"("slug");
CREATE UNIQUE INDEX "ProductMapping_accountId_sku_key" ON "ProductMapping"("accountId", "sku");
CREATE INDEX "ProductMapping_accountId_blingProductId_idx" ON "ProductMapping"("accountId", "blingProductId");
CREATE INDEX "ProductMapping_accountId_magazordProductId_idx" ON "ProductMapping"("accountId", "magazordProductId");
CREATE INDEX "ProductMapping_syncStatus_idx" ON "ProductMapping"("syncStatus");
CREATE UNIQUE INDEX "ProductVariationMapping_accountId_variationSku_key" ON "ProductVariationMapping"("accountId", "variationSku");
CREATE INDEX "ProductVariationMapping_productMappingId_idx" ON "ProductVariationMapping"("productMappingId");
CREATE INDEX "ProductVariationMapping_syncStatus_idx" ON "ProductVariationMapping"("syncStatus");
CREATE UNIQUE INDEX "CategoryMapping_accountId_blingCategoryId_key" ON "CategoryMapping"("accountId", "blingCategoryId");
CREATE UNIQUE INDEX "CategoryMapping_accountId_magazordCategoryId_key" ON "CategoryMapping"("accountId", "magazordCategoryId");
CREATE INDEX "CategoryMapping_syncStatus_idx" ON "CategoryMapping"("syncStatus");
CREATE UNIQUE INDEX "BrandMapping_accountId_name_key" ON "BrandMapping"("accountId", "name");
CREATE INDEX "BrandMapping_syncStatus_idx" ON "BrandMapping"("syncStatus");
CREATE INDEX "PriceSyncHistory_accountId_sku_idx" ON "PriceSyncHistory"("accountId", "sku");
CREATE INDEX "PriceSyncHistory_createdAt_idx" ON "PriceSyncHistory"("createdAt");
CREATE INDEX "StockSyncHistory_accountId_sku_idx" ON "StockSyncHistory"("accountId", "sku");
CREATE INDEX "StockSyncHistory_createdAt_idx" ON "StockSyncHistory"("createdAt");
CREATE UNIQUE INDEX "OrderMapping_accountId_magazordOrderId_key" ON "OrderMapping"("accountId", "magazordOrderId");
CREATE UNIQUE INDEX "OrderMapping_accountId_idempotencyKey_key" ON "OrderMapping"("accountId", "idempotencyKey");
CREATE INDEX "OrderMapping_accountId_blingOrderId_idx" ON "OrderMapping"("accountId", "blingOrderId");
CREATE INDEX "OrderMapping_status_idx" ON "OrderMapping"("status");
CREATE INDEX "OrderItemMapping_orderMappingId_idx" ON "OrderItemMapping"("orderMappingId");
CREATE INDEX "OrderItemMapping_sku_idx" ON "OrderItemMapping"("sku");
CREATE UNIQUE INDEX "InvoiceMapping_accountId_accessKey_key" ON "InvoiceMapping"("accountId", "accessKey");
CREATE INDEX "InvoiceMapping_orderMappingId_idx" ON "InvoiceMapping"("orderMappingId");
CREATE INDEX "InvoiceMapping_status_idx" ON "InvoiceMapping"("status");
CREATE INDEX "CancellationEvent_accountId_idx" ON "CancellationEvent"("accountId");
CREATE INDEX "CancellationEvent_orderMappingId_idx" ON "CancellationEvent"("orderMappingId");
CREATE INDEX "CancellationEvent_invoiceMappingId_idx" ON "CancellationEvent"("invoiceMappingId");
CREATE INDEX "SyncLog_accountId_idx" ON "SyncLog"("accountId");
CREATE INDEX "SyncLog_entity_entityId_idx" ON "SyncLog"("entity", "entityId");
CREATE INDEX "SyncLog_status_idx" ON "SyncLog"("status");
CREATE INDEX "SyncLog_action_idx" ON "SyncLog"("action");
CREATE INDEX "SyncLog_createdAt_idx" ON "SyncLog"("createdAt");
CREATE INDEX "JobAttempt_accountId_idx" ON "JobAttempt"("accountId");
CREATE INDEX "JobAttempt_jobName_idx" ON "JobAttempt"("jobName");
CREATE INDEX "JobAttempt_status_idx" ON "JobAttempt"("status");
CREATE INDEX "JobAttempt_nextRetryAt_idx" ON "JobAttempt"("nextRetryAt");
CREATE INDEX "JobAttempt_entity_entityId_idx" ON "JobAttempt"("entity", "entityId");
CREATE UNIQUE INDEX "IdempotencyKey_accountId_scope_key_key" ON "IdempotencyKey"("accountId", "scope", "key");
CREATE INDEX "IdempotencyKey_status_idx" ON "IdempotencyKey"("status");
CREATE INDEX "IdempotencyKey_expiresAt_idx" ON "IdempotencyKey"("expiresAt");

-- Foreign keys
ALTER TABLE "ProductMapping" ADD CONSTRAINT "ProductMapping_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "IntegrationAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProductVariationMapping" ADD CONSTRAINT "ProductVariationMapping_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "IntegrationAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProductVariationMapping" ADD CONSTRAINT "ProductVariationMapping_productMappingId_fkey" FOREIGN KEY ("productMappingId") REFERENCES "ProductMapping"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CategoryMapping" ADD CONSTRAINT "CategoryMapping_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "IntegrationAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BrandMapping" ADD CONSTRAINT "BrandMapping_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "IntegrationAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PriceSyncHistory" ADD CONSTRAINT "PriceSyncHistory_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "IntegrationAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StockSyncHistory" ADD CONSTRAINT "StockSyncHistory_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "IntegrationAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OrderMapping" ADD CONSTRAINT "OrderMapping_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "IntegrationAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OrderItemMapping" ADD CONSTRAINT "OrderItemMapping_orderMappingId_fkey" FOREIGN KEY ("orderMappingId") REFERENCES "OrderMapping"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "InvoiceMapping" ADD CONSTRAINT "InvoiceMapping_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "IntegrationAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "InvoiceMapping" ADD CONSTRAINT "InvoiceMapping_orderMappingId_fkey" FOREIGN KEY ("orderMappingId") REFERENCES "OrderMapping"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CancellationEvent" ADD CONSTRAINT "CancellationEvent_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "IntegrationAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CancellationEvent" ADD CONSTRAINT "CancellationEvent_orderMappingId_fkey" FOREIGN KEY ("orderMappingId") REFERENCES "OrderMapping"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CancellationEvent" ADD CONSTRAINT "CancellationEvent_invoiceMappingId_fkey" FOREIGN KEY ("invoiceMappingId") REFERENCES "InvoiceMapping"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "SyncLog" ADD CONSTRAINT "SyncLog_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "IntegrationAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "JobAttempt" ADD CONSTRAINT "JobAttempt_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "IntegrationAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "IdempotencyKey" ADD CONSTRAINT "IdempotencyKey_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "IntegrationAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
