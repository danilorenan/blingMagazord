CREATE TYPE "MagazordAuthStrategy" AS ENUM ('BEARER_TOKEN', 'X_API_KEY', 'BASIC_AUTH', 'TOKEN_SECRET', 'CUSTOM_HEADERS', 'QUERY_TOKEN');

ALTER TABLE "IntegrationAccount"
  ADD COLUMN "magazordApiSecretEncrypted" TEXT,
  ADD COLUMN "magazordAuthStrategy" "MagazordAuthStrategy" NOT NULL DEFAULT 'BEARER_TOKEN';
