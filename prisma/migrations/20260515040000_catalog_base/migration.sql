CREATE TYPE "AttributeType" AS ENUM ('TEXT', 'NUMBER', 'BOOLEAN', 'SELECT', 'MULTI_SELECT', 'UNKNOWN');

ALTER TABLE "CategoryMapping"
  ALTER COLUMN "blingCategoryId" DROP NOT NULL,
  ADD COLUMN "parentBlingCategoryId" TEXT,
  ADD COLUMN "parentMagazordCategoryId" TEXT,
  ADD COLUMN "normalizedName" TEXT,
  ADD COLUMN "normalizedPath" TEXT,
  ADD COLUMN "sourceHash" TEXT,
  ADD COLUMN "targetHash" TEXT,
  ADD COLUMN "rawBlingPayload" JSONB,
  ADD COLUMN "rawMagazordPayload" JSONB;

UPDATE "CategoryMapping"
SET
  "normalizedName" = lower(trim("name")),
  "normalizedPath" = CASE WHEN "path" IS NULL THEN NULL ELSE lower(trim("path")) END
WHERE "normalizedName" IS NULL;

ALTER TABLE "CategoryMapping"
  ALTER COLUMN "normalizedName" SET NOT NULL;

DROP INDEX IF EXISTS "CategoryMapping_accountId_blingCategoryId_key";
DROP INDEX IF EXISTS "CategoryMapping_accountId_magazordCategoryId_key";

CREATE UNIQUE INDEX "CategoryMapping_accountId_blingCategoryId_key"
  ON "CategoryMapping"("accountId", "blingCategoryId");

CREATE UNIQUE INDEX "CategoryMapping_accountId_magazordCategoryId_key"
  ON "CategoryMapping"("accountId", "magazordCategoryId");

CREATE UNIQUE INDEX "CategoryMapping_accountId_normalizedPath_key"
  ON "CategoryMapping"("accountId", "normalizedPath");

CREATE INDEX "CategoryMapping_accountId_normalizedName_idx"
  ON "CategoryMapping"("accountId", "normalizedName");

ALTER TABLE "BrandMapping"
  ADD COLUMN "normalizedName" TEXT,
  ADD COLUMN "sourceHash" TEXT,
  ADD COLUMN "targetHash" TEXT,
  ADD COLUMN "rawBlingPayload" JSONB,
  ADD COLUMN "rawMagazordPayload" JSONB;

UPDATE "BrandMapping"
SET "normalizedName" = lower(trim("name"))
WHERE "normalizedName" IS NULL;

ALTER TABLE "BrandMapping"
  ALTER COLUMN "normalizedName" SET NOT NULL;

DROP INDEX IF EXISTS "BrandMapping_accountId_name_key";

CREATE UNIQUE INDEX "BrandMapping_accountId_normalizedName_key"
  ON "BrandMapping"("accountId", "normalizedName");

CREATE INDEX "BrandMapping_accountId_blingBrandId_idx"
  ON "BrandMapping"("accountId", "blingBrandId");

CREATE INDEX "BrandMapping_accountId_magazordBrandId_idx"
  ON "BrandMapping"("accountId", "magazordBrandId");

CREATE TABLE "AttributeMapping" (
  "id" TEXT NOT NULL,
  "accountId" TEXT NOT NULL,
  "blingAttributeId" TEXT,
  "magazordAttributeId" TEXT,
  "name" TEXT NOT NULL,
  "normalizedName" TEXT NOT NULL,
  "type" "AttributeType" NOT NULL DEFAULT 'UNKNOWN',
  "values" JSONB,
  "syncStatus" "SyncStatus" NOT NULL DEFAULT 'PENDING',
  "lastSyncedAt" TIMESTAMP(3),
  "lastError" TEXT,
  "sourceHash" TEXT,
  "targetHash" TEXT,
  "rawBlingPayload" JSONB,
  "rawMagazordPayload" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AttributeMapping_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AttributeMapping_accountId_normalizedName_key"
  ON "AttributeMapping"("accountId", "normalizedName");

CREATE INDEX "AttributeMapping_accountId_blingAttributeId_idx"
  ON "AttributeMapping"("accountId", "blingAttributeId");

CREATE INDEX "AttributeMapping_accountId_magazordAttributeId_idx"
  ON "AttributeMapping"("accountId", "magazordAttributeId");

CREATE INDEX "AttributeMapping_syncStatus_idx"
  ON "AttributeMapping"("syncStatus");

ALTER TABLE "AttributeMapping"
  ADD CONSTRAINT "AttributeMapping_accountId_fkey"
  FOREIGN KEY ("accountId") REFERENCES "IntegrationAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "CategoryAttributeMapping" (
  "id" TEXT NOT NULL,
  "accountId" TEXT NOT NULL,
  "categoryMappingId" TEXT NOT NULL,
  "attributeMappingId" TEXT NOT NULL,
  "required" BOOLEAN NOT NULL DEFAULT false,
  "position" INTEGER,
  "rawPayload" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CategoryAttributeMapping_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CategoryAttributeMapping_categoryMappingId_attributeMappingId_key"
  ON "CategoryAttributeMapping"("categoryMappingId", "attributeMappingId");

CREATE INDEX "CategoryAttributeMapping_accountId_idx"
  ON "CategoryAttributeMapping"("accountId");

CREATE INDEX "CategoryAttributeMapping_categoryMappingId_idx"
  ON "CategoryAttributeMapping"("categoryMappingId");

CREATE INDEX "CategoryAttributeMapping_attributeMappingId_idx"
  ON "CategoryAttributeMapping"("attributeMappingId");

ALTER TABLE "CategoryAttributeMapping"
  ADD CONSTRAINT "CategoryAttributeMapping_accountId_fkey"
  FOREIGN KEY ("accountId") REFERENCES "IntegrationAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CategoryAttributeMapping"
  ADD CONSTRAINT "CategoryAttributeMapping_categoryMappingId_fkey"
  FOREIGN KEY ("categoryMappingId") REFERENCES "CategoryMapping"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CategoryAttributeMapping"
  ADD CONSTRAINT "CategoryAttributeMapping_attributeMappingId_fkey"
  FOREIGN KEY ("attributeMappingId") REFERENCES "AttributeMapping"("id") ON DELETE CASCADE ON UPDATE CASCADE;
