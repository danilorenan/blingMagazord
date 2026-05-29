--
-- PostgreSQL database dump
--

\restrict pOE3ddlBCy8uIEa02dk9dM5gBWupatQAphgof06IrOKvoI1l6ahiQ8bRepBT8K8

-- Dumped from database version 16.14
-- Dumped by pg_dump version 16.14

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: AttributeType; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."AttributeType" AS ENUM (
    'TEXT',
    'NUMBER',
    'BOOLEAN',
    'SELECT',
    'MULTI_SELECT',
    'UNKNOWN'
);


ALTER TYPE public."AttributeType" OWNER TO postgres;

--
-- Name: BlingOAuthStateStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."BlingOAuthStateStatus" AS ENUM (
    'PENDING',
    'USED',
    'EXPIRED',
    'INVALIDATED'
);


ALTER TYPE public."BlingOAuthStateStatus" OWNER TO postgres;

--
-- Name: CancellationEventType; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."CancellationEventType" AS ENUM (
    'INVOICE_CANCELED',
    'INVOICE_REJECTED',
    'INVOICE_DENIED',
    'ORDER_CANCELED',
    'UNKNOWN'
);


ALTER TYPE public."CancellationEventType" OWNER TO postgres;

--
-- Name: CancellationSource; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."CancellationSource" AS ENUM (
    'BLING',
    'MAGAZORD',
    'MIDDLEWARE'
);


ALTER TYPE public."CancellationSource" OWNER TO postgres;

--
-- Name: FirstRealOrderWizardMode; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."FirstRealOrderWizardMode" AS ENUM (
    'ASSISTED_DRY_RUN',
    'ASSISTED_REAL_CONTROLLED'
);


ALTER TYPE public."FirstRealOrderWizardMode" OWNER TO postgres;

--
-- Name: FirstRealOrderWizardStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."FirstRealOrderWizardStatus" AS ENUM (
    'CREATED',
    'PRECHECKING',
    'WAITING_FOR_ORDER_SELECTION',
    'ORDER_PREVIEWED',
    'WAITING_FOR_SKU_MAPPING',
    'ORDER_PREPARED',
    'DRY_RUN_READY',
    'DRY_RUN_PASSED',
    'READY_FOR_PROMOTION',
    'PROMOTED_REAL_CONTROLLED',
    'READY_FOR_REAL_EXECUTION',
    'REAL_EXECUTION_DONE',
    'MANUAL_VERIFICATION_PENDING',
    'COMPLETED',
    'PAUSED',
    'ABORTED',
    'FAILED'
);


ALTER TYPE public."FirstRealOrderWizardStatus" OWNER TO postgres;

--
-- Name: IdempotencyStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."IdempotencyStatus" AS ENUM (
    'LOCKED',
    'COMPLETED',
    'FAILED',
    'EXPIRED'
);


ALTER TYPE public."IdempotencyStatus" OWNER TO postgres;

--
-- Name: InvoiceStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."InvoiceStatus" AS ENUM (
    'WAITING',
    'ISSUED',
    'AUTHORIZED',
    'SENT_TO_MAGAZORD',
    'CANCELLED',
    'REJECTED',
    'ERROR',
    'SKIPPED'
);


ALTER TYPE public."InvoiceStatus" OWNER TO postgres;

--
-- Name: JobAttemptStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."JobAttemptStatus" AS ENUM (
    'PENDING',
    'RUNNING',
    'SUCCESS',
    'ERROR',
    'RETRYING',
    'DEAD'
);


ALTER TYPE public."JobAttemptStatus" OWNER TO postgres;

--
-- Name: MagazordAuthStrategy; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."MagazordAuthStrategy" AS ENUM (
    'BEARER_TOKEN',
    'X_API_KEY',
    'BASIC_AUTH',
    'TOKEN_SECRET',
    'CUSTOM_HEADERS',
    'QUERY_TOKEN'
);


ALTER TYPE public."MagazordAuthStrategy" OWNER TO postgres;

--
-- Name: OrderSubMappingStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."OrderSubMappingStatus" AS ENUM (
    'PENDING',
    'READY',
    'BLOCKED',
    'IMPORTED_TO_BLING',
    'LINKED_AFTER_PROVIDER_SUCCESS',
    'ERROR',
    'CANCELED_MANUALLY'
);


ALTER TYPE public."OrderSubMappingStatus" OWNER TO postgres;

--
-- Name: OrderSyncStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."OrderSyncStatus" AS ENUM (
    'NEW',
    'IMPORTING',
    'IMPORTED_TO_BLING',
    'WAITING_INVOICE',
    'INVOICED',
    'INVOICE_SENT_TO_MAGAZORD',
    'CANCELLED',
    'ERROR',
    'SKIPPED'
);


ALTER TYPE public."OrderSyncStatus" OWNER TO postgres;

--
-- Name: PilotRunMode; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."PilotRunMode" AS ENUM (
    'DRY_RUN_ONLY',
    'REAL_CONTROLLED'
);


ALTER TYPE public."PilotRunMode" OWNER TO postgres;

--
-- Name: PilotRunStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."PilotRunStatus" AS ENUM (
    'DRAFT',
    'READY',
    'RUNNING',
    'PAUSED',
    'ABORTED',
    'COMPLETED',
    'FAILED'
);


ALTER TYPE public."PilotRunStatus" OWNER TO postgres;

--
-- Name: PilotRunStepStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."PilotRunStepStatus" AS ENUM (
    'PENDING',
    'READY',
    'RUNNING',
    'PASSED',
    'FAILED',
    'SKIPPED',
    'MANUAL_VERIFICATION_REQUIRED'
);


ALTER TYPE public."PilotRunStepStatus" OWNER TO postgres;

--
-- Name: PollingCursorStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."PollingCursorStatus" AS ENUM (
    'IDLE',
    'RUNNING',
    'ERROR'
);


ALTER TYPE public."PollingCursorStatus" OWNER TO postgres;

--
-- Name: PollingResource; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."PollingResource" AS ENUM (
    'ORDERS',
    'INVOICES',
    'FISCAL_EVENTS'
);


ALTER TYPE public."PollingResource" OWNER TO postgres;

--
-- Name: PollingRunMode; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."PollingRunMode" AS ENUM (
    'MANUAL',
    'SCHEDULED'
);


ALTER TYPE public."PollingRunMode" OWNER TO postgres;

--
-- Name: PollingRunStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."PollingRunStatus" AS ENUM (
    'RUNNING',
    'SUCCESS',
    'PARTIAL',
    'ERROR',
    'SKIPPED'
);


ALTER TYPE public."PollingRunStatus" OWNER TO postgres;

--
-- Name: PollingSource; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."PollingSource" AS ENUM (
    'MAGAZORD',
    'BLING'
);


ALTER TYPE public."PollingSource" OWNER TO postgres;

--
-- Name: ProductType; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."ProductType" AS ENUM (
    'SIMPLE',
    'VARIATION_PARENT',
    'VARIATION_CHILD',
    'KIT',
    'UNKNOWN'
);


ALTER TYPE public."ProductType" OWNER TO postgres;

--
-- Name: SyncDirection; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."SyncDirection" AS ENUM (
    'BLING_TO_MAGAZORD',
    'MAGAZORD_TO_BLING',
    'INTERNAL'
);


ALTER TYPE public."SyncDirection" OWNER TO postgres;

--
-- Name: SyncLogStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."SyncLogStatus" AS ENUM (
    'SUCCESS',
    'ERROR',
    'WARNING',
    'INFO',
    'RETRYING',
    'SKIPPED'
);


ALTER TYPE public."SyncLogStatus" OWNER TO postgres;

--
-- Name: SyncStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."SyncStatus" AS ENUM (
    'PENDING',
    'VALIDATING',
    'CREATING',
    'UPDATING',
    'SYNCED',
    'ERROR',
    'DISABLED',
    'SKIPPED'
);


ALTER TYPE public."SyncStatus" OWNER TO postgres;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: AttributeMapping; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."AttributeMapping" (
    id text NOT NULL,
    "accountId" text NOT NULL,
    "blingAttributeId" text,
    "magazordAttributeId" text,
    name text NOT NULL,
    "normalizedName" text NOT NULL,
    type public."AttributeType" DEFAULT 'UNKNOWN'::public."AttributeType" NOT NULL,
    "values" jsonb,
    "syncStatus" public."SyncStatus" DEFAULT 'PENDING'::public."SyncStatus" NOT NULL,
    "lastSyncedAt" timestamp(3) without time zone,
    "lastError" text,
    "sourceHash" text,
    "targetHash" text,
    "rawBlingPayload" jsonb,
    "rawMagazordPayload" jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."AttributeMapping" OWNER TO postgres;

--
-- Name: BlingOAuthState; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."BlingOAuthState" (
    id text NOT NULL,
    "accountId" text NOT NULL,
    "stateHash" text NOT NULL,
    "redirectUri" text NOT NULL,
    status public."BlingOAuthStateStatus" DEFAULT 'PENDING'::public."BlingOAuthStateStatus" NOT NULL,
    "expiresAt" timestamp(3) without time zone NOT NULL,
    "usedAt" timestamp(3) without time zone,
    metadata jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."BlingOAuthState" OWNER TO postgres;

--
-- Name: BrandMapping; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."BrandMapping" (
    id text NOT NULL,
    "accountId" text NOT NULL,
    "blingBrandId" text,
    "magazordBrandId" text,
    name text NOT NULL,
    "syncStatus" public."SyncStatus" DEFAULT 'PENDING'::public."SyncStatus" NOT NULL,
    "lastSyncedAt" timestamp(3) without time zone,
    "lastError" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "normalizedName" text NOT NULL,
    "sourceHash" text,
    "targetHash" text,
    "rawBlingPayload" jsonb,
    "rawMagazordPayload" jsonb
);


ALTER TABLE public."BrandMapping" OWNER TO postgres;

--
-- Name: CancellationEvent; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."CancellationEvent" (
    id text NOT NULL,
    "accountId" text NOT NULL,
    "orderMappingId" text,
    "invoiceMappingId" text,
    source public."CancellationSource" NOT NULL,
    reason text,
    status public."SyncStatus" DEFAULT 'PENDING'::public."SyncStatus" NOT NULL,
    "rawPayload" jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "eventType" public."CancellationEventType" DEFAULT 'UNKNOWN'::public."CancellationEventType" NOT NULL,
    "externalEventId" text,
    "blingInvoiceId" text,
    "magazordInvoiceId" text,
    "accessKey" text,
    "fiscalStatus" text,
    "eventDate" timestamp(3) without time zone,
    "syncStatus" public."SyncStatus" DEFAULT 'PENDING'::public."SyncStatus" NOT NULL,
    "sourceHash" text,
    "targetHash" text,
    "rawMagazordResponse" jsonb,
    "lastSyncedAt" timestamp(3) without time zone,
    "lastError" text,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."CancellationEvent" OWNER TO postgres;

--
-- Name: CategoryAttributeMapping; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."CategoryAttributeMapping" (
    id text NOT NULL,
    "accountId" text NOT NULL,
    "categoryMappingId" text NOT NULL,
    "attributeMappingId" text NOT NULL,
    required boolean DEFAULT false NOT NULL,
    "position" integer,
    "rawPayload" jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."CategoryAttributeMapping" OWNER TO postgres;

--
-- Name: CategoryMapping; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."CategoryMapping" (
    id text NOT NULL,
    "accountId" text NOT NULL,
    "blingCategoryId" text,
    "magazordCategoryId" text,
    name text NOT NULL,
    path text,
    "syncStatus" public."SyncStatus" DEFAULT 'PENDING'::public."SyncStatus" NOT NULL,
    "lastSyncedAt" timestamp(3) without time zone,
    "lastError" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "parentBlingCategoryId" text,
    "parentMagazordCategoryId" text,
    "normalizedName" text NOT NULL,
    "normalizedPath" text,
    "sourceHash" text,
    "targetHash" text,
    "rawBlingPayload" jsonb,
    "rawMagazordPayload" jsonb
);


ALTER TABLE public."CategoryMapping" OWNER TO postgres;

--
-- Name: FirstRealOrderWizardSession; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."FirstRealOrderWizardSession" (
    id text NOT NULL,
    "accountId" text NOT NULL,
    "accountSlug" text,
    "magazordOrderId" text NOT NULL,
    "pilotRunId" text,
    status public."FirstRealOrderWizardStatus" DEFAULT 'CREATED'::public."FirstRealOrderWizardStatus" NOT NULL,
    mode public."FirstRealOrderWizardMode" DEFAULT 'ASSISTED_DRY_RUN'::public."FirstRealOrderWizardMode" NOT NULL,
    "allowedSkus" jsonb,
    "detectedSkus" jsonb,
    checklist jsonb,
    "lastPreviewAt" timestamp(3) without time zone,
    "preparedAt" timestamp(3) without time zone,
    "dryRunAt" timestamp(3) without time zone,
    "promotedAt" timestamp(3) without time zone,
    "realExecutedAt" timestamp(3) without time zone,
    "manualVerifiedAt" timestamp(3) without time zone,
    "finalReport" jsonb,
    blockers jsonb,
    warnings jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."FirstRealOrderWizardSession" OWNER TO postgres;

--
-- Name: IdempotencyKey; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."IdempotencyKey" (
    id text NOT NULL,
    "accountId" text NOT NULL,
    key text NOT NULL,
    scope text NOT NULL,
    entity text NOT NULL,
    "entityId" text,
    status public."IdempotencyStatus" DEFAULT 'LOCKED'::public."IdempotencyStatus" NOT NULL,
    "lockedAt" timestamp(3) without time zone,
    "completedAt" timestamp(3) without time zone,
    "expiresAt" timestamp(3) without time zone,
    metadata jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."IdempotencyKey" OWNER TO postgres;

--
-- Name: IntegrationAccount; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."IntegrationAccount" (
    id text NOT NULL,
    name text NOT NULL,
    slug text NOT NULL,
    active boolean DEFAULT true NOT NULL,
    "blingAccessTokenEncrypted" text,
    "blingRefreshTokenEncrypted" text,
    "blingTokenExpiresAt" timestamp(3) without time zone,
    "blingClientIdEncrypted" text,
    "blingClientSecretEncrypted" text,
    "magazordBaseUrl" text,
    "magazordApiTokenEncrypted" text,
    settings jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "blingTokenType" text,
    "blingScopes" text,
    "blingAuthorizedAt" timestamp(3) without time zone,
    "blingLastRefreshAt" timestamp(3) without time zone,
    "magazordApiSecretEncrypted" text,
    "magazordAuthStrategy" public."MagazordAuthStrategy" DEFAULT 'BEARER_TOKEN'::public."MagazordAuthStrategy" NOT NULL
);


ALTER TABLE public."IntegrationAccount" OWNER TO postgres;

--
-- Name: InvoiceMapping; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."InvoiceMapping" (
    id text NOT NULL,
    "accountId" text NOT NULL,
    "orderMappingId" text,
    "blingInvoiceId" text,
    "magazordInvoiceId" text,
    "invoiceNumber" text,
    "invoiceSeries" text,
    "accessKey" text,
    xml text,
    status public."InvoiceStatus" DEFAULT 'WAITING'::public."InvoiceStatus" NOT NULL,
    "issuedAt" timestamp(3) without time zone,
    "syncedToMagazordAt" timestamp(3) without time zone,
    "lastError" text,
    "rawBlingPayload" jsonb,
    "rawMagazordResponse" jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "blingOrderId" text,
    "magazordOrderId" text,
    "fiscalStatus" text,
    "issueDate" timestamp(3) without time zone,
    "authorizedAt" timestamp(3) without time zone,
    "canceledAt" timestamp(3) without time zone,
    "xmlHash" text,
    "totalAmount" numeric(18,4),
    "sourceHash" text,
    "targetHash" text,
    "lastSyncedAt" timestamp(3) without time zone
);


ALTER TABLE public."InvoiceMapping" OWNER TO postgres;

--
-- Name: JobAttempt; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."JobAttempt" (
    id text NOT NULL,
    "accountId" text,
    "jobName" text NOT NULL,
    "queueName" text NOT NULL,
    entity text NOT NULL,
    "entityId" text,
    status public."JobAttemptStatus" DEFAULT 'PENDING'::public."JobAttemptStatus" NOT NULL,
    "attemptNumber" integer NOT NULL,
    "maxAttempts" integer NOT NULL,
    "nextRetryAt" timestamp(3) without time zone,
    "lastError" text,
    payload jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."JobAttempt" OWNER TO postgres;

--
-- Name: OrderItemMapping; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."OrderItemMapping" (
    id text NOT NULL,
    "orderMappingId" text NOT NULL,
    sku text NOT NULL,
    "blingProductId" text,
    "magazordItemId" text,
    quantity numeric(18,4) NOT NULL,
    "unitPrice" numeric(18,4) NOT NULL,
    discount numeric(18,4),
    total numeric(18,4) NOT NULL,
    "rawPayload" jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "accountId" text,
    "externalItemId" text,
    "productMappingId" text,
    "variationMappingId" text,
    name text,
    "position" integer DEFAULT 0 NOT NULL,
    "updatedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."OrderItemMapping" OWNER TO postgres;

--
-- Name: OrderMapping; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."OrderMapping" (
    id text NOT NULL,
    "accountId" text NOT NULL,
    "magazordOrderId" text NOT NULL,
    "magazordOrderNumber" text,
    "blingOrderId" text,
    "blingOrderNumber" text,
    status public."OrderSyncStatus" DEFAULT 'NEW'::public."OrderSyncStatus" NOT NULL,
    "importedAt" timestamp(3) without time zone,
    "lastError" text,
    "idempotencyKey" text NOT NULL,
    "rawMagazordOrder" jsonb,
    "rawBlingResponse" jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "syncStatus" public."SyncStatus" DEFAULT 'PENDING'::public."SyncStatus" NOT NULL,
    "customerDocument" text,
    "customerName" text,
    "customerEmail" text,
    "totalAmount" numeric(18,4),
    "sourceHash" text,
    "targetHash" text,
    "lastSyncedAt" timestamp(3) without time zone
);


ALTER TABLE public."OrderMapping" OWNER TO postgres;

--
-- Name: OrderSubMapping; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."OrderSubMapping" (
    id text NOT NULL,
    "sourceMagazordAccountId" text NOT NULL,
    "targetBlingAccountId" text,
    "targetBlingAccountSlug" text NOT NULL,
    "magazordOrderId" text NOT NULL,
    "magazordOrderNumber" text,
    "depositId" text NOT NULL,
    "depositName" text,
    "numeroLoja" text NOT NULL,
    "blingOrderId" text,
    "blingOrderNumber" text,
    status public."OrderSubMappingStatus" DEFAULT 'PENDING'::public."OrderSubMappingStatus" NOT NULL,
    "totalProdutos" numeric(18,4),
    "totalFrete" numeric(18,4),
    "totalVenda" numeric(18,4),
    "itemSkus" jsonb,
    "itemCount" integer,
    "rawSplitPreview" jsonb,
    "lastSyncedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."OrderSubMapping" OWNER TO postgres;

--
-- Name: PilotRun; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."PilotRun" (
    id text NOT NULL,
    "accountId" text NOT NULL,
    name text NOT NULL,
    status public."PilotRunStatus" DEFAULT 'DRAFT'::public."PilotRunStatus" NOT NULL,
    mode public."PilotRunMode" DEFAULT 'DRY_RUN_ONLY'::public."PilotRunMode" NOT NULL,
    "startedAt" timestamp(3) without time zone,
    "finishedAt" timestamp(3) without time zone,
    "abortedAt" timestamp(3) without time zone,
    "abortReason" text,
    "createdBy" text,
    "accountSlug" text,
    "allowedSkus" jsonb,
    "allowedMagazordOrderIds" jsonb,
    "allowedBlingInvoiceIds" jsonb,
    "allowedAccessKeys" jsonb,
    "preflightSnapshot" jsonb,
    "finalReport" jsonb,
    "lastError" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."PilotRun" OWNER TO postgres;

--
-- Name: PilotRunStep; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."PilotRunStep" (
    id text NOT NULL,
    "pilotRunId" text NOT NULL,
    "stepKey" text NOT NULL,
    status public."PilotRunStepStatus" DEFAULT 'PENDING'::public."PilotRunStepStatus" NOT NULL,
    "stepOrder" integer NOT NULL,
    title text NOT NULL,
    description text NOT NULL,
    "requiresConfirmation" boolean DEFAULT false NOT NULL,
    "requiresManualVerification" boolean DEFAULT false NOT NULL,
    "startedAt" timestamp(3) without time zone,
    "finishedAt" timestamp(3) without time zone,
    "lastError" text,
    result jsonb,
    "dryRunResult" jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."PilotRunStep" OWNER TO postgres;

--
-- Name: PollingCursor; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."PollingCursor" (
    id text NOT NULL,
    "accountId" text NOT NULL,
    source public."PollingSource" NOT NULL,
    resource public."PollingResource" NOT NULL,
    "cursorValue" text,
    "lastSuccessfulRunAt" timestamp(3) without time zone,
    "lastAttemptedRunAt" timestamp(3) without time zone,
    "lastFetchedUpdatedAt" timestamp(3) without time zone,
    "lastFetchedExternalId" text,
    status public."PollingCursorStatus" DEFAULT 'IDLE'::public."PollingCursorStatus" NOT NULL,
    "lastError" text,
    metadata jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."PollingCursor" OWNER TO postgres;

--
-- Name: PollingRun; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."PollingRun" (
    id text NOT NULL,
    "accountId" text NOT NULL,
    source public."PollingSource" NOT NULL,
    resource public."PollingResource" NOT NULL,
    status public."PollingRunStatus" DEFAULT 'RUNNING'::public."PollingRunStatus" NOT NULL,
    mode public."PollingRunMode" NOT NULL,
    "startedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "finishedAt" timestamp(3) without time zone,
    "windowStart" timestamp(3) without time zone,
    "windowEnd" timestamp(3) without time zone,
    "cursorBefore" text,
    "cursorAfter" text,
    "fetchedCount" integer DEFAULT 0 NOT NULL,
    "enqueuedCount" integer DEFAULT 0 NOT NULL,
    "skippedCount" integer DEFAULT 0 NOT NULL,
    "failedCount" integer DEFAULT 0 NOT NULL,
    "pageCount" integer DEFAULT 0 NOT NULL,
    "limit" integer,
    error text,
    metadata jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."PollingRun" OWNER TO postgres;

--
-- Name: PriceSyncHistory; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."PriceSyncHistory" (
    id text NOT NULL,
    "accountId" text NOT NULL,
    sku text NOT NULL,
    "oldPrice" numeric(18,4),
    "newPrice" numeric(18,4) NOT NULL,
    currency text DEFAULT 'BRL'::text NOT NULL,
    status public."SyncStatus" DEFAULT 'PENDING'::public."SyncStatus" NOT NULL,
    error text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "productMappingId" text,
    "variationMappingId" text,
    "oldPromotionalPrice" numeric(18,4),
    "newPromotionalPrice" numeric(18,4),
    "oldCostPrice" numeric(18,4),
    "newCostPrice" numeric(18,4),
    action text,
    "sourceHash" text,
    "targetHash" text,
    "rawPayload" jsonb,
    "requestId" text
);


ALTER TABLE public."PriceSyncHistory" OWNER TO postgres;

--
-- Name: ProductImageMapping; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."ProductImageMapping" (
    id text NOT NULL,
    "accountId" text NOT NULL,
    "productMappingId" text NOT NULL,
    "variationMappingId" text,
    "blingImageId" text,
    "magazordImageId" text,
    "sourceUrl" text NOT NULL,
    "normalizedSourceUrl" text NOT NULL,
    "sourceHash" text,
    "targetHash" text,
    "position" integer NOT NULL,
    "isPrimary" boolean DEFAULT false NOT NULL,
    "altText" text,
    "mimeType" text,
    "fileExtension" text,
    width integer,
    height integer,
    "sizeBytes" integer,
    "syncStatus" public."SyncStatus" DEFAULT 'PENDING'::public."SyncStatus" NOT NULL,
    "lastSyncedAt" timestamp(3) without time zone,
    "lastError" text,
    "rawBlingPayload" jsonb,
    "rawMagazordPayload" jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."ProductImageMapping" OWNER TO postgres;

--
-- Name: ProductMapping; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."ProductMapping" (
    id text NOT NULL,
    "accountId" text NOT NULL,
    "blingProductId" text,
    "magazordProductId" text,
    sku text NOT NULL,
    "productType" public."ProductType" DEFAULT 'UNKNOWN'::public."ProductType" NOT NULL,
    "syncStatus" public."SyncStatus" DEFAULT 'PENDING'::public."SyncStatus" NOT NULL,
    "lastSyncedAt" timestamp(3) without time zone,
    "lastError" text,
    "sourceHash" text,
    "targetHash" text,
    "rawBlingPayload" jsonb,
    "rawMagazordPayload" jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."ProductMapping" OWNER TO postgres;

--
-- Name: ProductVariationMapping; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."ProductVariationMapping" (
    id text NOT NULL,
    "accountId" text NOT NULL,
    "productMappingId" text NOT NULL,
    "parentSku" text NOT NULL,
    "variationSku" text NOT NULL,
    "blingVariationId" text,
    "magazordVariationId" text,
    attributes jsonb,
    "syncStatus" public."SyncStatus" DEFAULT 'PENDING'::public."SyncStatus" NOT NULL,
    "lastSyncedAt" timestamp(3) without time zone,
    "lastError" text,
    "sourceHash" text,
    "targetHash" text,
    "rawBlingPayload" jsonb,
    "rawMagazordPayload" jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."ProductVariationMapping" OWNER TO postgres;

--
-- Name: StockSyncHistory; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."StockSyncHistory" (
    id text NOT NULL,
    "accountId" text NOT NULL,
    sku text NOT NULL,
    "oldStock" numeric(18,4),
    "newStock" numeric(18,4) NOT NULL,
    status public."SyncStatus" DEFAULT 'PENDING'::public."SyncStatus" NOT NULL,
    error text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "productMappingId" text,
    "variationMappingId" text,
    "reservedStock" numeric(18,4),
    "availableStock" numeric(18,4),
    "warehouseId" text,
    "warehouseName" text,
    action text,
    "sourceHash" text,
    "targetHash" text,
    "rawPayload" jsonb,
    "requestId" text
);


ALTER TABLE public."StockSyncHistory" OWNER TO postgres;

--
-- Name: SyncLog; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."SyncLog" (
    id text NOT NULL,
    "accountId" text,
    entity text NOT NULL,
    "entityId" text,
    action text NOT NULL,
    direction public."SyncDirection" NOT NULL,
    status public."SyncLogStatus" NOT NULL,
    message text NOT NULL,
    "requestPayload" jsonb,
    "responsePayload" jsonb,
    "errorCode" text,
    "errorStack" text,
    retryable boolean,
    "requestId" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."SyncLog" OWNER TO postgres;

--
-- Name: SystemEvent; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."SystemEvent" (
    id text NOT NULL,
    type text NOT NULL,
    message text NOT NULL,
    metadata jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."SystemEvent" OWNER TO postgres;

--
-- Name: _prisma_migrations; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public._prisma_migrations (
    id character varying(36) NOT NULL,
    checksum character varying(64) NOT NULL,
    finished_at timestamp with time zone,
    migration_name character varying(255) NOT NULL,
    logs text,
    rolled_back_at timestamp with time zone,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    applied_steps_count integer DEFAULT 0 NOT NULL
);


ALTER TABLE public._prisma_migrations OWNER TO postgres;

--
-- Data for Name: AttributeMapping; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."AttributeMapping" (id, "accountId", "blingAttributeId", "magazordAttributeId", name, "normalizedName", type, "values", "syncStatus", "lastSyncedAt", "lastError", "sourceHash", "targetHash", "rawBlingPayload", "rawMagazordPayload", "createdAt", "updatedAt") FROM stdin;
073e684c-d993-46b3-a47c-efe780382425	1b311e11-41e4-4087-b278-ee7ac54c3e2b	cor	color	Cor	cor	SELECT	["Azul", "Preto"]	PENDING	\N	\N	613ebceee270c68d26164f20bd55b2367ad8ec0c4967925d30cfe479ae92e167	\N	\N	\N	2026-05-15 15:01:52.814	2026-05-15 15:01:52.829
\.


--
-- Data for Name: BlingOAuthState; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."BlingOAuthState" (id, "accountId", "stateHash", "redirectUri", status, "expiresAt", "usedAt", metadata, "createdAt", "updatedAt") FROM stdin;
6a299c50-82cf-4ccd-9331-8d535a5fb5f9	db8109bb-5a5b-4149-a9e6-ee82160047bd	efadfb10c0a874e74465e0f7f0bd9c49e0d4cbd49b3af1eab70890a2c6180c82	http://localhost:3000/admin/bling/oauth/callback	PENDING	2026-05-15 13:34:59.164	\N	\N	2026-05-15 13:24:59.166	2026-05-15 13:24:59.166
d8bcd350-1a3c-4a82-857b-b236c519bb8d	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	aafb6881d7e2d57e276caae5cadb75b3896321f56ceb3ce415a0ac747e05bf98	https://partridge-headset-fox.ngrok-free.dev	PENDING	2026-05-19 13:56:51.685	\N	\N	2026-05-19 13:46:51.687	2026-05-19 13:46:51.687
548e072b-32d0-42a8-950e-6ce25fb2d9be	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	ea9360e251e94d02884b6e000cedf635fee2915afc15099d853e015831b452ae	https://partridge-headset-fox.ngrok-free.dev	PENDING	2026-05-19 13:59:05.003	\N	\N	2026-05-19 13:49:05.009	2026-05-19 13:49:05.009
b79c3701-2337-4a69-8860-ca9ad33bb1e3	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	02ee23d93f8baec5b4293aa537c243b0b96f504838d5046540d24bd99daf5df2	https://partridge-headset-fox.ngrok-free.dev	PENDING	2026-05-19 13:59:38.662	\N	\N	2026-05-19 13:49:38.664	2026-05-19 13:49:38.664
0d349d3b-3ecf-4fe1-bf7f-298c77d59512	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	b7b9d1efeff4140af6b40e11acdc61c5c7a9a24f41455187d2ae0cc0335a7d27	https://partridge-headset-fox.ngrok-free.dev	PENDING	2026-05-19 14:02:53.615	\N	\N	2026-05-19 13:52:53.616	2026-05-19 13:52:53.616
9c4f5254-f3b8-4e0b-8c3d-3a8a32b065bb	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	973cbe2882d86153623bfbad50cc6aa86fa1c5e8729787aebc04123ac8b4bece	https://partridge-headset-fox.ngrok-free.dev/admin/bling/oauth/callback	PENDING	2026-05-19 14:07:17.437	\N	\N	2026-05-19 13:57:17.439	2026-05-19 13:57:17.439
6364515e-3f96-4cd6-b506-363637838941	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	0056aac59177167c16d98ef90cb6faa27af105be39b9aef37a51d83976577e48	https://partridge-headset-fox.ngrok-free.dev/admin/bling/oauth/callback	USED	2026-05-19 14:17:27.661	2026-05-19 14:07:30.699	\N	2026-05-19 14:07:27.662	2026-05-19 14:07:30.7
\.


--
-- Data for Name: BrandMapping; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."BrandMapping" (id, "accountId", "blingBrandId", "magazordBrandId", name, "syncStatus", "lastSyncedAt", "lastError", "createdAt", "updatedAt", "normalizedName", "sourceHash", "targetHash", "rawBlingPayload", "rawMagazordPayload") FROM stdin;
6e783986-c764-4298-8741-d565a9e5e3d1	1b311e11-41e4-4087-b278-ee7ac54c3e2b	bling-brand-1	mag-brand-1	Minha Marca	PENDING	\N	\N	2026-05-15 15:01:52.785	2026-05-15 15:01:52.8	minha marca	99de80aa037969c6769cb9403be71d14639a7005756780d30351e1ebdde701d9	\N	\N	\N
3c2b166f-41e3-4d7e-96cb-2cc45dedee45	23e834e5-ba9e-4f14-9f1b-10658c456af5	bling-brand-1	mag-brand-1	Minha Marca	PENDING	\N	\N	2026-05-15 19:12:28.182	2026-05-15 19:12:28.182	minha marca	99de80aa037969c6769cb9403be71d14639a7005756780d30351e1ebdde701d9	\N	\N	\N
ec81de3e-a261-4b2d-bbf7-b9a8cf9a6390	60d75415-bdbd-4430-931e-0021a06ddbf6	bling-brand-1	mag-brand-1	Minha Marca	PENDING	\N	\N	2026-05-15 20:50:32.833	2026-05-15 20:50:32.833	minha marca	99de80aa037969c6769cb9403be71d14639a7005756780d30351e1ebdde701d9	\N	\N	\N
22053966-8ca9-4dfd-8552-535c3241f3f0	9b1adc48-5089-4527-a304-979f135933e8	bling-brand-1	mag-brand-1	Minha Marca	PENDING	\N	\N	2026-05-17 04:21:45.947	2026-05-17 04:21:45.947	minha marca	99de80aa037969c6769cb9403be71d14639a7005756780d30351e1ebdde701d9	\N	\N	\N
16bcb800-0df1-4234-8fd7-14a80c899571	e1049848-2ef6-4cde-9308-046a3a802e30	bling-brand-var-1	mag-brand-var-1	Minha Marca	PENDING	\N	\N	2026-05-17 04:58:22.94	2026-05-17 04:58:22.94	minha marca	99de80aa037969c6769cb9403be71d14639a7005756780d30351e1ebdde701d9	\N	\N	\N
f31f7fab-7444-47f6-bd88-c5f918125206	9b3ec87f-8873-4523-8192-c89704adff71	bling-brand-1	mag-brand-1	Minha Marca	PENDING	\N	\N	2026-05-17 05:26:37.063	2026-05-17 05:26:37.063	minha marca	99de80aa037969c6769cb9403be71d14639a7005756780d30351e1ebdde701d9	\N	\N	\N
696d0ff7-5f54-4203-b1db-8dc8c8804b7f	73f7d204-3429-4b5d-9721-ff997ed97848	bling-brand-1	mag-brand-1	Minha Marca	PENDING	\N	\N	2026-05-17 12:31:56.394	2026-05-17 12:31:56.394	minha marca	99de80aa037969c6769cb9403be71d14639a7005756780d30351e1ebdde701d9	\N	\N	\N
51f37b7e-9cd4-401a-b20b-17c72f4d1909	d1fba45a-3d80-460d-999a-176778044955	bling-brand-1	mag-brand-1	Minha Marca	PENDING	\N	\N	2026-05-17 14:35:12.696	2026-05-17 14:35:12.696	minha marca	99de80aa037969c6769cb9403be71d14639a7005756780d30351e1ebdde701d9	\N	\N	\N
895bfa2b-b108-42fb-8635-de1447f4efbd	72ecc0f2-dfc5-4de1-973d-d4812423145e	bling-brand-order-1	mag-brand-order-1	Marca Pedido	PENDING	\N	\N	2026-05-17 23:51:56.874	2026-05-17 23:51:56.874	marca pedido	033db439b604c0c627dfa56ba0bce2b84ca0906f69000deb38f4c9deb009f5fa	\N	\N	\N
b2dacba0-5e65-4c66-ae15-01febe2fa643	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	CAME_EMPTY_BRAND_OPERATOR_SELECTED	154	Alemara	PENDING	\N	\N	2026-05-26 19:31:26.393	2026-05-26 19:31:26.393	alemara	322eba1ffb5e6b772e661bf6d45c2347c20f20fdb226bacb79e090c5043cb42e	\N	{"source": "CAME_PRODUCT_PILOT_BRAND_MAPPING", "emptyBrand": true, "brandPolicy": "USE_OPERATOR_SELECTED_MAGAZORD_BRAND", "sourceBlingBrandId": "", "sourceBlingBrandName": ""}	{"targetMagazordBrandId": "154", "targetMagazordBrandName": "Alemara"}
\.


--
-- Data for Name: CancellationEvent; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."CancellationEvent" (id, "accountId", "orderMappingId", "invoiceMappingId", source, reason, status, "rawPayload", "createdAt", "eventType", "externalEventId", "blingInvoiceId", "magazordInvoiceId", "accessKey", "fiscalStatus", "eventDate", "syncStatus", "sourceHash", "targetHash", "rawMagazordResponse", "lastSyncedAt", "lastError", "updatedAt") FROM stdin;
56077134-f3a2-4f13-919e-c0ac83d1f48d	cc4c9f05-cc54-4a38-bd81-e4998e6cea3d	\N	10b82cb2-a9dd-4ed3-9408-0ce9557b2f72	BLING	Cancelamento homologado	SKIPPED	{"id": "cancel-runtime-1", "motivo": "Cancelamento homologado", "status": "cancelada", "dataEvento": "2026-05-18T10:00:00Z", "chaveAcesso": "35191111111111111111550010000001234567890123", "blingInvoiceId": "bling-inv-cancel-runtime-1"}	2026-05-18 17:58:44.81	INVOICE_CANCELED	cancel-runtime-1	bling-inv-cancel-runtime-1	\N	35191111111111111111550010000001234567890123	INVOICE_CANCELED	2026-05-18 10:00:00	SKIPPED	c1a68bba78413451b18e25accb27a811b16b1654de59bf1fc30c57de96de8939	\N	\N	\N	\N	2026-05-18 17:59:33.8
\.


--
-- Data for Name: CategoryAttributeMapping; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."CategoryAttributeMapping" (id, "accountId", "categoryMappingId", "attributeMappingId", required, "position", "rawPayload", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: CategoryMapping; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."CategoryMapping" (id, "accountId", "blingCategoryId", "magazordCategoryId", name, path, "syncStatus", "lastSyncedAt", "lastError", "createdAt", "updatedAt", "parentBlingCategoryId", "parentMagazordCategoryId", "normalizedName", "normalizedPath", "sourceHash", "targetHash", "rawBlingPayload", "rawMagazordPayload") FROM stdin;
25f13466-7101-4959-83c5-03cb8e9e00c8	1b311e11-41e4-4087-b278-ee7ac54c3e2b	bling-cat-1	mag-cat-1	Vestidos	Moda/Feminino/Vestidos	PENDING	\N	\N	2026-05-15 15:01:52.755	2026-05-15 15:01:52.772	\N	\N	vestidos	moda/feminino/vestidos	6c56ddeefbef211376ba31e926e1062a553c2ac4b03acaebc35427480d228db0	\N	\N	\N
311ac8be-9a77-4442-91f7-2d6ff2a66110	23e834e5-ba9e-4f14-9f1b-10658c456af5	bling-cat-1	mag-cat-1	Vestidos	Moda/Feminino/Vestidos	PENDING	\N	\N	2026-05-15 19:12:28.152	2026-05-15 19:12:28.152	\N	\N	vestidos	moda/feminino/vestidos	6c56ddeefbef211376ba31e926e1062a553c2ac4b03acaebc35427480d228db0	\N	\N	\N
3025aa16-c447-4cb8-a96a-830c0a408e07	60d75415-bdbd-4430-931e-0021a06ddbf6	bling-cat-1	mag-cat-1	Vestidos	Moda/Feminino/Vestidos	PENDING	\N	\N	2026-05-15 20:50:32.782	2026-05-15 20:50:32.782	\N	\N	vestidos	moda/feminino/vestidos	6c56ddeefbef211376ba31e926e1062a553c2ac4b03acaebc35427480d228db0	\N	\N	\N
474e522f-2eda-45b8-a620-a7a2b4e8b42d	9b1adc48-5089-4527-a304-979f135933e8	bling-cat-1	mag-cat-1	Vestidos	Moda/Feminino/Vestidos	PENDING	\N	\N	2026-05-17 04:19:09.777	2026-05-17 04:19:09.777	\N	\N	vestidos	moda/feminino/vestidos	6c56ddeefbef211376ba31e926e1062a553c2ac4b03acaebc35427480d228db0	\N	\N	\N
f49da061-7e31-4827-a7ed-cec53be9ee6a	e1049848-2ef6-4cde-9308-046a3a802e30	bling-cat-var-1	mag-cat-var-1	Camisetas	Moda/Masculino/Camisetas	PENDING	\N	\N	2026-05-17 04:58:22.922	2026-05-17 04:58:22.922	\N	\N	camisetas	moda/masculino/camisetas	3391b80520c66f510e3738ec6eb2ed8b8ac029e7c9aeb6d95b358f0e29fc4256	\N	\N	\N
31eade60-2b10-4dbd-9455-80303dd5a2ce	9b3ec87f-8873-4523-8192-c89704adff71	bling-cat-1	mag-cat-1	Camisetas	Moda/Masculino/Camisetas	PENDING	\N	\N	2026-05-17 05:26:37.016	2026-05-17 05:26:37.016	\N	\N	camisetas	moda/masculino/camisetas	3391b80520c66f510e3738ec6eb2ed8b8ac029e7c9aeb6d95b358f0e29fc4256	\N	\N	\N
dac3665d-237d-4b83-842b-86ee818e91a4	73f7d204-3429-4b5d-9721-ff997ed97848	bling-cat-1	mag-cat-1	Camisetas	Moda/Masculino/Camisetas	PENDING	\N	\N	2026-05-17 12:31:56.363	2026-05-17 12:31:56.363	\N	\N	camisetas	moda/masculino/camisetas	3391b80520c66f510e3738ec6eb2ed8b8ac029e7c9aeb6d95b358f0e29fc4256	\N	\N	\N
ea8ee150-92f6-4af2-b0c7-c49aa8584851	d1fba45a-3d80-460d-999a-176778044955	bling-cat-1	mag-cat-1	Camisetas	Moda/Masculino/Camisetas	PENDING	\N	\N	2026-05-17 14:35:12.671	2026-05-17 14:35:12.671	\N	\N	camisetas	moda/masculino/camisetas	3391b80520c66f510e3738ec6eb2ed8b8ac029e7c9aeb6d95b358f0e29fc4256	\N	\N	\N
d968d9da-e40e-4717-8bad-3fe6e6b5105f	72ecc0f2-dfc5-4de1-973d-d4812423145e	bling-cat-order-1	mag-cat-order-1	Pedidos	Pedidos/Teste	PENDING	\N	\N	2026-05-17 23:51:56.879	2026-05-17 23:51:56.879	\N	\N	pedidos	pedidos/teste	1ebacb5708fbeae1cbef8b70fed45c28185d29e1d91d5e6d01d9612e0d9bff1f	\N	\N	\N
444ea7fb-73d0-4610-b81d-3ad4ed05fb6f	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	9649575	18	Categoria Bling 9649575	Categoria Bling 9649575	PENDING	\N	\N	2026-05-26 19:31:21.344	2026-05-26 19:31:21.344	\N	\N	categoria bling 9649575	categoria bling 9649575	a85d918af1d74177711ee48f3b4f9d75a98d3aa40609f1213ca56c2f2d9a2819	\N	{"source": "CAME_PRODUCT_PILOT_CATEGORY_MAPPING", "sourceBlingCategoryId": "9649575", "sourceBlingCategoryName": "Categoria Bling 9649575"}	{"targetMagazordCategoryId": "18", "targetMagazordCategoryName": "Vestidos"}
\.


--
-- Data for Name: FirstRealOrderWizardSession; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."FirstRealOrderWizardSession" (id, "accountId", "accountSlug", "magazordOrderId", "pilotRunId", status, mode, "allowedSkus", "detectedSkus", checklist, "lastPreviewAt", "preparedAt", "dryRunAt", "promotedAt", "realExecutedAt", "manualVerifiedAt", "finalReport", blockers, warnings, "createdAt", "updatedAt") FROM stdin;
bec6a519-7fe2-4454-b4b3-0ea0e844d01b	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	loja-real-oauth	0012605146661	b24a7981-e6bd-468b-9501-fdb247c60c3e	DRY_RUN_READY	ASSISTED_DRY_RUN	["57078117-25-MARI", "57104002-25-PRET", "60026155-25-AZUL"]	["57078117-25-MARI", "57104002-25-PRET", "60026155-25-AZUL"]	\N	2026-05-21 10:48:49.368	2026-05-21 10:48:49.786	\N	\N	\N	\N	\N	["ORDER_NOT_PREPARED_LOCALLY"]	{"notes": "Primeiro pedido real - preparação"}	2026-05-21 10:46:29.066	2026-05-21 10:48:49.821
9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	loja-real-oauth	0012605146661	45cbbffe-490c-48e8-bc82-92788f362b81	MANUAL_VERIFICATION_PENDING	ASSISTED_REAL_CONTROLLED	["57078117-25-MARI", "57104002-25-PRET", "60026155-25-AZUL"]	["57078117-25-MARI", "57104002-25-PRET", "60026155-25-AZUL"]	\N	2026-05-21 12:06:19.141	2026-05-21 12:06:19.487	2026-05-21 12:06:19.566	2026-05-21 22:14:00.3	2026-05-22 13:36:25.601	\N	\N	[]	{"notes": "Primeiro pedido real - preparação limpa após correção do identificador"}	2026-05-21 12:04:52.034	2026-05-22 13:36:25.602
\.


--
-- Data for Name: IdempotencyKey; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."IdempotencyKey" (id, "accountId", key, scope, entity, "entityId", status, "lockedAt", "completedAt", "expiresAt", metadata, "createdAt", "updatedAt") FROM stdin;
7ccd5d6a-aef9-44b8-89cf-65ef967c7bca	72ecc0f2-dfc5-4de1-973d-d4812423145e	PRODUCT_SIMPLE_SYNC:72ecc0f2-dfc5-4de1-973d-d4812423145e:163e22c5beb043face4df7d63ded0676894a51d4bf213999e85e689bfb1b0106	PRODUCT_SIMPLE_SYNC	ProductMapping	SKU-JOBS-1978333314	FAILED	2026-05-17 21:27:57.396	\N	\N	{"sku": "SKU-JOBS-1978333314", "error": "Error"}	2026-05-17 21:27:57.398	2026-05-17 21:27:57.413
ff390234-1327-4792-b028-4120be3e2cde	72ecc0f2-dfc5-4de1-973d-d4812423145e	PRODUCT_PRICE_SYNC:72ecc0f2-dfc5-4de1-973d-d4812423145e:94eca9b143a0d15ec9460bfc3f2bd510209d233d882b54cce6a21cc42fcbdf32	PRODUCT_PRICE_SYNC	ProductMapping	SKU-PRICE-JOBS-574342225	FAILED	2026-05-17 21:28:20.862	\N	\N	{"sku": "SKU-PRICE-JOBS-574342225", "error": "Error", "isVariation": false}	2026-05-17 21:28:20.864	2026-05-17 21:28:20.872
917a5340-d8ac-4ac3-b8c9-a2a248dc00c9	72ecc0f2-dfc5-4de1-973d-d4812423145e	PRODUCT_STOCK_SYNC:72ecc0f2-dfc5-4de1-973d-d4812423145e:9bb70663b63298ab4f2ae09f5ca674f96775e8729bdad9a3e4d17782ed8e1be8	PRODUCT_STOCK_SYNC	ProductMapping	SKU-STOCK-JOBS-1815059046	FAILED	2026-05-17 21:28:20.893	\N	\N	{"sku": "SKU-STOCK-JOBS-1815059046", "error": "Error", "isVariation": false}	2026-05-17 21:28:20.895	2026-05-17 21:28:20.908
a631655c-9497-4cfd-b524-940a372d1dcb	72ecc0f2-dfc5-4de1-973d-d4812423145e	PRODUCT_SIMPLE_SYNC:72ecc0f2-dfc5-4de1-973d-d4812423145e:ba3e65ca392cf12076fa73ca2f24f7441492078852a6cb95846370ced75c81f2	PRODUCT_SIMPLE_SYNC	ProductMapping	SKU-JOBS-FINAL-42851466	FAILED	2026-05-17 21:31:11.665	\N	\N	{"sku": "SKU-JOBS-FINAL-42851466", "error": "Error"}	2026-05-17 21:31:11.668	2026-05-17 21:31:11.679
2defdf97-ec02-42e2-9a8c-5af38584ad6a	72ecc0f2-dfc5-4de1-973d-d4812423145e	ORDER_BLING_SYNC:72ecc0f2-dfc5-4de1-973d-d4812423145e:854461e3a253206c144ae9acf9323abb3cb4b4a619beb0f379b0f8936c1eb60f	ORDER_BLING_SYNC	OrderMapping	mag-order-1	COMPLETED	2026-05-18 00:21:57.217	2026-05-18 00:21:57.245	\N	{"action": "SKIPPED", "magazordOrderId": "mag-order-1"}	2026-05-18 00:15:45.241	2026-05-18 00:21:57.246
3fbf2bfc-d481-43d9-a0c4-cb5b70a07a7f	72ecc0f2-dfc5-4de1-973d-d4812423145e	ORDER_BLING_SYNC:72ecc0f2-dfc5-4de1-973d-d4812423145e:891d857f7f23402fb478ffac0e41e53bbb63cc6971c7503fbd7f44d4cdaca2af	ORDER_BLING_SYNC	OrderMapping	mag-order-unmapped-1	FAILED	2026-05-18 00:21:57.404	\N	\N	{"error": "Error", "magazordOrderId": "mag-order-unmapped-1"}	2026-05-18 00:15:56.421	2026-05-18 00:21:57.418
98009539-b64a-4a36-85a5-5888824eb9b1	72ecc0f2-dfc5-4de1-973d-d4812423145e	ORDER_BLING_SYNC:72ecc0f2-dfc5-4de1-973d-d4812423145e:337dbf84ded33e3097283d8c72c621fe4abe2701a11789cb9d3634093d858d80	ORDER_BLING_SYNC	OrderMapping	mag-order-cancelled-3	FAILED	2026-05-18 00:22:09.327	\N	\N	{"error": "Error", "magazordOrderId": "mag-order-cancelled-3"}	2026-05-18 00:22:09.328	2026-05-18 00:22:09.356
2c14961f-eb5e-4193-a48e-cb127b1f7a5d	72ecc0f2-dfc5-4de1-973d-d4812423145e	ORDER_BLING_SYNC:72ecc0f2-dfc5-4de1-973d-d4812423145e:9d9a6c3f4ceefd836d1eb4d9644b885591d3a5e99d209d4bc7e9981b064b88fc	ORDER_BLING_SYNC	OrderMapping	mag-order-cancelled-4	FAILED	2026-05-18 00:24:16.228	\N	\N	{"error": "Error", "magazordOrderId": "mag-order-cancelled-4"}	2026-05-18 00:24:16.23	2026-05-18 00:24:16.246
1fb1856b-1c5c-4a18-8a77-0e319cb1c38a	72ecc0f2-dfc5-4de1-973d-d4812423145e	INVOICE_MAGAZORD_SYNC:72ecc0f2-dfc5-4de1-973d-d4812423145e:ccba34ff0d9338c9b6ae6060ee766df415521fdfbb764585dd03b6438d550bcb	INVOICE_MAGAZORD_SYNC	INVOICE	bling-inv-1	COMPLETED	2026-05-18 14:54:52.637	2026-05-18 14:54:52.664	\N	{"action": "SKIPPED"}	2026-05-18 14:54:52.639	2026-05-18 14:54:52.664
af1efb57-27e7-4a6a-a853-b12fa51dd18e	72ecc0f2-dfc5-4de1-973d-d4812423145e	INVOICE_MAGAZORD_SYNC:72ecc0f2-dfc5-4de1-973d-d4812423145e:6bcae6fbb61b5377a2fdc18a8b38a6ddd543f445587b0feb23201d938eafd6fa	INVOICE_MAGAZORD_SYNC	INVOICE	bling-inv-cancel-1	FAILED	2026-05-18 14:54:52.666	\N	\N	{"error": "Invoice is not ready for Magazord sync"}	2026-05-18 14:54:52.667	2026-05-18 14:54:52.689
598d1cc6-f4b0-4fbb-980d-3e39958a4d65	cc4c9f05-cc54-4a38-bd81-e4998e6cea3d	INVOICE_CANCELLATION_SYNC:cc4c9f05-cc54-4a38-bd81-e4998e6cea3d:38a4e6d7600ba427b34d49dfba87994fa1638d27bb3c6a2596a88b4459582743	INVOICE_CANCELLATION_SYNC	FISCAL_EVENT	56077134-f3a2-4f13-919e-c0ac83d1f48d	COMPLETED	2026-05-18 17:59:33.79	2026-05-18 17:59:33.802	\N	{"action": "SKIPPED"}	2026-05-18 17:59:33.791	2026-05-18 17:59:33.803
685180f0-1450-4268-8e13-2c66a84155c9	72ecc0f2-dfc5-4de1-973d-d4812423145e	ORDER_BLING_SYNC:72ecc0f2-dfc5-4de1-973d-d4812423145e:ca4013114e5d0271513b69d96cc907df7f48af7646f14851bb3f9db9624fc739	ORDER_BLING_SYNC	OrderMapping	mag-order-runtime-21	FAILED	2026-05-18 21:03:03.269	\N	\N	{"error": "Error", "magazordOrderId": "mag-order-runtime-21"}	2026-05-18 21:03:03.27	2026-05-18 21:03:03.286
2c8b77dd-bdf1-458e-a7b9-ce319e988db2	72ecc0f2-dfc5-4de1-973d-d4812423145e	INVOICE_MAGAZORD_SYNC:72ecc0f2-dfc5-4de1-973d-d4812423145e:ac553f721e205714e8ba1c52b15aef6e0813b16b0d7189433509661dbcf1df6e	INVOICE_MAGAZORD_SYNC	INVOICE	bling-inv-runtime-21	FAILED	2026-05-18 21:03:03.267	\N	\N	{"error": "Invoice not found"}	2026-05-18 21:03:03.269	2026-05-18 21:03:03.291
29314eb3-f9fa-4075-ae8f-034e2e6ce22f	72ecc0f2-dfc5-4de1-973d-d4812423145e	INVOICE_CANCELLATION_SYNC:72ecc0f2-dfc5-4de1-973d-d4812423145e:633d705d11ee1f6337d4d4d3a96e084af021d513c02af91a973caf1d6eca16c8	INVOICE_CANCELLATION_SYNC	FISCAL_EVENT	cancel-runtime-21	FAILED	2026-05-18 21:03:03.462	\N	\N	{"error": "Fiscal event not found"}	2026-05-18 21:03:03.463	2026-05-18 21:03:03.476
0be78488-3c32-469d-ba97-1b3c8b4035d3	cc4c9f05-cc54-4a38-bd81-e4998e6cea3d	ORDER_BLING_SYNC:cc4c9f05-cc54-4a38-bd81-e4998e6cea3d:247567b182eae294cf7daa6731f72c1b678a9999c991ba7a1e0c673fd75c6094	ORDER_BLING_SYNC	OrderMapping	reconciliation-runtime-mag-order-1	FAILED	2026-05-19 09:59:01.98	\N	\N	{"error": "Error", "magazordOrderId": "reconciliation-runtime-mag-order-1"}	2026-05-19 09:59:01.982	2026-05-19 09:59:01.998
df3544c6-7467-4cdb-84f1-00f28e545ce0	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	ORDER_BLING_SYNC:dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:ea23bdc29258fd5d6bd04a47773413df67f422da9f12cdf8b651980615784c02	ORDER_BLING_SYNC	OrderMapping	0012605146661	FAILED	2026-05-25 19:19:21.192	2026-05-22 13:36:25.582	\N	{"error": "ZodError", "magazordOrderId": "0012605146661"}	2026-05-22 02:54:34.324	2026-05-25 19:19:23.433
9351eba6-01d3-4ffe-bb6c-aebf8fbbdc37	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	CAME_STOCK_MOVEMENT:dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:16654503584:vestido-gatinho-fluflu-cinza-04:251:1:1:1	CAME_STOCK_MOVEMENT	CAME_STOCK_MOVEMENT	16654503584	FAILED	2026-05-27 12:05:36.322	\N	\N	{"method": "POST", "providerPath": "/v1/estoque", "payloadSummary": {"tipo": 1, "produto": "vestido-gatinho-fluflu-cinza-04", "deposito": 251, "quantidade": 1, "tipoOperacao": 1, "origemMovimento": 1}, "uncertainResult": true, "providerErrorCode": "MAGAZORD_STOCK_MOVEMENT_PROVIDER_UNCERTAIN_RESULT", "providerWritesPerformed": true, "manualVerificationRequired": true}	2026-05-27 12:05:36.322	2026-05-27 12:05:36.322
e8f6e2dd-4f7f-4202-ad69-0fad721510a3	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	CAME_PRODUCT_CREATE:dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:16654503584:vestido-gatinho-fluflu-cinza-04:18:154	CAME_PRODUCT_CREATE	CAME_PRODUCT_CREATE	16654503584	FAILED	2026-05-27 17:29:03.874	\N	\N	{"method": "POST", "providerPath": "/produtos", "payloadSummary": {"nome": "Vestido Infantil Blogueira Gatinhos Verão Confortável Bonito", "ativo": true, "preco": 26.05, "codigo": "vestido-gatinho-fluflu-cinza-04", "marcaId": "154", "categoriaId": "18"}, "uncertainResult": true, "providerErrorCode": "MAGAZORD_PRODUCT_CREATE_PROVIDER_UNCERTAIN_RESULT", "providerWritesPerformed": true, "manualVerificationRequired": true}	2026-05-27 17:29:03.875	2026-05-27 17:29:04.088
\.


--
-- Data for Name: IntegrationAccount; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."IntegrationAccount" (id, name, slug, active, "blingAccessTokenEncrypted", "blingRefreshTokenEncrypted", "blingTokenExpiresAt", "blingClientIdEncrypted", "blingClientSecretEncrypted", "magazordBaseUrl", "magazordApiTokenEncrypted", settings, "createdAt", "updatedAt", "blingTokenType", "blingScopes", "blingAuthorizedAt", "blingLastRefreshAt", "magazordApiSecretEncrypted", "magazordAuthStrategy") FROM stdin;
cc4c9f05-cc54-4a38-bd81-e4998e6cea3d	Loja Teste Prompt 3	loja-teste-prompt-3	t	\N	\N	\N	{"version":"v1","algorithm":"aes-256-gcm","iv":"XZQPArzPkLFWD6pE","authTag":"rM9MrIlPHogXAxSO7qo38Q==","ciphertext":"DOvtuo0X1mGhjcwRMCg="}	{"version":"v1","algorithm":"aes-256-gcm","iv":"tUGPyZihskU4Ugph","authTag":"EZMRi2AnhEmoCkaPMfx9WA==","ciphertext":"xIIJh4g3nn89/b1s46JhDBgO"}	https://example.magazord.com.br	{"version":"v1","algorithm":"aes-256-gcm","iv":"fm7gjvE05EGiLTsH","authTag":"vSWlcZTP2xC96voiY/6ZLQ==","ciphertext":"b1pg9IHvI2B6Fw=="}	\N	2026-05-15 12:12:35.638	2026-05-15 12:12:35.638	\N	\N	\N	\N	\N	BEARER_TOKEN
ad9a2d06-14cb-4ec6-8b6f-ed994603391e	Loja OAuth Teste 20260515102331	loja-oauth-teste-20260515102331	t	\N	\N	\N	{"version":"v1","algorithm":"aes-256-gcm","iv":"LHu/asG2fs4yrTaw","authTag":"1VorWaftAbDwoMDlIv1x5g==","ciphertext":"7kzqJ/BGv2kDghytbyw="}	{"version":"v1","algorithm":"aes-256-gcm","iv":"FlGkQ/3MQHrTQXxR","authTag":"3VH3QxbN5LEirSOMDl33og==","ciphertext":"+PMchhAK70RpzvmDqUDwoGz3"}	https://example.magazord.com.br	{"version":"v1","algorithm":"aes-256-gcm","iv":"LqkWbIxdhgf8jIkt","authTag":"AIbr80Lyf/bYDWudGdqpLw==","ciphertext":"xRkkaIT0eglvJg=="}	\N	2026-05-15 13:23:31.418	2026-05-15 13:23:31.418	\N	\N	\N	\N	\N	BEARER_TOKEN
db8109bb-5a5b-4149-a9e6-ee82160047bd	Loja OAuth Teste 20260515102459	loja-oauth-teste-20260515102459	t	\N	\N	\N	{"version":"v1","algorithm":"aes-256-gcm","iv":"5ilA+iwSIWUk9x5o","authTag":"g6Pucblm8e6kdF2cu+B2/Q==","ciphertext":"qLsgXqWG7o4jROpbDmA="}	{"version":"v1","algorithm":"aes-256-gcm","iv":"IM9NvUuneQvLSm0n","authTag":"2m+Eiz1bMW/r4YskzMMc7A==","ciphertext":"2kkvTq9Uij23RAcOUHIxUKme"}	https://example.magazord.com.br	{"version":"v1","algorithm":"aes-256-gcm","iv":"BzcxgJD9X/+qHAfe","authTag":"edXnQI0nNp3DRlVHBy2/9g==","ciphertext":"BOZtVJquZUUkWQ=="}	\N	2026-05-15 13:24:59.104	2026-05-15 13:24:59.104	\N	\N	\N	\N	\N	BEARER_TOKEN
c2a3dd5e-6088-4b11-88e0-79835b861f69	Loja Magazord Teste 20260515111905	loja-magazord-teste-20260515111905	t	\N	\N	\N	\N	\N	https://example.invalid	{"version":"v1","algorithm":"aes-256-gcm","iv":"J8dWU/1lg5vjbS0D","authTag":"Bf9Amz7C5P/cqD0j6OSXpg==","ciphertext":"J1w9DZJv1ixcag=="}	\N	2026-05-15 14:19:05.367	2026-05-15 14:19:05.367	\N	\N	\N	\N	{"version":"v1","algorithm":"aes-256-gcm","iv":"xWxoluPfI9oZHUwu","authTag":"oUZLFaMm9WzAh5B96TvjAw==","ciphertext":"YD5kWZhHbw/yd48="}	TOKEN_SECRET
1b311e11-41e4-4087-b278-ee7ac54c3e2b	Loja Catalogo Teste 20260515120152	loja-catalogo-teste-20260515120152	t	\N	\N	\N	\N	\N	https://example.magazord.com.br	{"version":"v1","algorithm":"aes-256-gcm","iv":"kwgRyy4ssKof4gGe","authTag":"IhhgSO92qvivxIXPDywBkg==","ciphertext":"0BwBC/VqAKF76w=="}	\N	2026-05-15 15:01:52.696	2026-05-15 15:01:52.696	\N	\N	\N	\N	\N	BEARER_TOKEN
23e834e5-ba9e-4f14-9f1b-10658c456af5	Loja Stage 8	loja-stage-8	t	\N	\N	\N	{"version":"v1","algorithm":"aes-256-gcm","iv":"DL5f23SNqxWDDRdH","authTag":"3RRZVHrIYAcNjY5iQXIW5Q==","ciphertext":"b49TZKXaWy3EN7wV9GM="}	{"version":"v1","algorithm":"aes-256-gcm","iv":"Sady5eWKHqmLEIeP","authTag":"bIjp+4ahraJZ999c0oUHNg==","ciphertext":"MkODMgGes064IrIMl/jo5Cn6"}	https://example.magazord.com.br	{"version":"v1","algorithm":"aes-256-gcm","iv":"RpZtm92wILM6L/xt","authTag":"P2+bXkD/UJP9hVKWlYmihw==","ciphertext":"eIhSosRrQhFk3g=="}	\N	2026-05-15 19:11:50.058	2026-05-15 19:11:50.058	\N	\N	\N	\N	\N	BEARER_TOKEN
60d75415-bdbd-4430-931e-0021a06ddbf6	Loja Sync Simples Teste	loja-sync-simples-teste	t	\N	\N	\N	\N	\N	https://example.magazord.com.br	{"version":"v1","algorithm":"aes-256-gcm","iv":"jfMRYJm00xP5/s3u","authTag":"w4PeWB4k1MZYbsMDD+JVYw==","ciphertext":"MbzSOfItSgC3IA=="}	\N	2026-05-15 20:50:20.566	2026-05-15 20:50:20.566	\N	\N	\N	\N	\N	BEARER_TOKEN
9b1adc48-5089-4527-a304-979f135933e8	Loja Teste Local	loja-teste-local	t	\N	\N	\N	{"version":"v1","algorithm":"aes-256-gcm","iv":"UGe7jq1NklsY1b0z","authTag":"wM6sv3C2fJ0AaWHVSWsh6Q==","ciphertext":"CrWFo7iY8T8QY32m2F0X8mAatOM="}	{"version":"v1","algorithm":"aes-256-gcm","iv":"YjvqfT3J6NleQEJr","authTag":"trTfjFP475DauuRi12lKYQ==","ciphertext":"S5mjvqSqcoU4bM2ozULmQgU/CfC1B9hJ"}	https://fake-magazord.local	{"version":"v1","algorithm":"aes-256-gcm","iv":"XtU2lEUOw2XF8MVH","authTag":"rLQuU4iXIPiFunGorRpkRw==","ciphertext":"6VzBKU5BVXFLkc0bPt3oo7V6RQ=="}	\N	2026-05-17 04:17:33.734	2026-05-17 04:17:33.734	\N	\N	\N	\N	{"version":"v1","algorithm":"aes-256-gcm","iv":"uSameJY15euDokEd","authTag":"Ge4+ekT5Y5cRJrbSEhgZsQ==","ciphertext":"jQfItHL1EOOhdGzdL5IMebxYOW8="}	TOKEN_SECRET
e1049848-2ef6-4cde-9308-046a3a802e30	Loja Variacoes Teste 20260517	loja-variacoes-teste-20260517	t	\N	\N	\N	\N	\N	https://example.magazord.com.br	{"version":"v1","algorithm":"aes-256-gcm","iv":"hWMtNvJ5HL6rslP+","authTag":"jAYbM4hJIxKDM1JQwE5mGQ==","ciphertext":"5DMz67+iLlnHtQ=="}	\N	2026-05-17 04:58:22.878	2026-05-17 04:58:22.878	\N	\N	\N	\N	\N	BEARER_TOKEN
9b3ec87f-8873-4523-8192-c89704adff71	Imagem Fake Etapa 11	imagem-fake-etapa-11	t	{"version":"v1","algorithm":"aes-256-gcm","iv":"PvR6K6hS7zv8xyqF","authTag":"vU7oVf19kGY6wzG+fmnmrQ==","ciphertext":"cFDfGnX6Y+FhKjg="}	{"version":"v1","algorithm":"aes-256-gcm","iv":"Wg4k7AQn6iVaqKSe","authTag":"zV6Os/CeOL5Llejp0eBKbg==","ciphertext":"nnrHrz7Kt/iLkg7S"}	2030-01-01 00:00:00	{"version":"v1","algorithm":"aes-256-gcm","iv":"DhlJSNHY5ESDHh9l","authTag":"w1TYi5KZTAekVOmbtpHk4w==","ciphertext":"O2RDVTkTlYcpF7Q="}	{"version":"v1","algorithm":"aes-256-gcm","iv":"mWA7LLtxYhO8w3+a","authTag":"rnr/YPLvNe4zcFydfyVZtQ==","ciphertext":"TPg/x29E8YkTbig="}	https://api.example.com	{"version":"v1","algorithm":"aes-256-gcm","iv":"y/X061t2+xVmrr8W","authTag":"9jff+zHMH3XKMEPF9NMECQ==","ciphertext":"npK61Tdl+BmZew=="}	\N	2026-05-17 05:26:27.348	2026-05-17 05:26:27.348	\N	\N	\N	\N	\N	BEARER_TOKEN
73f7d204-3429-4b5d-9721-ff997ed97848	Loja Preco Runtime	loja-preco-runtime	t	\N	\N	\N	{"version":"v1","algorithm":"aes-256-gcm","iv":"LBMRWry7fNKrzOQH","authTag":"TiTSmZIZz2hI+3fcOWnIpg==","ciphertext":"zYs4191PHbLlXo0koJ8="}	{"version":"v1","algorithm":"aes-256-gcm","iv":"Wh0p4YOEHZejEJBV","authTag":"ixn8maK4y1zSs26NElY19g==","ciphertext":"A+iNEtSvVpWUpKjY7/LNo+kJ"}	https://example.magazord.com.br	{"version":"v1","algorithm":"aes-256-gcm","iv":"M+PD47kX2vs6AYAX","authTag":"FRIlRQlnXFWIdRXFcHSrgA==","ciphertext":"xpTeV01AWpM31Q=="}	\N	2026-05-17 12:31:39.777	2026-05-17 12:31:39.777	\N	\N	\N	\N	{"version":"v1","algorithm":"aes-256-gcm","iv":"z93BFLpH2tABMTzn","authTag":"F9FlXngn5HfXXRMhFX8FwQ==","ciphertext":"IDtmhAVw7MRym6Y="}	TOKEN_SECRET
d1fba45a-3d80-460d-999a-176778044955	Loja Estoque Runtime	loja-estoque-runtime	t	\N	\N	\N	{"version":"v1","algorithm":"aes-256-gcm","iv":"f5UU7RIJJGYTLR5w","authTag":"by2Df/JrRzX7ybEFJdi/1A==","ciphertext":"kZu+yBfhG8X+F7Cvb6Y="}	{"version":"v1","algorithm":"aes-256-gcm","iv":"DNGHn8/9zmnanv8T","authTag":"7prX6L5K550OvjQRPXAkDA==","ciphertext":"aianiMBYya2V8Ejottc8WSrb"}	https://example.magazord.com.br	{"version":"v1","algorithm":"aes-256-gcm","iv":"A2mh2vpbgNY5iTst","authTag":"6yzC054prOlULJbUJ/o+hA==","ciphertext":"i4SXwEDON85wEg=="}	\N	2026-05-17 14:35:04.855	2026-05-17 14:35:04.855	\N	\N	\N	\N	{"version":"v1","algorithm":"aes-256-gcm","iv":"r/s9Kl9yV1kRh/mI","authTag":"zj8JRkHTfMFNs0VCUKk+jQ==","ciphertext":"xp8mFnjTxlchpGM="}	TOKEN_SECRET
72ecc0f2-dfc5-4de1-973d-d4812423145e	Runtime Jobs Account	runtime-jobs-account	t	\N	\N	\N	{"version":"v1","algorithm":"aes-256-gcm","iv":"3kWr4leBUuul+Bxl","authTag":"fNhVSz3T3ej8IeFxvSAx+A==","ciphertext":"QFDk4DNtw9MKkGp3cGI="}	{"version":"v1","algorithm":"aes-256-gcm","iv":"7WcfLhyfeDWvzdiN","authTag":"Gta1+EEE9zkJafQO6PeHwg==","ciphertext":"76HRLGwes22hze7PsSeaFa9+"}	https://example.magazord.com.br	{"version":"v1","algorithm":"aes-256-gcm","iv":"sKHWmldYbxT58lZ5","authTag":"EGXbh21vkcymSEMwnH9RZQ==","ciphertext":"rjkwKrgwoBcP/w=="}	\N	2026-05-17 21:27:49.834	2026-05-17 21:27:49.834	\N	\N	\N	\N	{"version":"v1","algorithm":"aes-256-gcm","iv":"ccpMYK1xGIOfH3mX","authTag":"UY0f8MNcFZe3eFkTx33k0w==","ciphertext":"jUHF2I0k1wwIIMM="}	TOKEN_SECRET
dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	Loja Real OAuth	loja-real-oauth	t	{"version":"v1","algorithm":"aes-256-gcm","iv":"srx/oDvcfPNZxB8e","authTag":"/snBiNkgG7jQrasjxXSUVA==","ciphertext":"y3yxIfnaQEMlQS9QrU3t4P14y+2TaLaTmsJozPZLhN5nOvR05PTMTA=="}	{"version":"v1","algorithm":"aes-256-gcm","iv":"6WMRnokn4D1NROFf","authTag":"oJK977UroPalGQeDRR2wcA==","ciphertext":"3HkbH6huk0rsBZjiztb86G6YyfHek4xBpz9ch6YPPymMSzxfBtC+bA=="}	2026-05-28 17:55:29.95	{"version":"v1","algorithm":"aes-256-gcm","iv":"ViGyfRfP5r2PU4UI","authTag":"LhhRUYu7r7DyWrGWx5sLPg==","ciphertext":"w7xsZoZ3LLGHd9useHPu4xlzp6rGQrlkXuaovBhHoWiciOjG2HVsKw=="}	{"version":"v1","algorithm":"aes-256-gcm","iv":"OQ60XvchvzBjPTEv","authTag":"TLhmbYEvJmu2FuvW9PShnA==","ciphertext":"7nkuoc3wuHHjeGiIj2haV7il5zaTQ6aYAnspjkZLbvyNnkab4jWxvDaJJ9TqIRgnC9gU5YMLJg4tClkN"}	https://mmoda.painel.magazord.com.br	{"version":"v1","algorithm":"aes-256-gcm","iv":"CawsvGcRYH3bBmb3","authTag":"I48dzlfixurhWBI9zXhGpA==","ciphertext":"uJgUVHARRuUDRiPE2ARucJjxaFoM9jx13QpgCJFrogENF0h6iwnlyD+2ETt6gTWOGrPqvcHhWgmeZawOy3Pr6Q=="}	\N	2026-05-19 13:46:04.375	2026-05-28 11:55:29.952	Bearer	98308 98309 98310 98313 98314 98315 98619 101584 104142 104163 107041 393720 507943 575904 1563512 5990556 106168710 182224097 199272829 200802821 220621674 318257547 318257548 318257550 318257553 318257554 318257555 318257556 318257559 318257561 318257562 318257563 318257564 318257565 318257568 318257570 318257573 318257574 318257576 318257577 318257578 318257580 318257581 318257583 318257585 333936575 363921589 363921590 363921591 363921592 363921593 363921594 363921598 363921599 363953167 363953556 363953706 380039494 791588404 875116881 875116883 875116884 875116885 1649295804 1780272711 1869535257 5862218180 6239411327 6239420709 8494143799 8494143812 8494143816 13645012976 13645012997 13645012998 13645013013 13645013025 13645013026 13645013059 13645013060 13645013062 13645013063	2026-05-19 14:07:30.673	2026-05-28 11:55:29.951	{"version":"v1","algorithm":"aes-256-gcm","iv":"L7mLaja3isfDWAM5","authTag":"iKFzCy4kxh9xipV9HO8boA==","ciphertext":"yJXvOjrfjpBYEX48"}	BASIC_AUTH
\.


--
-- Data for Name: InvoiceMapping; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."InvoiceMapping" (id, "accountId", "orderMappingId", "blingInvoiceId", "magazordInvoiceId", "invoiceNumber", "invoiceSeries", "accessKey", xml, status, "issuedAt", "syncedToMagazordAt", "lastError", "rawBlingPayload", "rawMagazordResponse", "createdAt", "updatedAt", "blingOrderId", "magazordOrderId", "fiscalStatus", "issueDate", "authorizedAt", "canceledAt", "xmlHash", "totalAmount", "sourceHash", "targetHash", "lastSyncedAt") FROM stdin;
4d0cf044-f16e-47ca-b56d-95e0fc495ac6	72ecc0f2-dfc5-4de1-973d-d4812423145e	2f4b0ccd-fde4-44ce-849b-f704db75f5f9	bling-inv-no-xml-1	\N	124	1	35191111111111111111550010000001234567890124	\N	AUTHORIZED	\N	\N	\N	{"id": "bling-inv-no-xml-1", "serie": "1", "numero": "124", "status": "autorizada", "pedidoId": "bling-order-runtime-1", "valorNota": 99.9, "chaveAcesso": "35191111111111111111550010000001234567890124"}	\N	2026-05-18 12:36:43.576	2026-05-18 12:36:43.576	bling-order-runtime-1	\N	AUTHORIZED	\N	\N	\N	\N	99.9000	a1bef5152172aa049c81868aed77dda1fa5685e1fa9567e2306d5d8748cf57aa	\N	\N
e394f8a8-f082-4287-b863-36334db69f32	72ecc0f2-dfc5-4de1-973d-d4812423145e	2f4b0ccd-fde4-44ce-849b-f704db75f5f9	bling-inv-bad-key-1	\N	126	1	\N	<nfeProc><NFe></NFe></nfeProc>	AUTHORIZED	\N	\N	\N	{"id": "bling-inv-bad-key-1", "serie": "1", "numero": "126", "status": "autorizada", "pedidoId": "bling-order-runtime-1", "valorNota": 99.9, "chaveAcesso": "123"}	\N	2026-05-18 12:36:43.795	2026-05-18 12:36:43.795	bling-order-runtime-1	\N	AUTHORIZED	\N	\N	\N	8ab25d9a56cfcf054836f636e378db985bc84f19a364769336cc160ecddeda0c	99.9000	477903bc78361a789ba9aad376b63f411f89932278c1ecee9ae2cd0e7fc16dcd	\N	\N
18791511-51fb-4a86-9726-4ecc7fbfdf37	72ecc0f2-dfc5-4de1-973d-d4812423145e	2f4b0ccd-fde4-44ce-849b-f704db75f5f9	bling-inv-1	mag-inv-runtime-1	123	1	35191111111111111111550010000001234567890123	<nfeProc><NFe><infNFe Id="NFe35191111111111111111550010000001234567890123"></infNFe></NFe></nfeProc>	SKIPPED	\N	\N	\N	{"id": "bling-inv-1", "serie": "1", "numero": "123", "status": "autorizada", "pedidoId": "bling-order-runtime-1", "valorNota": 99.9, "chaveAcesso": "35191111111111111111550010000001234567890123"}	\N	2026-05-18 12:36:28.96	2026-05-18 14:54:52.658	bling-order-runtime-1	\N	AUTHORIZED	\N	\N	\N	961806ecc2946a1999171c8e330052dabd65da952d9b99a0c1ef31a53cf4e0ce	99.9000	780aca2ea0a6b4a7b909f452ddfb9e205c673b2de98f04fccbddd97b19cf6c26	\N	\N
f725e3e0-9a8c-46c3-8636-32a35728e468	72ecc0f2-dfc5-4de1-973d-d4812423145e	2f4b0ccd-fde4-44ce-849b-f704db75f5f9	bling-inv-cancel-1	\N	125	1	35191111111111111111550010000001234567890125	<nfeProc><NFe></NFe></nfeProc>	ERROR	\N	\N	Invoice is not ready for Magazord sync	{"id": "bling-inv-cancel-1", "serie": "1", "numero": "125", "status": "cancelada", "pedidoId": "bling-order-runtime-1", "valorNota": 99.9, "chaveAcesso": "35191111111111111111550010000001234567890125"}	\N	2026-05-18 12:36:43.689	2026-05-18 14:54:52.697	bling-order-runtime-1	\N	CANCELED	\N	\N	\N	8ab25d9a56cfcf054836f636e378db985bc84f19a364769336cc160ecddeda0c	99.9000	c8d7fa6bfa17e2944c3d6b63219e1336150da777773edf256a0131a0ab94df7c	\N	\N
10b82cb2-a9dd-4ed3-9408-0ce9557b2f72	cc4c9f05-cc54-4a38-bd81-e4998e6cea3d	\N	bling-inv-cancel-runtime-1	\N	123	1	35191111111111111111550010000001234567890123	<nfeProc><NFe><infNFe Id="NFe35191111111111111111550010000001234567890123"></infNFe></NFe></nfeProc>	CANCELLED	\N	\N	\N	{"id": "bling-inv-cancel-runtime-1", "serie": "1", "numero": "123", "status": "cancelada", "pedidoId": "bling-order-1", "valorNota": 99.9, "chaveAcesso": "35191111111111111111550010000001234567890123"}	\N	2026-05-18 17:58:35.09	2026-05-18 17:58:44.814	bling-order-1	\N	INVOICE_CANCELED	\N	\N	\N	961806ecc2946a1999171c8e330052dabd65da952d9b99a0c1ef31a53cf4e0ce	99.9000	7cc42d188d27450e33ce363d3201d1ce5c50bb0ea4bcf3d668fbdf0c196924e2	\N	\N
\.


--
-- Data for Name: JobAttempt; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."JobAttempt" (id, "accountId", "jobName", "queueName", entity, "entityId", status, "attemptNumber", "maxAttempts", "nextRetryAt", "lastError", payload, "createdAt", "updatedAt") FROM stdin;
a47605e7-b270-478c-b68a-f677c3c4086f	72ecc0f2-dfc5-4de1-973d-d4812423145e	sync-simple-product	catalog-product-queue	PRODUCT	SKU-JOBS-1978333314	DEAD	1	5	\N	Product mapping not found	{"sku": "SKU-JOBS-1978333314", "force": false, "accountId": "72ecc0f2-dfc5-4de1-973d-d4812423145e"}	2026-05-17 21:27:57.374	2026-05-17 21:27:57.423
862f279b-7b94-44e5-9e79-ea7cf31a554b	72ecc0f2-dfc5-4de1-973d-d4812423145e	sync-product-price	catalog-price-queue	PRODUCT	SKU-PRICE-JOBS-574342225	DEAD	1	5	\N	Product mapping not found	{"sku": "SKU-PRICE-JOBS-574342225", "force": false, "accountId": "72ecc0f2-dfc5-4de1-973d-d4812423145e"}	2026-05-17 21:28:20.824	2026-05-17 21:28:20.884
0d259fd3-f850-4dc6-9e5c-a25c9f3d3690	72ecc0f2-dfc5-4de1-973d-d4812423145e	sync-product-stock	catalog-stock-queue	PRODUCT	SKU-STOCK-JOBS-1815059046	DEAD	1	5	\N	Product mapping not found	{"sku": "SKU-STOCK-JOBS-1815059046", "force": false, "accountId": "72ecc0f2-dfc5-4de1-973d-d4812423145e"}	2026-05-17 21:28:20.852	2026-05-17 21:28:20.918
322c461e-41ef-4ef9-b81e-042eecb0a576	72ecc0f2-dfc5-4de1-973d-d4812423145e	sync-simple-product	catalog-product-queue	PRODUCT	SKU-JOBS-FINAL-42851466	DEAD	1	5	\N	Product mapping not found	{"sku": "SKU-JOBS-FINAL-42851466", "force": false, "accountId": "72ecc0f2-dfc5-4de1-973d-d4812423145e"}	2026-05-17 21:31:11.645	2026-05-17 21:31:11.688
04bb6bd0-d5cd-43fb-a011-9ff89e22a83f	72ecc0f2-dfc5-4de1-973d-d4812423145e	sync-order-to-bling	orders-queue	ORDER	mag-order-runtime-21	DEAD	1	5	\N	Order mapping not found	{"force": false, "accountId": "72ecc0f2-dfc5-4de1-973d-d4812423145e", "magazordOrderId": "mag-order-runtime-21"}	2026-05-18 21:03:03.255	2026-05-18 21:03:03.299
df42e173-e6a0-4936-8037-ed43d9a366fc	72ecc0f2-dfc5-4de1-973d-d4812423145e	sync-invoice-to-magazord	invoices-queue	INVOICE	bling-inv-runtime-21	DEAD	1	5	\N	Invoice not found	{"force": false, "accountId": "72ecc0f2-dfc5-4de1-973d-d4812423145e", "blingInvoiceId": "bling-inv-runtime-21"}	2026-05-18 21:03:03.245	2026-05-18 21:03:03.301
44d12759-8579-45df-93f5-6738a6c0ea28	72ecc0f2-dfc5-4de1-973d-d4812423145e	sync-fiscal-event-to-magazord	fiscal-events-queue	FISCAL_EVENT	cancel-runtime-21	DEAD	1	5	\N	Fiscal event not found	{"force": false, "accountId": "72ecc0f2-dfc5-4de1-973d-d4812423145e", "cancellationEventId": "cancel-runtime-21"}	2026-05-18 21:03:03.453	2026-05-18 21:03:03.486
47f66e0a-08b7-4878-bf05-84b3702f77ba	cc4c9f05-cc54-4a38-bd81-e4998e6cea3d	sync-order-to-bling	orders-queue	ORDER	reconciliation-runtime-mag-order-1	DEAD	1	5	\N	Order is not ready for Bling sync	{"force": false, "accountId": "cc4c9f05-cc54-4a38-bd81-e4998e6cea3d", "magazordOrderId": "reconciliation-runtime-mag-order-1"}	2026-05-19 09:59:01.962	2026-05-19 09:59:02.012
\.


--
-- Data for Name: OrderItemMapping; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."OrderItemMapping" (id, "orderMappingId", sku, "blingProductId", "magazordItemId", quantity, "unitPrice", discount, total, "rawPayload", "createdAt", "accountId", "externalItemId", "productMappingId", "variationMappingId", name, "position", "updatedAt") FROM stdin;
a6a314c2-b34f-4800-b23d-3780cd7d3b6c	2f4b0ccd-fde4-44ce-849b-f704db75f5f9	SKU-001	\N	item-1	1.0000	99.9000	0.0000	99.9000	{"id": "item-1", "sku": "SKU-001", "nome": "Produto Teste", "quantidade": 1, "valorTotal": 99.9, "valorUnitario": 99.9}	2026-05-17 23:52:11.367	72ecc0f2-dfc5-4de1-973d-d4812423145e	item-1	ea102d22-98ee-40e8-b165-43dad9b7387d	\N	Produto Teste	0	2026-05-17 23:52:23.288
492e4b12-27b0-4b9b-9ce3-885c59bb564d	8b8b9d2f-89c1-4c62-bbf1-5645c82db6e3	SKU-NAO-MAPEADO	\N	item-unmapped-1	1.0000	10.0000	0.0000	10.0000	{"id": "item-unmapped-1", "sku": "SKU-NAO-MAPEADO", "nome": "Produto Sem Mapping", "quantidade": 1, "valorTotal": 10, "valorUnitario": 10}	2026-05-17 23:52:30.606	72ecc0f2-dfc5-4de1-973d-d4812423145e	item-unmapped-1	\N	\N	Produto Sem Mapping	0	2026-05-17 23:52:30.606
ffd26b31-e95c-4517-a5d7-473a631ce16f	f3dd97c5-308a-4d48-8051-9a487e0b8f4b	SKU-001	\N	item-cancelled-1	1.0000	10.0000	0.0000	10.0000	{"id": "item-cancelled-1", "sku": "SKU-001", "nome": "Produto Teste", "quantidade": 1, "valorTotal": 10, "valorUnitario": 10}	2026-05-18 00:16:04.224	72ecc0f2-dfc5-4de1-973d-d4812423145e	item-cancelled-1	ea102d22-98ee-40e8-b165-43dad9b7387d	\N	Produto Teste	0	2026-05-18 00:16:04.224
3e170e46-e759-43cf-b0d0-d051960ac843	1cbca762-747e-4935-b784-65c2f3fe13d2	SKU-001	\N	item-cancelled-2	1.0000	10.0000	0.0000	10.0000	{"id": "item-cancelled-2", "sku": "SKU-001", "nome": "Produto Teste", "quantidade": 1, "valorTotal": 10, "valorUnitario": 10}	2026-05-18 00:18:48.486	72ecc0f2-dfc5-4de1-973d-d4812423145e	item-cancelled-2	ea102d22-98ee-40e8-b165-43dad9b7387d	\N	Produto Teste	0	2026-05-18 00:18:48.486
b1c6f081-4c58-42e4-bb45-82a5511efc8c	8e257dc6-5672-4055-ad4a-0ea298b91c84	SKU-001	\N	item-cancelled-1	1.0000	99.9000	0.0000	99.9000	{"id": "item-cancelled-1", "sku": "SKU-001", "nome": "Produto Teste", "quantidade": 1, "valorTotal": 99.9, "valorUnitario": 99.9}	2026-05-18 00:22:09.221	72ecc0f2-dfc5-4de1-973d-d4812423145e	item-cancelled-1	ea102d22-98ee-40e8-b165-43dad9b7387d	\N	Produto Teste	0	2026-05-18 00:22:09.221
7a68a437-bc40-4de1-a53e-1548b7882845	a09cbed4-4abc-4345-9368-436d81aa5d66	SKU-001	\N	item-cancelled-1	1.0000	99.9000	0.0000	99.9000	{"id": "item-cancelled-1", "sku": "SKU-001", "nome": "Produto Teste", "quantidade": 1, "valorTotal": 99.9, "valorUnitario": 99.9}	2026-05-18 00:24:16.112	72ecc0f2-dfc5-4de1-973d-d4812423145e	item-cancelled-1	ea102d22-98ee-40e8-b165-43dad9b7387d	\N	Produto Teste	0	2026-05-18 00:24:16.112
f579400b-a0e6-46a0-8288-729a84f5649f	3eecad17-01df-405c-903e-399bd902e0ae	57078117-25-MARI	\N	1	1.0000	70.0000	0.0000	70.0000	{"id": 1, "ean": null, "deposito": 186, "midiaAlt": "0266", "categoria": "Tênis", "codigoPai": "CA57078117-MARI", "descricao": "Tênis Cano Alto Velcro Infantil Marinho - Cauã - 25", "marcaNome": "Menina Mel", "midiaName": "0266.jpg", "midiaPath": "img/2023/07/produto/205479/", "produtoId": 58381, "valorItem": 70, "isPresente": false, "pedidoInfo": {"source": {"codigo": "57078117-25-MARI", "source": "Produto", "codigoOrigem": ""}, "personalizacao": null}, "quantidade": 1, "valorFrete": 7.24, "linkProduto": "tenis-cano-alto-velcro-infantil-marinho-caua", "produtoNome": "Tênis Cano Alto Velcro Infantil Marinho - Cauã", "produtoTipo": 1, "categoria_id": 139, "dataPreVenda": null, "depositoNome": "Lojista Pavani Calçados", "midiaTipoFile": "1", "produtoTitulo": "Tênis Cano Alto Velcro Infantil Marinho - Cauã", "valorDesconto": 0, "valorUnitario": 70, "valorAcrescimo": 0, "categoriaArvore": "Calçados,Meninos,Tênis", "pedidoItemKitId": null, "produtoDerivacaoId": 297336, "valorTransportadora": 7.24, "anuncioMarketplaceId": null, "produtoDerivacaoNome": "25", "pedidoTerceiroSituacao": null, "produtoDerivacaoCodigo": "57078117-25-MARI", "pedidoItemListaPresente": null, "produtoDerivacaoCodigoKit": null, "produtoDerivacaoCodigoConj": null}	2026-05-21 10:48:49.745	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	1	154d8623-4eb7-4c11-9818-39f0295a764b	\N	Tênis Cano Alto Velcro Infantil Marinho - Cauã - 25	0	2026-05-21 10:48:49.745
10716462-3f9a-4216-a7f8-243d25c0e5c8	3eecad17-01df-405c-903e-399bd902e0ae	57104002-25-PRET	\N	2	1.0000	55.0000	0.0000	55.0000	{"id": 2, "ean": null, "deposito": 186, "midiaAlt": "0354", "categoria": "Tênis", "codigoPai": "CA57104002-PRET", "descricao": "Tênis Calce Fácil Velcro Infantil Preto - Cauã - 25", "marcaNome": "Menina Mel", "midiaName": "0354.jpg", "midiaPath": "img/2023/08/produto/207847/", "produtoId": 73161, "valorItem": 55, "isPresente": false, "pedidoInfo": {"source": {"codigo": "57104002-25-PRET", "source": "Produto", "codigoOrigem": ""}, "personalizacao": null}, "quantidade": 1, "valorFrete": 5.68, "linkProduto": "tenis-calce-facil-velcro-infantil-preto-caua", "produtoNome": "Tênis Calce Fácil Velcro Infantil Preto - Cauã", "produtoTipo": 1, "categoria_id": 139, "dataPreVenda": null, "depositoNome": "Lojista Pavani Calçados", "midiaTipoFile": "1", "produtoTitulo": "Tênis Calce Fácil Velcro Infantil Preto - Cauã", "valorDesconto": 0, "valorUnitario": 55, "valorAcrescimo": 0, "categoriaArvore": "Calçados,Meninos,Tênis", "pedidoItemKitId": null, "produtoDerivacaoId": 350592, "valorTransportadora": 5.68, "anuncioMarketplaceId": null, "produtoDerivacaoNome": "25", "pedidoTerceiroSituacao": null, "produtoDerivacaoCodigo": "57104002-25-PRET", "pedidoItemListaPresente": null, "produtoDerivacaoCodigoKit": null, "produtoDerivacaoCodigoConj": null}	2026-05-21 10:48:49.757	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	2	10119924-ffbe-419a-97f4-dccbc6af3b11	\N	Tênis Calce Fácil Velcro Infantil Preto - Cauã - 25	1	2026-05-21 10:48:49.757
408b62cf-3dfd-4eb0-9db3-418920db03a0	3eecad17-01df-405c-903e-399bd902e0ae	60026155-25-AZUL	\N	3	1.0000	79.9000	0.0000	79.9000	{"id": 3, "ean": null, "deposito": 186, "midiaAlt": "190 0465 1", "categoria": "Tênis", "codigoPai": "190-944", "descricao": "Tênis Led Cano Alto Infantil Azul - Cauã - 25", "marcaNome": "Menina Mel", "midiaName": "190-0465-1.jpg", "midiaPath": "img/2023/12/produto/228271/", "produtoId": 79729, "valorItem": 79.9, "isPresente": false, "pedidoInfo": {"source": {"codigo": "60026155-25-AZUL", "source": "Produto", "codigoOrigem": ""}, "personalizacao": null}, "quantidade": 1, "valorFrete": 8.25, "linkProduto": "tenis-led-cano-alto-infantil-azul-caua-m", "produtoNome": "Tênis Led Cano Alto Infantil Azul - Cauã", "produtoTipo": 1, "categoria_id": 139, "dataPreVenda": null, "depositoNome": "Lojista Pavani Calçados", "midiaTipoFile": "1", "produtoTitulo": "Tênis Led Cano Alto Infantil Azul - Cauã", "valorDesconto": 0, "valorUnitario": 79.9, "valorAcrescimo": 0, "categoriaArvore": "Calçados,Meninos,Tênis", "pedidoItemKitId": null, "produtoDerivacaoId": 397168, "valorTransportadora": 8.25, "anuncioMarketplaceId": null, "produtoDerivacaoNome": "25", "pedidoTerceiroSituacao": null, "produtoDerivacaoCodigo": "60026155-25-AZUL", "pedidoItemListaPresente": null, "produtoDerivacaoCodigoKit": null, "produtoDerivacaoCodigoConj": null}	2026-05-21 10:48:49.765	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	3	713d9dbb-6055-4bcd-be74-1b5e9f29005e	\N	Tênis Led Cano Alto Infantil Azul - Cauã - 25	2	2026-05-21 10:48:49.765
a13f09b6-03e9-4e0b-9e60-99bba1727b3c	1babc270-c211-4279-b58b-c2b1adaff83a	57078117-25-MARI	\N	1	1.0000	70.0000	0.0000	70.0000	{"id": 1, "ean": null, "deposito": 186, "midiaAlt": "0266", "categoria": "Tênis", "codigoPai": "CA57078117-MARI", "descricao": "Tênis Cano Alto Velcro Infantil Marinho - Cauã - 25", "marcaNome": "Menina Mel", "midiaName": "0266.jpg", "midiaPath": "img/2023/07/produto/205479/", "produtoId": 58381, "valorItem": 70, "isPresente": false, "pedidoInfo": {"source": {"codigo": "57078117-25-MARI", "source": "Produto", "codigoOrigem": ""}, "personalizacao": null}, "quantidade": 1, "valorFrete": 7.24, "linkProduto": "tenis-cano-alto-velcro-infantil-marinho-caua", "produtoNome": "Tênis Cano Alto Velcro Infantil Marinho - Cauã", "produtoTipo": 1, "categoria_id": 139, "dataPreVenda": null, "depositoNome": "Lojista Pavani Calçados", "midiaTipoFile": "1", "produtoTitulo": "Tênis Cano Alto Velcro Infantil Marinho - Cauã", "valorDesconto": 0, "valorUnitario": 70, "valorAcrescimo": 0, "categoriaArvore": "Calçados,Meninos,Tênis", "pedidoItemKitId": null, "produtoDerivacaoId": 297336, "valorTransportadora": 7.24, "anuncioMarketplaceId": null, "produtoDerivacaoNome": "25", "pedidoTerceiroSituacao": null, "produtoDerivacaoCodigo": "57078117-25-MARI", "pedidoItemListaPresente": null, "produtoDerivacaoCodigoKit": null, "produtoDerivacaoCodigoConj": null}	2026-05-21 12:06:19.444	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	1	154d8623-4eb7-4c11-9818-39f0295a764b	\N	Tênis Cano Alto Velcro Infantil Marinho - Cauã - 25	0	2026-05-21 12:06:19.444
7de4dc8f-1484-4b7f-b0e2-933a73692b5f	1babc270-c211-4279-b58b-c2b1adaff83a	57104002-25-PRET	\N	2	1.0000	55.0000	0.0000	55.0000	{"id": 2, "ean": null, "deposito": 186, "midiaAlt": "0354", "categoria": "Tênis", "codigoPai": "CA57104002-PRET", "descricao": "Tênis Calce Fácil Velcro Infantil Preto - Cauã - 25", "marcaNome": "Menina Mel", "midiaName": "0354.jpg", "midiaPath": "img/2023/08/produto/207847/", "produtoId": 73161, "valorItem": 55, "isPresente": false, "pedidoInfo": {"source": {"codigo": "57104002-25-PRET", "source": "Produto", "codigoOrigem": ""}, "personalizacao": null}, "quantidade": 1, "valorFrete": 5.68, "linkProduto": "tenis-calce-facil-velcro-infantil-preto-caua", "produtoNome": "Tênis Calce Fácil Velcro Infantil Preto - Cauã", "produtoTipo": 1, "categoria_id": 139, "dataPreVenda": null, "depositoNome": "Lojista Pavani Calçados", "midiaTipoFile": "1", "produtoTitulo": "Tênis Calce Fácil Velcro Infantil Preto - Cauã", "valorDesconto": 0, "valorUnitario": 55, "valorAcrescimo": 0, "categoriaArvore": "Calçados,Meninos,Tênis", "pedidoItemKitId": null, "produtoDerivacaoId": 350592, "valorTransportadora": 5.68, "anuncioMarketplaceId": null, "produtoDerivacaoNome": "25", "pedidoTerceiroSituacao": null, "produtoDerivacaoCodigo": "57104002-25-PRET", "pedidoItemListaPresente": null, "produtoDerivacaoCodigoKit": null, "produtoDerivacaoCodigoConj": null}	2026-05-21 12:06:19.453	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	2	10119924-ffbe-419a-97f4-dccbc6af3b11	\N	Tênis Calce Fácil Velcro Infantil Preto - Cauã - 25	1	2026-05-21 12:06:19.453
10dab52d-342a-408e-b8d7-537dc88e1abb	1babc270-c211-4279-b58b-c2b1adaff83a	60026155-25-AZUL	\N	3	1.0000	79.9000	0.0000	79.9000	{"id": 3, "ean": null, "deposito": 186, "midiaAlt": "190 0465 1", "categoria": "Tênis", "codigoPai": "190-944", "descricao": "Tênis Led Cano Alto Infantil Azul - Cauã - 25", "marcaNome": "Menina Mel", "midiaName": "190-0465-1.jpg", "midiaPath": "img/2023/12/produto/228271/", "produtoId": 79729, "valorItem": 79.9, "isPresente": false, "pedidoInfo": {"source": {"codigo": "60026155-25-AZUL", "source": "Produto", "codigoOrigem": ""}, "personalizacao": null}, "quantidade": 1, "valorFrete": 8.25, "linkProduto": "tenis-led-cano-alto-infantil-azul-caua-m", "produtoNome": "Tênis Led Cano Alto Infantil Azul - Cauã", "produtoTipo": 1, "categoria_id": 139, "dataPreVenda": null, "depositoNome": "Lojista Pavani Calçados", "midiaTipoFile": "1", "produtoTitulo": "Tênis Led Cano Alto Infantil Azul - Cauã", "valorDesconto": 0, "valorUnitario": 79.9, "valorAcrescimo": 0, "categoriaArvore": "Calçados,Meninos,Tênis", "pedidoItemKitId": null, "produtoDerivacaoId": 397168, "valorTransportadora": 8.25, "anuncioMarketplaceId": null, "produtoDerivacaoNome": "25", "pedidoTerceiroSituacao": null, "produtoDerivacaoCodigo": "60026155-25-AZUL", "pedidoItemListaPresente": null, "produtoDerivacaoCodigoKit": null, "produtoDerivacaoCodigoConj": null}	2026-05-21 12:06:19.459	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	3	713d9dbb-6055-4bcd-be74-1b5e9f29005e	\N	Tênis Led Cano Alto Infantil Azul - Cauã - 25	2	2026-05-21 12:06:19.459
\.


--
-- Data for Name: OrderMapping; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."OrderMapping" (id, "accountId", "magazordOrderId", "magazordOrderNumber", "blingOrderId", "blingOrderNumber", status, "importedAt", "lastError", "idempotencyKey", "rawMagazordOrder", "rawBlingResponse", "createdAt", "updatedAt", "syncStatus", "customerDocument", "customerName", "customerEmail", "totalAmount", "sourceHash", "targetHash", "lastSyncedAt") FROM stdin;
f3dd97c5-308a-4d48-8051-9a487e0b8f4b	72ecc0f2-dfc5-4de1-973d-d4812423145e	mag-order-cancelled-1	1003	\N	\N	NEW	2026-05-18 00:16:04.211	\N	72ecc0f2-dfc5-4de1-973d-d4812423145e:mag-order-cancelled-1	{"id": "mag-order-cancelled-1", "itens": [{"id": "item-cancelled-1", "sku": "SKU-001", "nome": "Produto Teste", "quantidade": 1, "valorTotal": 10, "valorUnitario": 10}], "numero": "1003", "status": "cancelado", "cliente": {"nome": "Cliente Cancelado", "email": "cliente@example.com", "documento": "12345678901"}, "valorTotal": 10, "enderecoEntrega": {"uf": "SP", "cep": "01001000", "bairro": "Centro", "cidade": "Sao Paulo", "numero": "123", "logradouro": "Rua Teste"}}	\N	2026-05-18 00:16:04.212	2026-05-18 00:16:04.228	VALIDATING	12345678901	Cliente Cancelado	cliente@example.com	10.0000	ca7cd15cc71e47f48168f4518a08b308b3ec78a015f7ba92c04e5dcf9da7a219	\N	\N
1cbca762-747e-4935-b784-65c2f3fe13d2	72ecc0f2-dfc5-4de1-973d-d4812423145e	mag-order-cancelled-2	1004	\N	\N	NEW	2026-05-18 00:18:48.468	\N	72ecc0f2-dfc5-4de1-973d-d4812423145e:mag-order-cancelled-2	{"id": "mag-order-cancelled-2", "itens": [{"id": "item-cancelled-2", "sku": "SKU-001", "nome": "Produto Teste", "quantidade": 1, "valorTotal": 10, "valorUnitario": 10}], "numero": "1004", "status": "cancelado", "cliente": {"nome": "Cliente Cancelado", "email": "cliente@example.com", "documento": "12345678901"}, "valorTotal": 10, "enderecoEntrega": {"uf": "SP", "cep": "01001000", "bairro": "Centro", "cidade": "Sao Paulo", "numero": "123", "logradouro": "Rua Teste"}}	\N	2026-05-18 00:18:48.47	2026-05-18 00:18:48.49	VALIDATING	12345678901	Cliente Cancelado	cliente@example.com	10.0000	81abdfebf56633dd34356d8c4869a587081cfa78654334fd9b60cde74a58e6dd	\N	\N
2f4b0ccd-fde4-44ce-849b-f704db75f5f9	72ecc0f2-dfc5-4de1-973d-d4812423145e	mag-order-1	1001	bling-order-runtime-1	\N	SKIPPED	2026-05-17 23:52:11.349	\N	72ecc0f2-dfc5-4de1-973d-d4812423145e:mag-order-1	{"id": "mag-order-1", "itens": [{"id": "item-1", "sku": "SKU-001", "nome": "Produto Teste", "quantidade": 1, "valorTotal": 99.9, "valorUnitario": 99.9}], "numero": "1001", "status": "novo", "cliente": {"nome": "Cliente Teste", "email": "cliente@example.com", "telefone": "(11) 99999-9999", "documento": "12345678901"}, "valorTotal": 99.9, "enderecoEntrega": {"uf": "SP", "cep": "01001000", "bairro": "Centro", "cidade": "Sao Paulo", "numero": "123", "logradouro": "Rua Teste"}}	\N	2026-05-17 23:52:11.351	2026-05-18 00:21:57.237	SKIPPED	12345678901	Cliente Teste	cliente@example.com	99.9000	cd1554a3c7ea3f3b2b7d38a89f2906ce7f8e6a0604f1033bf4988e2a3a725bbc	\N	\N
8b8b9d2f-89c1-4c62-bbf1-5645c82db6e3	72ecc0f2-dfc5-4de1-973d-d4812423145e	mag-order-unmapped-1	1002	\N	\N	ERROR	2026-05-17 23:52:30.596	Order is not ready for Bling sync	72ecc0f2-dfc5-4de1-973d-d4812423145e:mag-order-unmapped-1	{"id": "mag-order-unmapped-1", "itens": [{"id": "item-unmapped-1", "sku": "SKU-NAO-MAPEADO", "nome": "Produto Sem Mapping", "quantidade": 1, "valorTotal": 10, "valorUnitario": 10}], "numero": "1002", "status": "novo", "cliente": {"nome": "Cliente Sem Mapping", "email": "cliente@example.com", "documento": "12345678901"}, "valorTotal": 10, "enderecoEntrega": {"uf": "SP", "cep": "01001000", "bairro": "Centro", "cidade": "Sao Paulo", "numero": "123", "logradouro": "Rua Teste"}}	\N	2026-05-17 23:52:30.598	2026-05-18 00:21:57.423	ERROR	12345678901	Cliente Sem Mapping	cliente@example.com	10.0000	fd3741d11280b03adddda7437bcdfe84d6e3c05479379f991e57c4f2dc5a3d96	\N	\N
8e257dc6-5672-4055-ad4a-0ea298b91c84	72ecc0f2-dfc5-4de1-973d-d4812423145e	mag-order-cancelled-3	1003	\N	\N	ERROR	2026-05-18 00:22:09.206	Bling token is missing	72ecc0f2-dfc5-4de1-973d-d4812423145e:mag-order-cancelled-3	{"id": "mag-order-cancelled-3", "itens": [{"id": "item-cancelled-1", "sku": "SKU-001", "nome": "Produto Teste", "quantidade": 1, "valorTotal": 99.9, "valorUnitario": 99.9}], "numero": "1003", "status": "cancelado", "cliente": {"nome": "Cliente Cancelado", "email": "cliente@example.com", "telefone": "(11) 99999-9999", "documento": "12345678901"}, "valorTotal": 99.9, "enderecoEntrega": {"uf": "SP", "cep": "01001000", "bairro": "Centro", "cidade": "Sao Paulo", "numero": "123", "logradouro": "Rua Teste"}}	\N	2026-05-18 00:22:09.208	2026-05-18 00:22:09.36	ERROR	12345678901	Cliente Cancelado	cliente@example.com	99.9000	8cd9c90d6fd2d05526f1e6709caf19fb4f1fd3bee66fbffea19ee70264b09d11	\N	\N
a09cbed4-4abc-4345-9368-436d81aa5d66	72ecc0f2-dfc5-4de1-973d-d4812423145e	mag-order-cancelled-4	1004	\N	\N	ERROR	2026-05-18 00:24:16.097	Order is not ready for Bling sync	72ecc0f2-dfc5-4de1-973d-d4812423145e:mag-order-cancelled-4	{"id": "mag-order-cancelled-4", "itens": [{"id": "item-cancelled-1", "sku": "SKU-001", "nome": "Produto Teste", "quantidade": 1, "valorTotal": 99.9, "valorUnitario": 99.9}], "numero": "1004", "status": "cancelado", "cliente": {"nome": "Cliente Cancelado", "email": "cliente@example.com", "telefone": "(11) 99999-9999", "documento": "12345678901"}, "valorTotal": 99.9, "enderecoEntrega": {"uf": "SP", "cep": "01001000", "bairro": "Centro", "cidade": "Sao Paulo", "numero": "123", "logradouro": "Rua Teste"}}	\N	2026-05-18 00:24:16.1	2026-05-18 00:24:16.252	ERROR	12345678901	Cliente Cancelado	cliente@example.com	99.9000	e77771cbcbdd5aff3fb9f20333efcfef90f1971b761972ad60c81c979b64a90f	\N	\N
reconciliation-runtime-order-1	cc4c9f05-cc54-4a38-bd81-e4998e6cea3d	reconciliation-runtime-mag-order-1	\N	\N	\N	ERROR	\N	Order is not ready for Bling sync	reconciliation-runtime-key-1	\N	\N	2026-05-19 09:58:36.137	2026-05-19 09:59:02.005	ERROR	\N	\N	\N	\N	\N	\N	\N
3eecad17-01df-405c-903e-399bd902e0ae	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	2401028	473	\N	\N	NEW	2026-05-21 10:48:49.716	\N	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:2401028	{"id": 2401028, "cep": "09791100", "tags": [], "bairro": "Ferrazópolis", "codigo": "0012605146661", "numero": "473", "origem": 1, "boletos": [], "cupomId": null, "id_loja": 1, "lojaUrl": "https://www.mmoda.com.br", "dataHora": "2026-05-20 22:13:36-03", "lojaNome": "Mmoda", "paisNome": null, "pedidoIp": "179.241.193.103", "pessoaId": 1934031, "bloqueios": [], "cidadeNome": "São Bernardo do Campo", "logradouro": "Avenida Visconde de Cairú", "pessoaNome": "Keli dias da costa ", "pessoaSexo": null, "pessoaTipo": 1, "valorFrete": "21.17", "valorTotal": "226.07", "complemento": "Casa 1", "cupomCodigo": null, "estadoSigla": "SP", "pessoaEmail": "kellydiasss21@gmail.com", "dataPreVenda": null, "valorProduto": "204.900000", "linkAvaliacao": "https://www.mmoda.com.br/avaliacao?token=eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIwMDEyNjA1MTQ2NjYxIiwiZW1haWwiOiJrZWxseWRpYXNzczIxQGdtYWlsLmNvbSIsImlhdCI6MTc3OTM2MDUyOSwiZXhwIjoxNzgyMDM4OTI5LCJjcGZDbnBqIjoiMDc2Ljg1MC43OTMtNjQifQ.w5jtzgVUg4SUy_dKMDAEz25cO03NvWSM3GWyUuMeG0U", "linkPagamento": null, "lojaUrlImagem": "https://mmoda.cdn.magazord.com.br", "marketplaceId": null, "pessoaCpfCnpj": "076.850.793-64", "valorDesconto": "0.00", "valorPresente": "0.00", "codigoVendedor": null, "monitoraPedido": false, "pedidoSituacao": 4, "tipoCadastroPM": null, "valorAcrescimo": "0.00", "dataMarketplace": null, "lojasOficiaisId": [], "marketplaceNome": null, "mostraProcessos": false, "pedidoHistorico": [{"id": 13461916, "tipo": 1, "etapa": 2, "dataHora": "2026-05-20 22:13:36-03", "situacao": 1, "nomeUsuario": "Keli dias da costa ", "tipoUsuario": "E-Commerce", "pedidoSituacao": 1, "pedidoRastreioId": "4384122", "pedidoSituacaoDescricao": "Aguardando Pagamento", "pedidoSituacaoDescricaoDetalhada": "Aguardando Pagamento"}, {"id": 13461917, "tipo": 1, "etapa": 3, "dataHora": "2026-05-20 22:14:53-03", "situacao": 3, "nomeUsuario": "Gateway - Magamobi", "tipoUsuario": "WebService", "pedidoSituacao": 4, "pedidoRastreioId": "4384122", "pedidoSituacaoDescricao": "Crédito e Cadastro Aprovados", "pedidoSituacaoDescricaoDetalhada": "Aprovado"}], "pedidoPromocoes": {"totalDesconto": 0, "promocoesUtilizadas": [], "totalPromocoesUtilizadas": 0}, "valorTotalFinal": 226.07, "codigoSecundario": null, "creditoUtilizado": null, "formaPagamentoId": 17, "nomeDestinatario": "Keli dias da costa", "cashbackUtilizado": null, "codigoMarketplace": null, "cupomTipoDesconto": null, "lojaMarketplaceId": null, "cupomValorDesconto": null, "formaPagamentoNome": "Pix", "formaRecebimentoId": 64, "gatewayPagamentoId": 19, "pedidoAnaliseRisco": null, "pedidoPagamentoAme": null, "pedidoPagamentoPix": {"valor": "226.07", "qrCode": "00020101021226800014br.gov.bcb.pix2558pix.asaas.com/qr/cobv/8c567d2b-447d-4a30-b7e5-169174269f465204000053039865802BR5925COMERCIO DIGITAL M MODAS 6006Gaspar61088911425862070503***63048239", "situacao": 3, "dataExpiracao": "2026-05-21 04:13:36-0300", "qrCodeAsImageBase64": "iVBORw0KGgoAAAANSUhEUgAAAJYAAACWAQMAAAAGz+OhAAAABlBMVEX///8AAABVwtN+AAAAAXRSTlMAQObYZgAAAAlwSFlzAAAOxAAADsQBlSsOGwAAAmZJREFUSImllsHJwzAMhRV88C1eIJA1fCh4pWyQbJCVDDlkDUMWcG45mOp/L6V39Y+hhn4twpb0niyq79fscretQ+yyHKpNrKxI/5qH1LWpSE2ry/Iys0P7Vygiro5Z3Or292OWluLPPA9R0nr8yBjlxJ1Sl+efGO6WlvFCNo6Mr9/7/psxz9Ox99/tm3sL45rdhVD4fVP5Lgtr/u0Wl2vSIkFXiYj3hLmry6Gk0KaWQp70Ou1svMKmQ6wSxr0XGXlCM1MGRZ/W5lXZG88YKuNqi2Fb743JNrNBziyFoQZhmgTCsTLHXitJWygewpGIszxh496hMqlPuBv+cORqZ+L7pJp7mZunAjKOa2XHjrZgoeAbiKTaPWNjVl0EXhKGyKbxPLORFWzz4HVbSkK17j61slHv1eED4QRlqzxh4uUVXKaSr3NbUf1sZrf/6UU/9bcPdXZWGO+4KrUf2lw+efk/48VWGpkWVL/qx5tsDI3eJkWhVsZDmjo7cxq2Cg9jKFrpp+//z3RHdlGoPBeBwUusdgaxQ2wRyb7l4jIOaWXNn1sVzxPomwbay0MW0LbsWBijWyRCg1ZGA4V0JSlGkVtUww+Mw1BvG97PBkNmoR6wQ5FnFIp9ElrQ/AODDzmF/2GcUAEtfTzMxNhcGKmoL4SzLe7S/IhxtCHFLDxdRRXqsTIsTHZq/7gCzby3M3SEg3ee0D6CVlipPGK3dB1Pxd6FoZzNzPjm0hIhl4OlvfvlB+aqYpKEEUaGvNw1f8Rkcgpv51z4PBysjO/Y4DCPkI833o7KsW1kVOiKZ+O2wjQwU+S+4L/ZHyY30pQOfGIzAAAAAElFTkSuQmCC"}, "pedidoSituacaoTipo": 1, "arrayPedidoRastreio": [{"id": 4384122, "link": null, "situacao": 5, "diasUteis": 9, "embalagens": null, "pedidoItem": [{"id": 1, "ean": null, "deposito": 186, "midiaAlt": "0266", "categoria": "Tênis", "codigoPai": "CA57078117-MARI", "descricao": "Tênis Cano Alto Velcro Infantil Marinho - Cauã - 25", "marcaNome": "Menina Mel", "midiaName": "0266.jpg", "midiaPath": "img/2023/07/produto/205479/", "produtoId": 58381, "valorItem": 70, "isPresente": false, "pedidoInfo": {"source": {"codigo": "57078117-25-MARI", "source": "Produto", "codigoOrigem": ""}, "personalizacao": null}, "quantidade": 1, "valorFrete": 7.24, "linkProduto": "tenis-cano-alto-velcro-infantil-marinho-caua", "produtoNome": "Tênis Cano Alto Velcro Infantil Marinho - Cauã", "produtoTipo": 1, "categoria_id": 139, "dataPreVenda": null, "depositoNome": "Lojista Pavani Calçados", "midiaTipoFile": "1", "produtoTitulo": "Tênis Cano Alto Velcro Infantil Marinho - Cauã", "valorDesconto": 0, "valorUnitario": 70, "valorAcrescimo": 0, "categoriaArvore": "Calçados,Meninos,Tênis", "pedidoItemKitId": null, "produtoDerivacaoId": 297336, "valorTransportadora": 7.24, "anuncioMarketplaceId": null, "produtoDerivacaoNome": "25", "pedidoTerceiroSituacao": null, "produtoDerivacaoCodigo": "57078117-25-MARI", "pedidoItemListaPresente": null, "produtoDerivacaoCodigoKit": null, "produtoDerivacaoCodigoConj": null}, {"id": 2, "ean": null, "deposito": 186, "midiaAlt": "0354", "categoria": "Tênis", "codigoPai": "CA57104002-PRET", "descricao": "Tênis Calce Fácil Velcro Infantil Preto - Cauã - 25", "marcaNome": "Menina Mel", "midiaName": "0354.jpg", "midiaPath": "img/2023/08/produto/207847/", "produtoId": 73161, "valorItem": 55, "isPresente": false, "pedidoInfo": {"source": {"codigo": "57104002-25-PRET", "source": "Produto", "codigoOrigem": ""}, "personalizacao": null}, "quantidade": 1, "valorFrete": 5.68, "linkProduto": "tenis-calce-facil-velcro-infantil-preto-caua", "produtoNome": "Tênis Calce Fácil Velcro Infantil Preto - Cauã", "produtoTipo": 1, "categoria_id": 139, "dataPreVenda": null, "depositoNome": "Lojista Pavani Calçados", "midiaTipoFile": "1", "produtoTitulo": "Tênis Calce Fácil Velcro Infantil Preto - Cauã", "valorDesconto": 0, "valorUnitario": 55, "valorAcrescimo": 0, "categoriaArvore": "Calçados,Meninos,Tênis", "pedidoItemKitId": null, "produtoDerivacaoId": 350592, "valorTransportadora": 5.68, "anuncioMarketplaceId": null, "produtoDerivacaoNome": "25", "pedidoTerceiroSituacao": null, "produtoDerivacaoCodigo": "57104002-25-PRET", "pedidoItemListaPresente": null, "produtoDerivacaoCodigoKit": null, "produtoDerivacaoCodigoConj": null}, {"id": 3, "ean": null, "deposito": 186, "midiaAlt": "190 0465 1", "categoria": "Tênis", "codigoPai": "190-944", "descricao": "Tênis Led Cano Alto Infantil Azul - Cauã - 25", "marcaNome": "Menina Mel", "midiaName": "190-0465-1.jpg", "midiaPath": "img/2023/12/produto/228271/", "produtoId": 79729, "valorItem": 79.9, "isPresente": false, "pedidoInfo": {"source": {"codigo": "60026155-25-AZUL", "source": "Produto", "codigoOrigem": ""}, "personalizacao": null}, "quantidade": 1, "valorFrete": 8.25, "linkProduto": "tenis-led-cano-alto-infantil-azul-caua-m", "produtoNome": "Tênis Led Cano Alto Infantil Azul - Cauã", "produtoTipo": 1, "categoria_id": 139, "dataPreVenda": null, "depositoNome": "Lojista Pavani Calçados", "midiaTipoFile": "1", "produtoTitulo": "Tênis Led Cano Alto Infantil Azul - Cauã", "valorDesconto": 0, "valorUnitario": 79.9, "valorAcrescimo": 0, "categoriaArvore": "Calçados,Meninos,Tênis", "pedidoItemKitId": null, "produtoDerivacaoId": 397168, "valorTransportadora": 8.25, "anuncioMarketplaceId": null, "produtoDerivacaoNome": "25", "pedidoTerceiroSituacao": null, "produtoDerivacaoCodigo": "60026155-25-AZUL", "pedidoItemListaPresente": null, "produtoDerivacaoCodigoKit": null, "produtoDerivacaoCodigoConj": null}], "valorFrete": "21.17", "lojistaNome": "Pavani Calçados", "pedidoItemKit": [], "codigoRastreio": null, "pedidoSituacao": 4, "naoGeraRastreio": null, "pedidoNotaFiscal": null, "transportadoraId": 12, "dataLimitePostagem": "2026-05-27 22:14:53-03", "pedidoSituacaoTipo": 1, "transportadoraNome": "Lojistas", "transportadoraTipo": 0, "pedidoLojistaCodigo": 3079055, "pedidoSituacaoEtapa": 3, "pedidoRastreioHistorico": null, "pedidoSituacaoDescricao": "Crédito e Cadastro Aprovados", "transportadoraServicoId": 25, "dataLimiteEntregaCliente": "2026-06-02", "valorFreteTransportadora": "21.17", "dataEntregaTransportadora": null, "transportadoraAgenciaNome": null, "transportadoraServicoTipo": 1, "dataPostagemTransportadora": null, "transportadoraTextoEntrega": null, "transportadoraServicoOpcoes": null, "transportadoraServicoDescricao": "PAC", "dataLimiteEntregaTransportadora": null, "pedidoSituacaoDescricaoDetalhada": "Aprovado", "transportadoraAgenciaCodigoServico": null}], "condicaoPagamentoId": 1, "lojaDoMarketplaceId": null, "lojaMarketplaceNome": null, "pedidoSituacaoEtapa": 3, "valorPersonalizacao": null, "formaRecebimentoNome": "MagaPay (Asaas)", "pedidoTrackingParams": {"pe": "login", "start_buy": "1779325277", "dispositivo": 2}, "pedidoTrackingSource": null, "pessoaDataNascimento": "1999-04-22", "condicaoPagamentoNome": "À Vista", "lojaDoMarketplaceNome": null, "lojaMarketplaceOpcoes": null, "pedidoSituacaoDescricao": "Crédito e Cadastro Aprovados", "pedidoTrackingUserAgent": "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Mobile Safari/537.36", "pedidoTrackingConversion": true, "condicaoPagamentoParcelas": 1, "pedidoTrackingCountryCode": "BR", "pedidoSituacaoDescricaoDetalhada": "Aprovado"}	\N	2026-05-21 10:48:49.725	2026-05-21 10:48:49.769	VALIDATING	\N	Cliente sem nome	\N	226.0700	37bf5e8cd2aa20ec278e32f215a80907e3323e57b407b65a507af1516bd7926a	\N	\N
1babc270-c211-4279-b58b-c2b1adaff83a	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	0012605146661	473	25902929271	\N	IMPORTED_TO_BLING	2026-05-21 12:06:19.409	[\n  {\n    "code": "invalid_union",\n    "errors": [\n      [\n        {\n          "expected": "string",\n          "code": "invalid_type",\n          "path": [],\n          "message": "Invalid input: expected string, received undefined"\n        }\n      ],\n      [\n        {\n          "expected": "number",\n          "code": "invalid_type",\n          "path": [],\n          "message": "Invalid input: expected number, received undefined"\n        }\n      ]\n    ],\n    "path": [\n      "id"\n    ],\n    "message": "Invalid input"\n  }\n]	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:0012605146661	{"id": 2401028, "cep": "09791100", "tags": [], "bairro": "Ferrazópolis", "codigo": "0012605146661", "numero": "473", "origem": 1, "boletos": [], "cupomId": null, "id_loja": 1, "lojaUrl": "https://www.mmoda.com.br", "dataHora": "2026-05-20 22:13:36-03", "lojaNome": "Mmoda", "paisNome": null, "pedidoIp": "179.241.193.103", "pessoaId": 1934031, "bloqueios": [], "cidadeNome": "São Bernardo do Campo", "logradouro": "Avenida Visconde de Cairú", "pessoaNome": "Keli dias da costa ", "pessoaSexo": null, "pessoaTipo": 1, "valorFrete": "21.17", "valorTotal": "226.07", "complemento": "Casa 1", "cupomCodigo": null, "estadoSigla": "SP", "pessoaEmail": "kellydiasss21@gmail.com", "dataPreVenda": null, "valorProduto": "204.900000", "linkAvaliacao": "https://www.mmoda.com.br/avaliacao?token=eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIwMDEyNjA1MTQ2NjYxIiwiZW1haWwiOiJrZWxseWRpYXNzczIxQGdtYWlsLmNvbSIsImlhdCI6MTc3OTM2NTE3OSwiZXhwIjoxNzgyMDQzNTc5LCJjcGZDbnBqIjoiMDc2Ljg1MC43OTMtNjQifQ.bxt42syVm5_1YJndQo9-1KKn6Ey604-or-wOmK99FWw", "linkPagamento": null, "lojaUrlImagem": "https://mmoda.cdn.magazord.com.br", "marketplaceId": null, "pessoaCpfCnpj": "076.850.793-64", "valorDesconto": "0.00", "valorPresente": "0.00", "codigoVendedor": null, "monitoraPedido": false, "pedidoSituacao": 4, "tipoCadastroPM": null, "valorAcrescimo": "0.00", "dataMarketplace": null, "lojasOficiaisId": [], "marketplaceNome": null, "mostraProcessos": false, "pedidoHistorico": [{"id": 13461916, "tipo": 1, "etapa": 2, "dataHora": "2026-05-20 22:13:36-03", "situacao": 1, "nomeUsuario": "Keli dias da costa ", "tipoUsuario": "E-Commerce", "pedidoSituacao": 1, "pedidoRastreioId": "4384122", "pedidoSituacaoDescricao": "Aguardando Pagamento", "pedidoSituacaoDescricaoDetalhada": "Aguardando Pagamento"}, {"id": 13461917, "tipo": 1, "etapa": 3, "dataHora": "2026-05-20 22:14:53-03", "situacao": 3, "nomeUsuario": "Gateway - Magamobi", "tipoUsuario": "WebService", "pedidoSituacao": 4, "pedidoRastreioId": "4384122", "pedidoSituacaoDescricao": "Crédito e Cadastro Aprovados", "pedidoSituacaoDescricaoDetalhada": "Aprovado"}], "pedidoPromocoes": {"totalDesconto": 0, "promocoesUtilizadas": [], "totalPromocoesUtilizadas": 0}, "valorTotalFinal": 226.07, "codigoSecundario": null, "creditoUtilizado": null, "formaPagamentoId": 17, "nomeDestinatario": "Keli dias da costa", "cashbackUtilizado": null, "codigoMarketplace": null, "cupomTipoDesconto": null, "lojaMarketplaceId": null, "cupomValorDesconto": null, "formaPagamentoNome": "Pix", "formaRecebimentoId": 64, "gatewayPagamentoId": 19, "pedidoAnaliseRisco": null, "pedidoPagamentoAme": null, "pedidoPagamentoPix": {"valor": "226.07", "qrCode": "00020101021226800014br.gov.bcb.pix2558pix.asaas.com/qr/cobv/8c567d2b-447d-4a30-b7e5-169174269f465204000053039865802BR5925COMERCIO DIGITAL M MODAS 6006Gaspar61088911425862070503***63048239", "situacao": 3, "dataExpiracao": "2026-05-21 04:13:36-0300", "qrCodeAsImageBase64": "iVBORw0KGgoAAAANSUhEUgAAAJYAAACWAQMAAAAGz+OhAAAABlBMVEX///8AAABVwtN+AAAAAXRSTlMAQObYZgAAAAlwSFlzAAAOxAAADsQBlSsOGwAAAmZJREFUSImllsHJwzAMhRV88C1eIJA1fCh4pWyQbJCVDDlkDUMWcG45mOp/L6V39Y+hhn4twpb0niyq79fscretQ+yyHKpNrKxI/5qH1LWpSE2ry/Iys0P7Vygiro5Z3Or292OWluLPPA9R0nr8yBjlxJ1Sl+efGO6WlvFCNo6Mr9/7/psxz9Ox99/tm3sL45rdhVD4fVP5Lgtr/u0Wl2vSIkFXiYj3hLmry6Gk0KaWQp70Ou1svMKmQ6wSxr0XGXlCM1MGRZ/W5lXZG88YKuNqi2Fb743JNrNBziyFoQZhmgTCsTLHXitJWygewpGIszxh496hMqlPuBv+cORqZ+L7pJp7mZunAjKOa2XHjrZgoeAbiKTaPWNjVl0EXhKGyKbxPLORFWzz4HVbSkK17j61slHv1eED4QRlqzxh4uUVXKaSr3NbUf1sZrf/6UU/9bcPdXZWGO+4KrUf2lw+efk/48VWGpkWVL/qx5tsDI3eJkWhVsZDmjo7cxq2Cg9jKFrpp+//z3RHdlGoPBeBwUusdgaxQ2wRyb7l4jIOaWXNn1sVzxPomwbay0MW0LbsWBijWyRCg1ZGA4V0JSlGkVtUww+Mw1BvG97PBkNmoR6wQ5FnFIp9ElrQ/AODDzmF/2GcUAEtfTzMxNhcGKmoL4SzLe7S/IhxtCHFLDxdRRXqsTIsTHZq/7gCzby3M3SEg3ee0D6CVlipPGK3dB1Pxd6FoZzNzPjm0hIhl4OlvfvlB+aqYpKEEUaGvNw1f8Rkcgpv51z4PBysjO/Y4DCPkI833o7KsW1kVOiKZ+O2wjQwU+S+4L/ZHyY30pQOfGIzAAAAAElFTkSuQmCC"}, "pedidoSituacaoTipo": 1, "arrayPedidoRastreio": [{"id": 4384122, "link": null, "situacao": 5, "diasUteis": 9, "embalagens": null, "pedidoItem": [{"id": 1, "ean": null, "deposito": 186, "midiaAlt": "0266", "categoria": "Tênis", "codigoPai": "CA57078117-MARI", "descricao": "Tênis Cano Alto Velcro Infantil Marinho - Cauã - 25", "marcaNome": "Menina Mel", "midiaName": "0266.jpg", "midiaPath": "img/2023/07/produto/205479/", "produtoId": 58381, "valorItem": 70, "isPresente": false, "pedidoInfo": {"source": {"codigo": "57078117-25-MARI", "source": "Produto", "codigoOrigem": ""}, "personalizacao": null}, "quantidade": 1, "valorFrete": 7.24, "linkProduto": "tenis-cano-alto-velcro-infantil-marinho-caua", "produtoNome": "Tênis Cano Alto Velcro Infantil Marinho - Cauã", "produtoTipo": 1, "categoria_id": 139, "dataPreVenda": null, "depositoNome": "Lojista Pavani Calçados", "midiaTipoFile": "1", "produtoTitulo": "Tênis Cano Alto Velcro Infantil Marinho - Cauã", "valorDesconto": 0, "valorUnitario": 70, "valorAcrescimo": 0, "categoriaArvore": "Calçados,Meninos,Tênis", "pedidoItemKitId": null, "produtoDerivacaoId": 297336, "valorTransportadora": 7.24, "anuncioMarketplaceId": null, "produtoDerivacaoNome": "25", "pedidoTerceiroSituacao": null, "produtoDerivacaoCodigo": "57078117-25-MARI", "pedidoItemListaPresente": null, "produtoDerivacaoCodigoKit": null, "produtoDerivacaoCodigoConj": null}, {"id": 2, "ean": null, "deposito": 186, "midiaAlt": "0354", "categoria": "Tênis", "codigoPai": "CA57104002-PRET", "descricao": "Tênis Calce Fácil Velcro Infantil Preto - Cauã - 25", "marcaNome": "Menina Mel", "midiaName": "0354.jpg", "midiaPath": "img/2023/08/produto/207847/", "produtoId": 73161, "valorItem": 55, "isPresente": false, "pedidoInfo": {"source": {"codigo": "57104002-25-PRET", "source": "Produto", "codigoOrigem": ""}, "personalizacao": null}, "quantidade": 1, "valorFrete": 5.68, "linkProduto": "tenis-calce-facil-velcro-infantil-preto-caua", "produtoNome": "Tênis Calce Fácil Velcro Infantil Preto - Cauã", "produtoTipo": 1, "categoria_id": 139, "dataPreVenda": null, "depositoNome": "Lojista Pavani Calçados", "midiaTipoFile": "1", "produtoTitulo": "Tênis Calce Fácil Velcro Infantil Preto - Cauã", "valorDesconto": 0, "valorUnitario": 55, "valorAcrescimo": 0, "categoriaArvore": "Calçados,Meninos,Tênis", "pedidoItemKitId": null, "produtoDerivacaoId": 350592, "valorTransportadora": 5.68, "anuncioMarketplaceId": null, "produtoDerivacaoNome": "25", "pedidoTerceiroSituacao": null, "produtoDerivacaoCodigo": "57104002-25-PRET", "pedidoItemListaPresente": null, "produtoDerivacaoCodigoKit": null, "produtoDerivacaoCodigoConj": null}, {"id": 3, "ean": null, "deposito": 186, "midiaAlt": "190 0465 1", "categoria": "Tênis", "codigoPai": "190-944", "descricao": "Tênis Led Cano Alto Infantil Azul - Cauã - 25", "marcaNome": "Menina Mel", "midiaName": "190-0465-1.jpg", "midiaPath": "img/2023/12/produto/228271/", "produtoId": 79729, "valorItem": 79.9, "isPresente": false, "pedidoInfo": {"source": {"codigo": "60026155-25-AZUL", "source": "Produto", "codigoOrigem": ""}, "personalizacao": null}, "quantidade": 1, "valorFrete": 8.25, "linkProduto": "tenis-led-cano-alto-infantil-azul-caua-m", "produtoNome": "Tênis Led Cano Alto Infantil Azul - Cauã", "produtoTipo": 1, "categoria_id": 139, "dataPreVenda": null, "depositoNome": "Lojista Pavani Calçados", "midiaTipoFile": "1", "produtoTitulo": "Tênis Led Cano Alto Infantil Azul - Cauã", "valorDesconto": 0, "valorUnitario": 79.9, "valorAcrescimo": 0, "categoriaArvore": "Calçados,Meninos,Tênis", "pedidoItemKitId": null, "produtoDerivacaoId": 397168, "valorTransportadora": 8.25, "anuncioMarketplaceId": null, "produtoDerivacaoNome": "25", "pedidoTerceiroSituacao": null, "produtoDerivacaoCodigo": "60026155-25-AZUL", "pedidoItemListaPresente": null, "produtoDerivacaoCodigoKit": null, "produtoDerivacaoCodigoConj": null}], "valorFrete": "21.17", "lojistaNome": "Pavani Calçados", "pedidoItemKit": [], "codigoRastreio": null, "pedidoSituacao": 4, "naoGeraRastreio": null, "pedidoNotaFiscal": null, "transportadoraId": 12, "dataLimitePostagem": "2026-05-27 22:14:53-03", "pedidoSituacaoTipo": 1, "transportadoraNome": "Lojistas", "transportadoraTipo": 0, "pedidoLojistaCodigo": 3079055, "pedidoSituacaoEtapa": 3, "pedidoRastreioHistorico": null, "pedidoSituacaoDescricao": "Crédito e Cadastro Aprovados", "transportadoraServicoId": 25, "dataLimiteEntregaCliente": "2026-06-02", "valorFreteTransportadora": "21.17", "dataEntregaTransportadora": null, "transportadoraAgenciaNome": null, "transportadoraServicoTipo": 1, "dataPostagemTransportadora": null, "transportadoraTextoEntrega": null, "transportadoraServicoOpcoes": null, "transportadoraServicoDescricao": "PAC", "dataLimiteEntregaTransportadora": null, "pedidoSituacaoDescricaoDetalhada": "Aprovado", "transportadoraAgenciaCodigoServico": null}], "condicaoPagamentoId": 1, "lojaDoMarketplaceId": null, "lojaMarketplaceNome": null, "pedidoSituacaoEtapa": 3, "valorPersonalizacao": null, "formaRecebimentoNome": "MagaPay (Asaas)", "pedidoTrackingParams": {"pe": "login", "start_buy": "1779325277", "dispositivo": 2}, "pedidoTrackingSource": null, "pessoaDataNascimento": "1999-04-22", "condicaoPagamentoNome": "À Vista", "lojaDoMarketplaceNome": null, "lojaMarketplaceOpcoes": null, "pedidoSituacaoDescricao": "Crédito e Cadastro Aprovados", "pedidoTrackingUserAgent": "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Mobile Safari/537.36", "pedidoTrackingConversion": true, "condicaoPagamentoParcelas": 1, "pedidoTrackingCountryCode": "BR", "pedidoSituacaoDescricaoDetalhada": "Aprovado"}	{"found": true, "rawPayload": {"id": "25880738694", "data": "2026-05-22", "loja": {"id": 204957343, "unidadeNegocio": {"id": 1793695}}, "total": 32.9, "numero": "46371", "contato": {"id": 18153998308, "nome": "Geane da Silva Pereira", "tipoPessoa": "F", "numeroDocumento": "03999477288"}, "situacao": "0", "dataSaida": "2026-05-22", "numeroLoja": "GSH1YV31900N033", "dataPrevista": "0000-00-00", "totalProdutos": 37.9}, "blingOrderId": "25880738694", "externalReference": "GSH1YV31900N033"}	2026-05-21 12:06:19.417	2026-05-25 19:23:10.219	ERROR	\N	Cliente sem nome	\N	226.0700	2129b487aa5e27f354a916d380284f02aea340a3531cf6d636d4fe114936ce3a	dc9a1a6e258953547e233326faf617ce98a5721d2c55ca39f488156cd4f0e02e	2026-05-25 19:23:10.219
\.


--
-- Data for Name: OrderSubMapping; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."OrderSubMapping" (id, "sourceMagazordAccountId", "targetBlingAccountId", "targetBlingAccountSlug", "magazordOrderId", "magazordOrderNumber", "depositId", "depositName", "numeroLoja", "blingOrderId", "blingOrderNumber", status, "totalProdutos", "totalFrete", "totalVenda", "itemSkus", "itemCount", "rawSplitPreview", "lastSyncedAt", "createdAt", "updatedAt") FROM stdin;
f49aa44c-28fe-4dcd-846f-17a70b8c42a4	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	\N	UNRESOLVED-DEPOSIT-186	0012605146661	\N	186	Lojista Pavani Calçados	MAGAZORD-0012605146661-DEP186	\N	\N	BLOCKED	204.9000	21.1700	226.0700	["57078117-25-MARI", "57104002-25-PRET", "60026155-25-AZUL"]	3	{"skus": ["57078117-25-MARI", "57104002-25-PRET", "60026155-25-AZUL"], "items": [{"sku": "57078117-25-MARI", "deposito": "186", "descricao": "Tênis Cano Alto Velcro Infantil Marinho - Cauã - 25", "valorItem": 70, "quantidade": 1, "depositoNome": "Lojista Pavani Calçados", "valorUnitario": 70}, {"sku": "57104002-25-PRET", "deposito": "186", "descricao": "Tênis Calce Fácil Velcro Infantil Preto - Cauã - 25", "valorItem": 55, "quantidade": 1, "depositoNome": "Lojista Pavani Calçados", "valorUnitario": 55}, {"sku": "60026155-25-AZUL", "deposito": "186", "descricao": "Tênis Led Cano Alto Infantil Azul - Cauã - 25", "valorItem": 79.9, "quantidade": 1, "depositoNome": "Lojista Pavani Calçados", "valorUnitario": 79.9}], "blockers": ["ORDER_ROUTING_NOT_RESOLVED", "ORDER_ROUTING_NOT_CONFIGURED_FOR_DEPOSIT", "MULTI_DEPOSIT_SUBORDER_EXECUTION_NOT_IMPLEMENTED"], "warnings": ["DEPOSIT_NOT_IN_OFFICIAL_INITIAL_ROUTES"], "depositId": "186", "itemCount": 3, "depositName": "Lojista Pavani Calçados", "freteEstimado": 21.17, "plannedStatus": "BLOCKED", "routingStatus": "NOT_FOUND", "totalProdutos": 204.9, "paymentPreview": {"status": "SINGLE_GROUP_PREVIEW"}, "plannedBlockers": ["ORDER_ROUTING_NOT_RESOLVED", "ORDER_ROUTING_NOT_CONFIGURED_FOR_DEPOSIT", "MULTI_DEPOSIT_SUBORDER_EXECUTION_NOT_IMPLEMENTED"], "plannedWarnings": ["DEPOSIT_NOT_IN_OFFICIAL_INITIAL_ROUTES"], "discountEstimated": 0, "idempotencyPreview": {"warnings": ["SUBORDER_EXECUTION_NOT_IMPLEMENTED"], "depositId": "186", "idempotencyKey": "ORDER_SUB:dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:0012605146661:186:TARGET_NOT_RESOLVED", "uniqueIdentity": {"depositId": "186", "sourceMagazordOrderId": "0012605146661", "targetBlingAccountSlug": "TARGET_NOT_RESOLVED", "sourceMagazordAccountId": "dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66"}, "idempotencyStatus": "BLOCKED", "idempotencyBlockers": ["ORDER_ROUTING_NOT_RESOLVED", "ORDER_ROUTING_NOT_CONFIGURED_FOR_DEPOSIT", "MULTI_DEPOSIT_SUBORDER_EXECUTION_NOT_IMPLEMENTED", "TARGET_BLING_ACCOUNT_NOT_CONFIGURED"], "numeroLojaSuggested": "MAGAZORD-0012605146661-DEP186", "existingLocalMapping": false, "sourceMagazordOrderId": "0012605146661", "existingOrderSubMapping": false, "sourceMagazordAccountId": "dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66", "wouldCreateLocalSubMapping": false, "wouldCreateNewSuborderMapping": false, "existingBlingLookupRecommended": true, "wouldLinkExistingProviderOrder": false}, "totalVendaEstimado": 226.07, "numeroLojaSuggested": "MAGAZORD-0012605146661-DEP186", "freightAllocationMethod": "ITEM_FREIGHT_SUM"}	\N	2026-05-26 11:34:55.42	2026-05-26 11:34:55.42
\.


--
-- Data for Name: PilotRun; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."PilotRun" (id, "accountId", name, status, mode, "startedAt", "finishedAt", "abortedAt", "abortReason", "createdBy", "accountSlug", "allowedSkus", "allowedMagazordOrderIds", "allowedBlingInvoiceIds", "allowedAccessKeys", "preflightSnapshot", "finalReport", "lastError", "createdAt", "updatedAt") FROM stdin;
b24a7981-e6bd-468b-9501-fdb247c60c3e	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	Primeiro pedido real - dry run	DRAFT	DRY_RUN_ONLY	\N	\N	\N	\N	admin-api	loja-real-oauth	["57078117-25-MARI", "57104002-25-PRET", "60026155-25-AZUL"]	["0012605146661"]	[]	[]	\N	\N	\N	2026-05-21 10:48:49.8	2026-05-21 10:48:49.8
cddc5388-3d67-4898-815c-4e29122d7cbd	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	Primeiro pedido real - dry run após correção do identificador	DRAFT	DRY_RUN_ONLY	\N	\N	\N	\N	admin-api	loja-real-oauth	["57078117-25-MARI", "57104002-25-PRET", "60026155-25-AZUL"]	["0012605146661"]	[]	[]	\N	\N	\N	2026-05-21 12:06:19.499	2026-05-21 12:06:19.499
aba97ad6-238e-4273-b8c3-6d4d1504fb49	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	Primeiro pedido real - dry run após correção do identificador REAL_CONTROLLED	READY	REAL_CONTROLLED	\N	\N	\N	\N	admin-api	loja-real-oauth	["57078117-25-MARI", "57104002-25-PRET", "60026155-25-AZUL"]	["0012605146661"]	[]	[]	{"promotionPreviewAt": "2026-05-21T20:23:57.535Z", "sourceDryRunPilotRunId": "cddc5388-3d67-4898-815c-4e29122d7cbd"}	\N	\N	2026-05-21 20:23:57.509	2026-05-21 20:23:57.536
45cbbffe-490c-48e8-bc82-92788f362b81	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	Primeiro pedido real - dry run após correção do identificador REAL_CONTROLLED	READY	REAL_CONTROLLED	\N	\N	\N	\N	admin-api	loja-real-oauth	["57078117-25-MARI", "57104002-25-PRET", "60026155-25-AZUL"]	["0012605146661"]	[]	[]	{"promotionPreviewAt": "2026-05-21T22:14:00.293Z", "sourceDryRunPilotRunId": "cddc5388-3d67-4898-815c-4e29122d7cbd"}	\N	\N	2026-05-21 22:14:00.269	2026-05-21 22:14:00.294
\.


--
-- Data for Name: PilotRunStep; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."PilotRunStep" (id, "pilotRunId", "stepKey", status, "stepOrder", title, description, "requiresConfirmation", "requiresManualVerification", "startedAt", "finishedAt", "lastError", result, "dryRunResult", "createdAt", "updatedAt") FROM stdin;
8968f32f-740b-4a6f-b7a0-9e08a16d2f4d	b24a7981-e6bd-468b-9501-fdb247c60c3e	PRECHECK_ADMIN_AUTH	READY	1	Precheck Admin Auth	Verifica proteção administrativa antes do piloto.	f	f	\N	\N	\N	\N	\N	2026-05-21 10:48:49.8	2026-05-21 10:48:49.8
e2e01459-3c46-442d-bd71-07f06ee770c0	b24a7981-e6bd-468b-9501-fdb247c60c3e	PRECHECK_BACKUP	PENDING	2	Precheck Backup	Verifica backup recente sem executar backup automaticamente.	f	f	\N	\N	\N	\N	\N	2026-05-21 10:48:49.8	2026-05-21 10:48:49.8
06828e8b-caa2-4517-9505-1848d3dda522	b24a7981-e6bd-468b-9501-fdb247c60c3e	PRECHECK_PRODUCTION_READINESS	PENDING	3	Precheck Production Readiness	Valida readiness de produção/deploy.	f	f	\N	\N	\N	\N	\N	2026-05-21 10:48:49.8	2026-05-21 10:48:49.8
9609df8d-9d56-41e7-bf54-a80ab9ce9e08	b24a7981-e6bd-468b-9501-fdb247c60c3e	PRECHECK_OBSERVABILITY	PENDING	4	Precheck Observability	Valida observabilidade operacional.	f	f	\N	\N	\N	\N	\N	2026-05-21 10:48:49.8	2026-05-21 10:48:49.8
c9e00af3-9581-425d-a6f0-584778aa51d5	b24a7981-e6bd-468b-9501-fdb247c60c3e	PRECHECK_RECONCILIATION	PENDING	5	Precheck Reconciliation	Valida reconciliação antes do piloto.	f	f	\N	\N	\N	\N	\N	2026-05-21 10:48:49.8	2026-05-21 10:48:49.8
79d62f73-c6bd-4dd9-aaab-4b22011b2537	b24a7981-e6bd-468b-9501-fdb247c60c3e	PRECHECK_ACCOUNT	PENDING	6	Precheck Account	Valida conta ativa, OAuth/readiness e allowlist.	f	f	\N	\N	\N	\N	\N	2026-05-21 10:48:49.8	2026-05-21 10:48:49.8
d7e3ebb1-f152-4dd0-b6a0-fcfd667fed41	b24a7981-e6bd-468b-9501-fdb247c60c3e	DRY_RUN_CATALOG	PENDING	7	Dry Run Catalog	Passo auditável do piloto real controlado.	f	f	\N	\N	\N	\N	\N	2026-05-21 10:48:49.8	2026-05-21 10:48:49.8
6ef5eac7-082d-46c7-b8c3-5e892db0531a	b24a7981-e6bd-468b-9501-fdb247c60c3e	REAL_SYNC_CATALOG	PENDING	8	Real Sync Catalog	Passo auditável do piloto real controlado.	t	f	\N	\N	\N	\N	\N	2026-05-21 10:48:49.8	2026-05-21 10:48:49.8
b7bf200e-f7b2-4bb3-b537-f6e0e92a12d5	b24a7981-e6bd-468b-9501-fdb247c60c3e	DRY_RUN_ORDER_TO_BLING	PENDING	9	Dry Run Order To Bling	Gera dry-run do pedido Magazord para Bling.	f	f	\N	\N	\N	\N	\N	2026-05-21 10:48:49.8	2026-05-21 10:48:49.8
a837258e-9513-4073-957f-90588ddb40e5	b24a7981-e6bd-468b-9501-fdb247c60c3e	REAL_SYNC_ORDER_TO_BLING	PENDING	10	Real Sync Order To Bling	Executa escrita real controlada de um pedido no Bling.	t	f	\N	\N	\N	\N	\N	2026-05-21 10:48:49.8	2026-05-21 10:48:49.8
030c4d69-accd-4fda-acfe-d239fb8286e4	b24a7981-e6bd-468b-9501-fdb247c60c3e	MANUAL_VERIFY_ORDER_IN_BLING	PENDING	11	Manual Verify Order In Bling	Passo auditável do piloto real controlado.	f	t	\N	\N	\N	\N	\N	2026-05-21 10:48:49.8	2026-05-21 10:48:49.8
14085b46-4c7e-499e-b3e0-efddd1e7c679	b24a7981-e6bd-468b-9501-fdb247c60c3e	READ_REAL_BLING_INVOICE	PENDING	12	Read Real Bling Invoice	Passo auditável do piloto real controlado.	t	f	\N	\N	\N	\N	\N	2026-05-21 10:48:49.8	2026-05-21 10:48:49.8
12b94ea2-b97c-42b9-b5ae-337d08cd621e	b24a7981-e6bd-468b-9501-fdb247c60c3e	PREPARE_INVOICE	PENDING	13	Prepare Invoice	Passo auditável do piloto real controlado.	f	f	\N	\N	\N	\N	\N	2026-05-21 10:48:49.8	2026-05-21 10:48:49.8
2ee271d4-b02a-4213-b138-eef4366c603b	b24a7981-e6bd-468b-9501-fdb247c60c3e	DRY_RUN_INVOICE_TO_MAGAZORD	PENDING	14	Dry Run Invoice To Magazord	Gera dry-run da NF-e para Magazord.	f	f	\N	\N	\N	\N	\N	2026-05-21 10:48:49.8	2026-05-21 10:48:49.8
df696708-7f46-4ce3-9132-2647f5425abf	b24a7981-e6bd-468b-9501-fdb247c60c3e	REAL_SYNC_INVOICE_TO_MAGAZORD	PENDING	15	Real Sync Invoice To Magazord	Executa envio real controlado da NF-e para Magazord.	t	f	\N	\N	\N	\N	\N	2026-05-21 10:48:49.8	2026-05-21 10:48:49.8
13ce2dd1-3da0-4d70-b95d-3be55e58f056	b24a7981-e6bd-468b-9501-fdb247c60c3e	MANUAL_VERIFY_INVOICE_IN_MAGAZORD	PENDING	16	Manual Verify Invoice In Magazord	Passo auditável do piloto real controlado.	f	t	\N	\N	\N	\N	\N	2026-05-21 10:48:49.8	2026-05-21 10:48:49.8
e4c5f8b9-6ea8-4418-b895-c8a9300eaebf	b24a7981-e6bd-468b-9501-fdb247c60c3e	OPTIONAL_FISCAL_EVENT_DRY_RUN	PENDING	17	Optional Fiscal Event Dry Run	Passo auditável do piloto real controlado.	f	f	\N	\N	\N	\N	\N	2026-05-21 10:48:49.8	2026-05-21 10:48:49.8
f8931c29-aea7-42f0-94f5-2a6d48b903f8	b24a7981-e6bd-468b-9501-fdb247c60c3e	OPTIONAL_FISCAL_EVENT_REAL_SYNC	PENDING	18	Optional Fiscal Event Real Sync	Passo auditável do piloto real controlado.	t	f	\N	\N	\N	\N	\N	2026-05-21 10:48:49.8	2026-05-21 10:48:49.8
9b43efc8-da29-4af9-a057-079b53ece6a6	b24a7981-e6bd-468b-9501-fdb247c60c3e	FINAL_RECONCILIATION	PENDING	19	Final Reconciliation	Roda reconciliação final sem escrita real.	f	f	\N	\N	\N	\N	\N	2026-05-21 10:48:49.8	2026-05-21 10:48:49.8
7c4deefa-fa2d-40f2-a30e-96f5e8bcbdc3	b24a7981-e6bd-468b-9501-fdb247c60c3e	FINAL_REPORT	PENDING	20	Final Report	Gera relatório final do piloto.	f	f	\N	\N	\N	\N	\N	2026-05-21 10:48:49.8	2026-05-21 10:48:49.8
e1183156-1a65-4943-8f6a-987eaacc975a	cddc5388-3d67-4898-815c-4e29122d7cbd	PRECHECK_ADMIN_AUTH	READY	1	Precheck Admin Auth	Verifica proteção administrativa antes do piloto.	f	f	\N	\N	\N	\N	\N	2026-05-21 12:06:19.499	2026-05-21 12:06:19.499
b4727f75-9c9b-469f-b20e-7d552dad2296	cddc5388-3d67-4898-815c-4e29122d7cbd	PRECHECK_BACKUP	PENDING	2	Precheck Backup	Verifica backup recente sem executar backup automaticamente.	f	f	\N	\N	\N	\N	\N	2026-05-21 12:06:19.499	2026-05-21 12:06:19.499
3b550045-230a-4c46-9f17-fbb890afd15d	cddc5388-3d67-4898-815c-4e29122d7cbd	PRECHECK_PRODUCTION_READINESS	PENDING	3	Precheck Production Readiness	Valida readiness de produção/deploy.	f	f	\N	\N	\N	\N	\N	2026-05-21 12:06:19.499	2026-05-21 12:06:19.499
40729d7d-9dd2-4339-a84b-d5c8c88edc90	cddc5388-3d67-4898-815c-4e29122d7cbd	PRECHECK_OBSERVABILITY	PENDING	4	Precheck Observability	Valida observabilidade operacional.	f	f	\N	\N	\N	\N	\N	2026-05-21 12:06:19.499	2026-05-21 12:06:19.499
70b7e9ff-b7fe-47bf-bd0c-057b337e10db	cddc5388-3d67-4898-815c-4e29122d7cbd	PRECHECK_RECONCILIATION	PENDING	5	Precheck Reconciliation	Valida reconciliação antes do piloto.	f	f	\N	\N	\N	\N	\N	2026-05-21 12:06:19.499	2026-05-21 12:06:19.499
557e0259-fa01-408c-a335-379f503142a1	cddc5388-3d67-4898-815c-4e29122d7cbd	PRECHECK_ACCOUNT	PENDING	6	Precheck Account	Valida conta ativa, OAuth/readiness e allowlist.	f	f	\N	\N	\N	\N	\N	2026-05-21 12:06:19.499	2026-05-21 12:06:19.499
4aeb3d02-460e-4975-931b-e3112fe21048	cddc5388-3d67-4898-815c-4e29122d7cbd	DRY_RUN_CATALOG	PENDING	7	Dry Run Catalog	Passo auditável do piloto real controlado.	f	f	\N	\N	\N	\N	\N	2026-05-21 12:06:19.499	2026-05-21 12:06:19.499
10fa6abc-c88c-43d6-92c9-dd13068f296d	cddc5388-3d67-4898-815c-4e29122d7cbd	REAL_SYNC_CATALOG	PENDING	8	Real Sync Catalog	Passo auditável do piloto real controlado.	t	f	\N	\N	\N	\N	\N	2026-05-21 12:06:19.499	2026-05-21 12:06:19.499
a354143e-b8c4-4a72-9806-0d543b6cd199	cddc5388-3d67-4898-815c-4e29122d7cbd	REAL_SYNC_ORDER_TO_BLING	PENDING	10	Real Sync Order To Bling	Executa escrita real controlada de um pedido no Bling.	t	f	\N	\N	\N	\N	\N	2026-05-21 12:06:19.499	2026-05-21 12:06:19.499
2d235349-6dbd-4bd4-af1a-bb236fbd51d6	cddc5388-3d67-4898-815c-4e29122d7cbd	MANUAL_VERIFY_ORDER_IN_BLING	PENDING	11	Manual Verify Order In Bling	Passo auditável do piloto real controlado.	f	t	\N	\N	\N	\N	\N	2026-05-21 12:06:19.499	2026-05-21 12:06:19.499
60f34fe9-b07f-4438-b2d0-520571ac73ac	cddc5388-3d67-4898-815c-4e29122d7cbd	READ_REAL_BLING_INVOICE	PENDING	12	Read Real Bling Invoice	Passo auditável do piloto real controlado.	t	f	\N	\N	\N	\N	\N	2026-05-21 12:06:19.499	2026-05-21 12:06:19.499
e3a41239-2fdf-466c-a5ca-fb6727c3db8d	cddc5388-3d67-4898-815c-4e29122d7cbd	PREPARE_INVOICE	PENDING	13	Prepare Invoice	Passo auditável do piloto real controlado.	f	f	\N	\N	\N	\N	\N	2026-05-21 12:06:19.499	2026-05-21 12:06:19.499
37f5cfd4-5904-4d20-b52e-11733aa51057	cddc5388-3d67-4898-815c-4e29122d7cbd	DRY_RUN_INVOICE_TO_MAGAZORD	PENDING	14	Dry Run Invoice To Magazord	Gera dry-run da NF-e para Magazord.	f	f	\N	\N	\N	\N	\N	2026-05-21 12:06:19.499	2026-05-21 12:06:19.499
2141de89-8f1b-4ba6-815d-af970833ba6b	cddc5388-3d67-4898-815c-4e29122d7cbd	REAL_SYNC_INVOICE_TO_MAGAZORD	PENDING	15	Real Sync Invoice To Magazord	Executa envio real controlado da NF-e para Magazord.	t	f	\N	\N	\N	\N	\N	2026-05-21 12:06:19.499	2026-05-21 12:06:19.499
f94cb99b-b685-44e2-a4e3-5fca6d5ee682	cddc5388-3d67-4898-815c-4e29122d7cbd	MANUAL_VERIFY_INVOICE_IN_MAGAZORD	PENDING	16	Manual Verify Invoice In Magazord	Passo auditável do piloto real controlado.	f	t	\N	\N	\N	\N	\N	2026-05-21 12:06:19.499	2026-05-21 12:06:19.499
5fa8e8c2-2ab4-48f1-a9b2-7a9190a1560d	cddc5388-3d67-4898-815c-4e29122d7cbd	OPTIONAL_FISCAL_EVENT_DRY_RUN	PENDING	17	Optional Fiscal Event Dry Run	Passo auditável do piloto real controlado.	f	f	\N	\N	\N	\N	\N	2026-05-21 12:06:19.499	2026-05-21 12:06:19.499
969b7756-c67a-4614-a233-d051420d8f74	cddc5388-3d67-4898-815c-4e29122d7cbd	OPTIONAL_FISCAL_EVENT_REAL_SYNC	PENDING	18	Optional Fiscal Event Real Sync	Passo auditável do piloto real controlado.	t	f	\N	\N	\N	\N	\N	2026-05-21 12:06:19.499	2026-05-21 12:06:19.499
1abdbc1d-29b1-4023-b06c-416eda5d0924	cddc5388-3d67-4898-815c-4e29122d7cbd	FINAL_RECONCILIATION	PENDING	19	Final Reconciliation	Roda reconciliação final sem escrita real.	f	f	\N	\N	\N	\N	\N	2026-05-21 12:06:19.499	2026-05-21 12:06:19.499
d7ec614f-d85d-43f8-aeaa-b55bfb8e4749	cddc5388-3d67-4898-815c-4e29122d7cbd	FINAL_REPORT	PENDING	20	Final Report	Gera relatório final do piloto.	f	f	\N	\N	\N	\N	\N	2026-05-21 12:06:19.499	2026-05-21 12:06:19.499
0cab8806-a754-4fb5-8941-9e8df6f23ae6	cddc5388-3d67-4898-815c-4e29122d7cbd	DRY_RUN_ORDER_TO_BLING	PASSED	9	Dry Run Order To Bling	Gera dry-run do pedido Magazord para Bling.	f	f	\N	2026-05-21 12:06:19.563	\N	\N	{"ready": true, "action": "DRY_RUN", "status": "READY", "blockers": [], "warnings": ["CUSTOMER_DOCUMENT_MISSING", "PAYMENT_NOT_PREPARED_IN_MAPPING"], "durationMs": 17, "orderNumber": "473", "blingOrderId": null, "registeredBy": "REAL_ORDER_PILOT", "orderMappingId": "1babc270-c211-4279-b58b-c2b1adaff83a", "payloadPreview": {"data": "2026-05-21", "itens": [{"valor": 70, "codigo": "57078117-25-MARI", "desconto": 0, "descricao": "Tênis Cano Alto Velcro Infantil Marinho - Cauã - 25", "quantidade": 1}, {"valor": 55, "codigo": "57104002-25-PRET", "desconto": 0, "descricao": "Tênis Calce Fácil Velcro Infantil Preto - Cauã - 25", "quantidade": 1}, {"valor": 79.9, "codigo": "60026155-25-AZUL", "desconto": 0, "descricao": "Tênis Led Cano Alto Infantil Azul - Cauã - 25", "quantidade": 1}], "contato": {"nome": "Cliente sem nome", "tipoPessoa": "E"}, "parcelas": [], "numeroLoja": "MAGAZORD-0012605146661", "totalVenda": 226.07, "transporte": {"frete": 0}, "observacoes": "Pedido Magazord: 0012605146661", "totalProdutos": 204.9, "enderecoEntrega": {"uf": "NA", "cep": "00000000", "pais": "BR", "numero": "S/N", "endereco": "Endereco nao informado", "municipio": "Cidade nao informada"}}, "magazordOrderId": "0012605146661"}	2026-05-21 12:06:19.499	2026-05-21 12:06:19.564
039b9cf2-86e1-45a4-8b88-93433486ece3	aba97ad6-238e-4273-b8c3-6d4d1504fb49	PRECHECK_ADMIN_AUTH	READY	1	Precheck Admin Auth	Verifica proteção administrativa antes do piloto.	f	f	\N	\N	\N	\N	\N	2026-05-21 20:23:57.509	2026-05-21 20:23:57.509
4d58997b-66db-4b90-a4f6-230a4f34e85f	aba97ad6-238e-4273-b8c3-6d4d1504fb49	PRECHECK_BACKUP	PENDING	2	Precheck Backup	Verifica backup recente sem executar backup automaticamente.	f	f	\N	\N	\N	\N	\N	2026-05-21 20:23:57.509	2026-05-21 20:23:57.509
84d2a233-483a-46d5-888d-ac11241214ae	aba97ad6-238e-4273-b8c3-6d4d1504fb49	PRECHECK_PRODUCTION_READINESS	PENDING	3	Precheck Production Readiness	Valida readiness de produção/deploy.	f	f	\N	\N	\N	\N	\N	2026-05-21 20:23:57.509	2026-05-21 20:23:57.509
50a2c593-d7f4-4344-acd0-0ed089b7084c	aba97ad6-238e-4273-b8c3-6d4d1504fb49	PRECHECK_OBSERVABILITY	PENDING	4	Precheck Observability	Valida observabilidade operacional.	f	f	\N	\N	\N	\N	\N	2026-05-21 20:23:57.509	2026-05-21 20:23:57.509
5c54bcb5-8561-4ce0-ae1c-72b424639d47	aba97ad6-238e-4273-b8c3-6d4d1504fb49	PRECHECK_RECONCILIATION	PENDING	5	Precheck Reconciliation	Valida reconciliação antes do piloto.	f	f	\N	\N	\N	\N	\N	2026-05-21 20:23:57.509	2026-05-21 20:23:57.509
93321e7a-95f2-4bb9-9c69-82bbfec88ca3	aba97ad6-238e-4273-b8c3-6d4d1504fb49	PRECHECK_ACCOUNT	PENDING	6	Precheck Account	Valida conta ativa, OAuth/readiness e allowlist.	f	f	\N	\N	\N	\N	\N	2026-05-21 20:23:57.509	2026-05-21 20:23:57.509
f19c8e9d-4307-408b-8376-952baca7c786	aba97ad6-238e-4273-b8c3-6d4d1504fb49	DRY_RUN_CATALOG	PENDING	7	Dry Run Catalog	Passo auditável do piloto real controlado.	f	f	\N	\N	\N	\N	\N	2026-05-21 20:23:57.509	2026-05-21 20:23:57.509
756faaf3-af1c-42e0-9d87-e10afac5bf93	aba97ad6-238e-4273-b8c3-6d4d1504fb49	REAL_SYNC_CATALOG	PENDING	8	Real Sync Catalog	Passo auditável do piloto real controlado.	t	f	\N	\N	\N	\N	\N	2026-05-21 20:23:57.509	2026-05-21 20:23:57.509
061d26b6-38dd-46c9-adca-fb480c039973	aba97ad6-238e-4273-b8c3-6d4d1504fb49	DRY_RUN_ORDER_TO_BLING	PENDING	9	Dry Run Order To Bling	Gera dry-run do pedido Magazord para Bling.	f	f	\N	\N	\N	\N	\N	2026-05-21 20:23:57.509	2026-05-21 20:23:57.509
dad004c2-a838-4520-8243-1cf3545ffcce	aba97ad6-238e-4273-b8c3-6d4d1504fb49	REAL_SYNC_ORDER_TO_BLING	PENDING	10	Real Sync Order To Bling	Executa escrita real controlada de um pedido no Bling.	t	f	\N	\N	\N	\N	\N	2026-05-21 20:23:57.509	2026-05-21 20:23:57.509
ce70f695-d06a-45e1-a8d1-4e709bca02c5	aba97ad6-238e-4273-b8c3-6d4d1504fb49	MANUAL_VERIFY_ORDER_IN_BLING	PENDING	11	Manual Verify Order In Bling	Passo auditável do piloto real controlado.	f	t	\N	\N	\N	\N	\N	2026-05-21 20:23:57.509	2026-05-21 20:23:57.509
3bf13705-0209-4252-b732-69e8de9a578d	aba97ad6-238e-4273-b8c3-6d4d1504fb49	READ_REAL_BLING_INVOICE	PENDING	12	Read Real Bling Invoice	Passo auditável do piloto real controlado.	t	f	\N	\N	\N	\N	\N	2026-05-21 20:23:57.509	2026-05-21 20:23:57.509
7a0a741a-9f21-43e5-b049-e45e468581d9	aba97ad6-238e-4273-b8c3-6d4d1504fb49	PREPARE_INVOICE	PENDING	13	Prepare Invoice	Passo auditável do piloto real controlado.	f	f	\N	\N	\N	\N	\N	2026-05-21 20:23:57.509	2026-05-21 20:23:57.509
2a6a62b4-bfff-4252-bf4f-efde43a6fca0	aba97ad6-238e-4273-b8c3-6d4d1504fb49	DRY_RUN_INVOICE_TO_MAGAZORD	PENDING	14	Dry Run Invoice To Magazord	Gera dry-run da NF-e para Magazord.	f	f	\N	\N	\N	\N	\N	2026-05-21 20:23:57.509	2026-05-21 20:23:57.509
5824e8ca-be71-492d-91e6-2dcf09002b03	aba97ad6-238e-4273-b8c3-6d4d1504fb49	REAL_SYNC_INVOICE_TO_MAGAZORD	PENDING	15	Real Sync Invoice To Magazord	Executa envio real controlado da NF-e para Magazord.	t	f	\N	\N	\N	\N	\N	2026-05-21 20:23:57.509	2026-05-21 20:23:57.509
f8dd3a39-6b50-4c13-8d18-70b38bb5c573	aba97ad6-238e-4273-b8c3-6d4d1504fb49	MANUAL_VERIFY_INVOICE_IN_MAGAZORD	PENDING	16	Manual Verify Invoice In Magazord	Passo auditável do piloto real controlado.	f	t	\N	\N	\N	\N	\N	2026-05-21 20:23:57.509	2026-05-21 20:23:57.509
e3d8d3ec-cbfd-4efa-b4a4-8058d6b81c4c	aba97ad6-238e-4273-b8c3-6d4d1504fb49	OPTIONAL_FISCAL_EVENT_DRY_RUN	PENDING	17	Optional Fiscal Event Dry Run	Passo auditável do piloto real controlado.	f	f	\N	\N	\N	\N	\N	2026-05-21 20:23:57.509	2026-05-21 20:23:57.509
e305015b-7685-4826-9518-d56e9874bf95	aba97ad6-238e-4273-b8c3-6d4d1504fb49	OPTIONAL_FISCAL_EVENT_REAL_SYNC	PENDING	18	Optional Fiscal Event Real Sync	Passo auditável do piloto real controlado.	t	f	\N	\N	\N	\N	\N	2026-05-21 20:23:57.509	2026-05-21 20:23:57.509
8fa465ed-19a4-4272-9dca-657ff0946f85	aba97ad6-238e-4273-b8c3-6d4d1504fb49	FINAL_RECONCILIATION	PENDING	19	Final Reconciliation	Roda reconciliação final sem escrita real.	f	f	\N	\N	\N	\N	\N	2026-05-21 20:23:57.509	2026-05-21 20:23:57.509
4c2140d2-0acf-4226-9339-b5886c15fe21	aba97ad6-238e-4273-b8c3-6d4d1504fb49	FINAL_REPORT	PENDING	20	Final Report	Gera relatório final do piloto.	f	f	\N	\N	\N	\N	\N	2026-05-21 20:23:57.509	2026-05-21 20:23:57.509
7947ada4-abe8-4185-a1b4-8b3ff9164e9f	45cbbffe-490c-48e8-bc82-92788f362b81	PRECHECK_ADMIN_AUTH	READY	1	Precheck Admin Auth	Verifica proteção administrativa antes do piloto.	f	f	\N	\N	\N	\N	\N	2026-05-21 22:14:00.269	2026-05-21 22:14:00.269
018a51d1-e382-4677-8b8f-5a467d08e8f9	45cbbffe-490c-48e8-bc82-92788f362b81	PRECHECK_BACKUP	PENDING	2	Precheck Backup	Verifica backup recente sem executar backup automaticamente.	f	f	\N	\N	\N	\N	\N	2026-05-21 22:14:00.269	2026-05-21 22:14:00.269
5c399cd2-d2e5-404f-8089-0ea932fa2229	45cbbffe-490c-48e8-bc82-92788f362b81	PRECHECK_PRODUCTION_READINESS	PENDING	3	Precheck Production Readiness	Valida readiness de produção/deploy.	f	f	\N	\N	\N	\N	\N	2026-05-21 22:14:00.269	2026-05-21 22:14:00.269
ca001e77-2518-4375-a8ec-66da3d31fec1	45cbbffe-490c-48e8-bc82-92788f362b81	PRECHECK_OBSERVABILITY	PENDING	4	Precheck Observability	Valida observabilidade operacional.	f	f	\N	\N	\N	\N	\N	2026-05-21 22:14:00.269	2026-05-21 22:14:00.269
3950963d-1d25-4e11-a7cd-88ab0696a0ad	45cbbffe-490c-48e8-bc82-92788f362b81	PRECHECK_RECONCILIATION	PENDING	5	Precheck Reconciliation	Valida reconciliação antes do piloto.	f	f	\N	\N	\N	\N	\N	2026-05-21 22:14:00.269	2026-05-21 22:14:00.269
c04cf299-7c20-4472-9277-e561f83a565c	45cbbffe-490c-48e8-bc82-92788f362b81	PRECHECK_ACCOUNT	PENDING	6	Precheck Account	Valida conta ativa, OAuth/readiness e allowlist.	f	f	\N	\N	\N	\N	\N	2026-05-21 22:14:00.269	2026-05-21 22:14:00.269
c4b73817-5cf6-4e6a-9965-da301b177e16	45cbbffe-490c-48e8-bc82-92788f362b81	DRY_RUN_CATALOG	PENDING	7	Dry Run Catalog	Passo auditável do piloto real controlado.	f	f	\N	\N	\N	\N	\N	2026-05-21 22:14:00.269	2026-05-21 22:14:00.269
20a66123-4f0c-4ded-af45-1db377500efd	45cbbffe-490c-48e8-bc82-92788f362b81	REAL_SYNC_CATALOG	PENDING	8	Real Sync Catalog	Passo auditável do piloto real controlado.	t	f	\N	\N	\N	\N	\N	2026-05-21 22:14:00.269	2026-05-21 22:14:00.269
f3d1726b-d858-47bf-a989-b6d0976cc224	45cbbffe-490c-48e8-bc82-92788f362b81	MANUAL_VERIFY_ORDER_IN_BLING	PENDING	11	Manual Verify Order In Bling	Passo auditável do piloto real controlado.	f	t	\N	\N	\N	\N	\N	2026-05-21 22:14:00.269	2026-05-21 22:14:00.269
b1abdff6-45a2-4b52-8329-43eb43f29943	45cbbffe-490c-48e8-bc82-92788f362b81	READ_REAL_BLING_INVOICE	PENDING	12	Read Real Bling Invoice	Passo auditável do piloto real controlado.	t	f	\N	\N	\N	\N	\N	2026-05-21 22:14:00.269	2026-05-21 22:14:00.269
a3c05efc-0b43-45e1-8cb5-55c4100703ae	45cbbffe-490c-48e8-bc82-92788f362b81	PREPARE_INVOICE	PENDING	13	Prepare Invoice	Passo auditável do piloto real controlado.	f	f	\N	\N	\N	\N	\N	2026-05-21 22:14:00.269	2026-05-21 22:14:00.269
b9f568ca-7c5b-4724-a006-a3ae1ae78f5d	45cbbffe-490c-48e8-bc82-92788f362b81	DRY_RUN_INVOICE_TO_MAGAZORD	PENDING	14	Dry Run Invoice To Magazord	Gera dry-run da NF-e para Magazord.	f	f	\N	\N	\N	\N	\N	2026-05-21 22:14:00.269	2026-05-21 22:14:00.269
770ab2ca-d33a-476b-aa94-d68a03fb15ef	45cbbffe-490c-48e8-bc82-92788f362b81	REAL_SYNC_INVOICE_TO_MAGAZORD	PENDING	15	Real Sync Invoice To Magazord	Executa envio real controlado da NF-e para Magazord.	t	f	\N	\N	\N	\N	\N	2026-05-21 22:14:00.269	2026-05-21 22:14:00.269
90dc60f3-dee3-463e-9b53-befbd115f1f1	45cbbffe-490c-48e8-bc82-92788f362b81	MANUAL_VERIFY_INVOICE_IN_MAGAZORD	PENDING	16	Manual Verify Invoice In Magazord	Passo auditável do piloto real controlado.	f	t	\N	\N	\N	\N	\N	2026-05-21 22:14:00.269	2026-05-21 22:14:00.269
4278bf24-59ba-42f1-a6cc-3b541392bf79	45cbbffe-490c-48e8-bc82-92788f362b81	OPTIONAL_FISCAL_EVENT_DRY_RUN	PENDING	17	Optional Fiscal Event Dry Run	Passo auditável do piloto real controlado.	f	f	\N	\N	\N	\N	\N	2026-05-21 22:14:00.269	2026-05-21 22:14:00.269
f115d35e-bb02-4e90-821a-c7ebac6d85d3	45cbbffe-490c-48e8-bc82-92788f362b81	OPTIONAL_FISCAL_EVENT_REAL_SYNC	PENDING	18	Optional Fiscal Event Real Sync	Passo auditável do piloto real controlado.	t	f	\N	\N	\N	\N	\N	2026-05-21 22:14:00.269	2026-05-21 22:14:00.269
ac1cad4b-52ff-4e16-a458-4cc85d2644fa	45cbbffe-490c-48e8-bc82-92788f362b81	FINAL_RECONCILIATION	PENDING	19	Final Reconciliation	Roda reconciliação final sem escrita real.	f	f	\N	\N	\N	\N	\N	2026-05-21 22:14:00.269	2026-05-21 22:14:00.269
05afb7b7-a836-46f3-8681-90ca7af7ded4	45cbbffe-490c-48e8-bc82-92788f362b81	FINAL_REPORT	PENDING	20	Final Report	Gera relatório final do piloto.	f	f	\N	\N	\N	\N	\N	2026-05-21 22:14:00.269	2026-05-21 22:14:00.269
9152aa46-cabf-478e-853e-59065878edfd	45cbbffe-490c-48e8-bc82-92788f362b81	DRY_RUN_ORDER_TO_BLING	PASSED	9	Dry Run Order To Bling	Gera dry-run do pedido Magazord para Bling.	f	f	\N	2026-05-22 16:53:06.411	\N	\N	{"ready": true, "action": "DRY_RUN", "status": "READY", "blockers": [], "warnings": ["CUSTOMER_DOCUMENT_MISSING", "PAYMENT_NOT_PREPARED_IN_MAPPING"], "durationMs": 17, "orderNumber": "473", "blingOrderId": null, "registeredBy": "REAL_ORDER_PILOT", "orderMappingId": "1babc270-c211-4279-b58b-c2b1adaff83a", "payloadPreview": {"data": "2026-05-22", "itens": [{"valor": 70, "codigo": "57078117-25-MARI", "desconto": 0, "descricao": "Tênis Cano Alto Velcro Infantil Marinho - Cauã - 25", "quantidade": 1}, {"valor": 55, "codigo": "57104002-25-PRET", "desconto": 0, "descricao": "Tênis Calce Fácil Velcro Infantil Preto - Cauã - 25", "quantidade": 1}, {"valor": 79.9, "codigo": "60026155-25-AZUL", "desconto": 0, "descricao": "Tênis Led Cano Alto Infantil Azul - Cauã - 25", "quantidade": 1}], "contato": {"nome": "Cliente sem nome", "tipoPessoa": "E"}, "parcelas": [], "numeroLoja": "MAGAZORD-0012605146661", "totalVenda": 226.07, "transporte": {"frete": 0}, "observacoes": "Pedido Magazord: 0012605146661", "totalProdutos": 204.9, "enderecoEntrega": {"uf": "NA", "cep": "00000000", "pais": "BR", "numero": "S/N", "endereco": "Endereco nao informado", "municipio": "Cidade nao informada"}}, "magazordOrderId": "0012605146661"}	2026-05-21 22:14:00.269	2026-05-22 16:53:06.413
5fa7f671-1388-4613-8460-ef575c6dbc5d	45cbbffe-490c-48e8-bc82-92788f362b81	REAL_SYNC_ORDER_TO_BLING	PASSED	10	Real Sync Order To Bling	Executa escrita real controlada de um pedido no Bling.	t	f	2026-05-25 19:19:23.445	2026-05-25 19:19:23.445	\N	{"action": "RESTORE_STEP_STATUS_ONLY", "numeroLoja": "MAGAZORD-0012605146661", "restoredAt": "2026-05-26T22:45:46.731544+00:00", "blingOrderId": "25902929271", "magazordOrderId": "0012605146661", "reconciledAfterAccidentalReset": true}	\N	2026-05-21 22:14:00.269	2026-05-26 22:45:46.732
\.


--
-- Data for Name: PollingCursor; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."PollingCursor" (id, "accountId", source, resource, "cursorValue", "lastSuccessfulRunAt", "lastAttemptedRunAt", "lastFetchedUpdatedAt", "lastFetchedExternalId", status, "lastError", metadata, "createdAt", "updatedAt") FROM stdin;
e4f1ac27-9880-4497-a8b7-03b6e3e0ae3b	72ecc0f2-dfc5-4de1-973d-d4812423145e	MAGAZORD	ORDERS	\N	\N	\N	\N	\N	IDLE	\N	\N	2026-05-18 23:02:45.288	2026-05-18 23:02:45.288
e1453f41-5e24-4fdf-a8f6-30ca19a8d73e	72ecc0f2-dfc5-4de1-973d-d4812423145e	BLING	INVOICES	\N	\N	\N	2026-05-18 00:00:00	\N	IDLE	\N	{"resetReason": "runtime validation"}	2026-05-19 00:09:37.165	2026-05-19 00:11:05.341
\.


--
-- Data for Name: PollingRun; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."PollingRun" (id, "accountId", source, resource, status, mode, "startedAt", "finishedAt", "windowStart", "windowEnd", "cursorBefore", "cursorAfter", "fetchedCount", "enqueuedCount", "skippedCount", "failedCount", "pageCount", "limit", error, metadata, "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: PriceSyncHistory; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."PriceSyncHistory" (id, "accountId", sku, "oldPrice", "newPrice", currency, status, error, "createdAt", "productMappingId", "variationMappingId", "oldPromotionalPrice", "newPromotionalPrice", "oldCostPrice", "newCostPrice", action, "sourceHash", "targetHash", "rawPayload", "requestId") FROM stdin;
\.


--
-- Data for Name: ProductImageMapping; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."ProductImageMapping" (id, "accountId", "productMappingId", "variationMappingId", "blingImageId", "magazordImageId", "sourceUrl", "normalizedSourceUrl", "sourceHash", "targetHash", "position", "isPrimary", "altText", "mimeType", "fileExtension", width, height, "sizeBytes", "syncStatus", "lastSyncedAt", "lastError", "rawBlingPayload", "rawMagazordPayload", "createdAt", "updatedAt") FROM stdin;
2c88b561-4130-4277-a7fe-12292d4f6e23	9b3ec87f-8873-4523-8192-c89704adff71	2af2ee5b-d599-4340-8235-e655369d2964	\N	img-1	\N	https://cdn.example.com/produto-1.jpg	https://cdn.example.com/produto-1.jpg	6285f93967638b9afb3254bfce094174ecf88bbaee4037faa7eaa6d557ad6bc6	\N	0	t	\N	image/jpeg	jpg	\N	\N	\N	PENDING	\N	\N	{"id": "img-1", "url": "https://cdn.example.com/produto-1.jpg", "ordem": 0, "principal": true}	\N	2026-05-17 05:27:00.066	2026-05-17 05:27:00.066
391e1141-d8f9-407c-a6dd-d2170395d585	9b3ec87f-8873-4523-8192-c89704adff71	2af2ee5b-d599-4340-8235-e655369d2964	\N	img-2	\N	https://cdn.example.com/produto-2.webp	https://cdn.example.com/produto-2.webp	267ad126f8c2874831021deb59d2e642bbdbf861bd5c4d746ef695edeaa9298d	\N	1	f	\N	image/webp	webp	\N	\N	\N	PENDING	\N	\N	{"id": "img-2", "url": "https://cdn.example.com/produto-2.webp", "ordem": 1, "principal": false}	\N	2026-05-17 05:27:00.074	2026-05-17 05:27:00.074
\.


--
-- Data for Name: ProductMapping; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."ProductMapping" (id, "accountId", "blingProductId", "magazordProductId", sku, "productType", "syncStatus", "lastSyncedAt", "lastError", "sourceHash", "targetHash", "rawBlingPayload", "rawMagazordPayload", "createdAt", "updatedAt") FROM stdin;
2580107b-0429-451c-a16e-8231329a6555	23e834e5-ba9e-4f14-9f1b-10658c456af5	bling-prod-1	\N	SKU-001	SIMPLE	PENDING	\N	\N	0d3a293bee3a91d62df191d73edf3543e578b6434e3dff84807220af8260e89b	\N	{"id": "bling-prod-1", "ncm": "61044200", "gtin": "7891234567895", "nome": "Produto Teste", "marca": "Minha Marca", "preco": 99.9, "codigo": "SKU-001", "categoria": {"id": "bling-cat-1", "descricao": "Vestidos"}, "descricao": "Descricao teste", "dimensoes": {"altura": 20, "largura": 10, "profundidade": 5}, "pesoLiquido": 0.5}	\N	2026-05-15 19:12:28.232	2026-05-15 19:18:02.676
46bf2102-eb9c-4686-b54e-ef8a4ee7a01a	60d75415-bdbd-4430-931e-0021a06ddbf6	bling-prod-1	\N	SKU-001	SIMPLE	PENDING	\N	\N	0d3a293bee3a91d62df191d73edf3543e578b6434e3dff84807220af8260e89b	\N	{"id": "bling-prod-1", "ncm": "61044200", "gtin": "7891234567895", "nome": "Produto Teste", "marca": "Minha Marca", "preco": 99.9, "codigo": "SKU-001", "categoria": {"id": "bling-cat-1", "descricao": "Vestidos"}, "descricao": "Descricao teste", "dimensoes": {"altura": 20, "largura": 10, "profundidade": 5}, "pesoLiquido": 0.5}	\N	2026-05-15 20:50:32.87	2026-05-15 20:50:32.87
1247493d-cfca-4335-9651-df4e3162e3c6	d1fba45a-3d80-460d-999a-176778044955	bling-prod-stock-1	mag-prod-stock-1	SKU-ESTOQUE-1	SIMPLE	SYNCED	\N	\N	96c7d3d3dc6ad93c5741bedca8b076ef06871f318fc0956a2f8811597e90726f	\N	{"id": "bling-prod-stock-1", "nome": "Produto Estoque Teste", "marca": "Minha Marca", "preco": 99.9, "codigo": "SKU-ESTOQUE-1", "estoque": 25, "categoria": {"id": "bling-cat-1", "descricao": "Camisetas"}, "descricao": "Produto para teste de estoque", "dimensoes": {"altura": 20, "largura": 10, "profundidade": 5}, "pesoLiquido": 0.5}	\N	2026-05-17 14:35:19.767	2026-05-17 14:35:24.95
5bb49e82-a293-4412-b224-14c94dc0b40c	9b1adc48-5089-4527-a304-979f135933e8	bling-prod-1	\N	SKU-001	SIMPLE	PENDING	\N	\N	0d3a293bee3a91d62df191d73edf3543e578b6434e3dff84807220af8260e89b	\N	{"id": "bling-prod-1", "ncm": "61044200", "gtin": "7891234567895", "nome": "Produto Teste", "marca": "Minha Marca", "preco": 99.9, "codigo": "SKU-001", "categoria": {"id": "bling-cat-1", "descricao": "Vestidos"}, "descricao": "Descricao teste", "dimensoes": {"altura": 20, "largura": 10, "profundidade": 5}, "pesoLiquido": 0.5}	\N	2026-05-17 04:19:39.723	2026-05-17 04:23:45.157
eac8f340-8e9f-4dd2-ba9e-e5230581492d	e1049848-2ef6-4cde-9308-046a3a802e30	bling-prod-parent-var-1	mag-prod-parent-var-1	SKU-PAI-VAR	SIMPLE	SYNCED	\N	\N	8500d95b8e42b44467a84401ca77edb3a115b4c3e6a6b5a3cd108eea038e924d	\N	{"id": "bling-prod-parent-var-1", "nome": "Camiseta Teste", "marca": "Minha Marca", "preco": 99.9, "codigo": "SKU-PAI-VAR", "categoria": {"id": "bling-cat-var-1", "descricao": "Camisetas"}, "descricao": "Camiseta com variacoes"}	\N	2026-05-17 04:58:22.977	2026-05-17 04:58:22.977
2af2ee5b-d599-4340-8235-e655369d2964	9b3ec87f-8873-4523-8192-c89704adff71	bling-prod-parent-img-1	mag-prod-img-1	SKU-IMG-PAI	SIMPLE	SYNCED	\N	\N	2316c3d36ea549fa5fa9397213692d56a43a58d70d1932b90d95b2ad9aabd599	\N	{"id": "bling-prod-parent-img-1", "nome": "Camiseta Teste Imagem", "marca": "Minha Marca", "preco": 99.9, "codigo": "SKU-IMG-PAI", "categoria": {"id": "bling-cat-1", "descricao": "Camisetas"}, "descricao": "Camiseta com imagens", "dimensoes": {"altura": 20, "largura": 10, "profundidade": 5}, "pesoLiquido": 0.5}	\N	2026-05-17 05:26:37.129	2026-05-17 05:26:37.129
98c414a8-bf5e-405e-9aa5-5b30f90e9add	73f7d204-3429-4b5d-9721-ff997ed97848	bling-prod-price-1	mag-prod-price-1	SKU-PRECO-1	SIMPLE	SYNCED	\N	\N	27931918940a296cec479cce4eda6f9b27e33d3e00ea038f9456f2b76c8ed2c6	\N	{"id": "bling-prod-price-1", "nome": "Produto Preco Teste", "marca": "Minha Marca", "preco": 99.9, "codigo": "SKU-PRECO-1", "categoria": {"id": "bling-cat-1", "descricao": "Camisetas"}, "descricao": "Produto para teste de preco", "dimensoes": {"altura": 20, "largura": 10, "profundidade": 5}, "precoCusto": 50, "pesoLiquido": 0.5, "precoPromocional": 89.9}	\N	2026-05-17 12:32:03.355	2026-05-17 12:32:14.605
ea102d22-98ee-40e8-b165-43dad9b7387d	72ecc0f2-dfc5-4de1-973d-d4812423145e	bling-prod-order-1	\N	SKU-001	SIMPLE	PENDING	\N	\N	6986a36f8f1217dba38f5358cda81ca16b9685abf600507dbd12bbf57510193b	\N	{"id": "bling-prod-order-1", "nome": "Produto Pedido Teste", "marca": "Marca Pedido", "preco": 99.9, "codigo": "SKU-001", "categoria": {"id": "bling-cat-order-1", "descricao": "Pedidos"}, "descricao": "Produto para pedido"}	\N	2026-05-17 23:52:04.371	2026-05-17 23:52:04.371
154d8623-4eb7-4c11-9818-39f0295a764b	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	16652619630	58381	57078117-25-MARI	UNKNOWN	SKIPPED	\N	\N	\N	\N	{"note": "Mapping manual para dry-run do primeiro pedido real", "source": "MANUAL_REAL_ORDER_PREP", "manualMapping": true, "writesPerformed": false, "externalWritesPerformed": false}	{"note": "Mapping manual para dry-run do primeiro pedido real", "source": "MANUAL_REAL_ORDER_PREP", "manualMapping": true, "writesPerformed": false, "externalWritesPerformed": false}	2026-05-21 10:43:46.469	2026-05-21 10:43:46.469
10119924-ffbe-419a-97f4-dccbc6af3b11	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	16652619811	73161	57104002-25-PRET	UNKNOWN	SKIPPED	\N	\N	\N	\N	{"note": "Mapping manual para dry-run do primeiro pedido real", "source": "MANUAL_REAL_ORDER_PREP", "manualMapping": true, "writesPerformed": false, "externalWritesPerformed": false}	{"note": "Mapping manual para dry-run do primeiro pedido real", "source": "MANUAL_REAL_ORDER_PREP", "manualMapping": true, "writesPerformed": false, "externalWritesPerformed": false}	2026-05-21 10:44:23.521	2026-05-21 10:44:23.521
713d9dbb-6055-4bcd-be74-1b5e9f29005e	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	16652619949	79729	60026155-25-AZUL	UNKNOWN	SKIPPED	\N	\N	\N	\N	{"note": "Mapping manual para dry-run do primeiro pedido real", "source": "MANUAL_REAL_ORDER_PREP", "manualMapping": true, "writesPerformed": false, "externalWritesPerformed": false}	{"note": "Mapping manual para dry-run do primeiro pedido real", "source": "MANUAL_REAL_ORDER_PREP", "manualMapping": true, "writesPerformed": false, "externalWritesPerformed": false}	2026-05-21 10:44:58.498	2026-05-21 10:44:58.498
\.


--
-- Data for Name: ProductVariationMapping; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."ProductVariationMapping" (id, "accountId", "productMappingId", "parentSku", "variationSku", "blingVariationId", "magazordVariationId", attributes, "syncStatus", "lastSyncedAt", "lastError", "sourceHash", "targetHash", "rawBlingPayload", "rawMagazordPayload", "createdAt", "updatedAt") FROM stdin;
79b28845-9c4f-44b2-87f2-9f558b723b28	e1049848-2ef6-4cde-9308-046a3a802e30	eac8f340-8e9f-4dd2-ba9e-e5230581492d	SKU-PAI-VAR	SKU-PAI-VAR-AZUL-M	var-1	\N	{"Cor": "Azul", "Tamanho": "M"}	PENDING	\N	\N	d11b0ad498c0905b9286d4e29c955a36fbfdbfe2c736a33fec362a0a651ed63a	\N	{"id": "var-1", "nome": "Camiseta Azul M", "preco": 99.9, "codigo": "SKU-PAI-VAR-AZUL-M", "atributos": {"Cor": "Azul", "Tamanho": "M"}}	\N	2026-05-17 04:58:23.179	2026-05-17 04:58:23.179
58dbfa4d-760b-4770-87c8-c2862ff26d42	e1049848-2ef6-4cde-9308-046a3a802e30	eac8f340-8e9f-4dd2-ba9e-e5230581492d	SKU-PAI-VAR	SKU-PAI-VAR-PRETO-G	var-2	\N	{"Cor": "Preto", "Tamanho": "G"}	PENDING	\N	\N	bd438e46bb3a798e2e706e788538f6693b6c2df8da4fd1f887ad477743ae5449	\N	{"id": "var-2", "nome": "Camiseta Preto G", "preco": 109.9, "codigo": "SKU-PAI-VAR-PRETO-G", "atributos": {"Cor": "Preto", "Tamanho": "G"}}	\N	2026-05-17 04:58:23.19	2026-05-17 04:58:23.19
\.


--
-- Data for Name: StockSyncHistory; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."StockSyncHistory" (id, "accountId", sku, "oldStock", "newStock", status, error, "createdAt", "productMappingId", "variationMappingId", "reservedStock", "availableStock", "warehouseId", "warehouseName", action, "sourceHash", "targetHash", "rawPayload", "requestId") FROM stdin;
\.


--
-- Data for Name: SyncLog; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."SyncLog" (id, "accountId", entity, "entityId", action, direction, status, message, "requestPayload", "responsePayload", "errorCode", "errorStack", retryable, "requestId", "createdAt") FROM stdin;
76696b96-093a-4da6-b0a3-e593fb6761d5	23e834e5-ba9e-4f14-9f1b-10658c456af5	ProductMapping	2580107b-0429-451c-a16e-8231329a6555	bling_product_preparation_succeeded	BLING_TO_MAGAZORD	SUCCESS	Bling product prepared locally for future Magazord sync	{"sku": "SKU-001", "blingProductId": "bling-prod-1"}	{"warnings": [], "readyForMagazordSync": true}	\N	\N	\N	\N	2026-05-15 19:12:28.244
b0bbebcc-39bd-4035-82c0-3f91f9b458f7	23e834e5-ba9e-4f14-9f1b-10658c456af5	ProductMapping	2580107b-0429-451c-a16e-8231329a6555	bling_product_preparation_succeeded	BLING_TO_MAGAZORD	SUCCESS	Bling product prepared locally for future Magazord sync	{"sku": "SKU-001", "blingProductId": "bling-prod-1"}	{"warnings": [], "readyForMagazordSync": true}	\N	\N	\N	\N	2026-05-15 19:18:02.685
58eb5c47-0cb0-4feb-9b7c-81a696cbd6bc	60d75415-bdbd-4430-931e-0021a06ddbf6	ProductMapping	46bf2102-eb9c-4686-b54e-ef8a4ee7a01a	bling_product_preparation_succeeded	BLING_TO_MAGAZORD	SUCCESS	Bling product prepared locally for future Magazord sync	{"sku": "SKU-001", "blingProductId": "bling-prod-1"}	{"warnings": [], "readyForMagazordSync": true}	\N	\N	\N	\N	2026-05-15 20:50:32.891
3c3b8e32-d427-42e4-a979-2260ccc06b30	9b1adc48-5089-4527-a304-979f135933e8	ProductMapping	5bb49e82-a293-4412-b224-14c94dc0b40c	bling_product_preparation_succeeded	BLING_TO_MAGAZORD	SUCCESS	Bling product prepared locally for future Magazord sync	{"sku": "SKU-001", "blingProductId": "bling-prod-1"}	{"warnings": ["BRAND_MAPPING_MISSING"], "readyForMagazordSync": false}	\N	\N	\N	\N	2026-05-17 04:19:39.729
0c2c2d8a-0a14-4c92-995b-a30fe453eb4b	9b1adc48-5089-4527-a304-979f135933e8	ProductMapping	5bb49e82-a293-4412-b224-14c94dc0b40c	bling_product_preparation_succeeded	BLING_TO_MAGAZORD	SUCCESS	Bling product prepared locally for future Magazord sync	{"sku": "SKU-001", "blingProductId": "bling-prod-1"}	{"warnings": ["WEIGHT_MISSING", "DIMENSIONS_MISSING", "BRAND_MAPPING_MISSING"], "readyForMagazordSync": false}	\N	\N	\N	\N	2026-05-17 04:20:18.565
a5e82fbc-8632-4a6b-98ef-2b574fca5d68	9b1adc48-5089-4527-a304-979f135933e8	ProductMapping	\N	bling_product_preparation_failed	BLING_TO_MAGAZORD	ERROR	Product SKU is required	\N	\N	Error	\N	f	\N	2026-05-17 04:20:32.669
a4bdecdb-65b3-40d4-b07d-e0f8ad1689c0	9b1adc48-5089-4527-a304-979f135933e8	ProductMapping	5bb49e82-a293-4412-b224-14c94dc0b40c	bling_product_preparation_succeeded	BLING_TO_MAGAZORD	SUCCESS	Bling product prepared locally for future Magazord sync	{"sku": "SKU-001", "blingProductId": "bling-prod-1"}	{"warnings": [], "readyForMagazordSync": true}	\N	\N	\N	\N	2026-05-17 04:23:45.161
ce187845-9c64-4c7b-8202-91a1458a1b64	e1049848-2ef6-4cde-9308-046a3a802e30	ProductMapping	eac8f340-8e9f-4dd2-ba9e-e5230581492d	bling_product_preparation_succeeded	BLING_TO_MAGAZORD	SUCCESS	Bling product prepared locally for future Magazord sync	{"sku": "SKU-PAI-VAR", "blingProductId": "bling-prod-parent-var-1"}	{"warnings": ["WEIGHT_MISSING", "DIMENSIONS_MISSING"], "readyForMagazordSync": false}	\N	\N	\N	\N	2026-05-17 04:58:22.985
af84f2bc-6286-405b-bbca-aea719a7f601	e1049848-2ef6-4cde-9308-046a3a802e30	ProductVariationMapping	eac8f340-8e9f-4dd2-ba9e-e5230581492d	product_variation_preparation_succeeded	BLING_TO_MAGAZORD	SUCCESS	Bling product variations prepared locally	{"parentSku": "SKU-PAI-VAR"}	{"totalVariations": 2}	\N	\N	\N	\N	2026-05-17 04:58:23.194
430d7679-23a7-4e9e-8086-31818b4965a9	9b3ec87f-8873-4523-8192-c89704adff71	ProductMapping	2af2ee5b-d599-4340-8235-e655369d2964	bling_product_preparation_succeeded	BLING_TO_MAGAZORD	SUCCESS	Bling product prepared locally for future Magazord sync	{"sku": "SKU-IMG-PAI", "blingProductId": "bling-prod-parent-img-1"}	{"warnings": [], "readyForMagazordSync": true}	\N	\N	\N	\N	2026-05-17 05:26:37.135
c4ec92cb-e45d-4125-a1a4-5ce75d0c09d9	9b3ec87f-8873-4523-8192-c89704adff71	ProductImageMapping	2af2ee5b-d599-4340-8235-e655369d2964	product_image_preparation_succeeded	BLING_TO_MAGAZORD	SUCCESS	Bling product images prepared locally	{"parentSku": "SKU-IMG-PAI"}	{"totalImages": 2}	\N	\N	\N	\N	2026-05-17 05:27:00.078
62255c33-cba0-4a34-b7f0-62a0d1bef336	73f7d204-3429-4b5d-9721-ff997ed97848	ProductMapping	98c414a8-bf5e-405e-9aa5-5b30f90e9add	bling_product_preparation_succeeded	BLING_TO_MAGAZORD	SUCCESS	Bling product prepared locally for future Magazord sync	{"sku": "SKU-PRECO-1", "blingProductId": "bling-prod-price-1"}	{"warnings": [], "readyForMagazordSync": true}	\N	\N	\N	\N	2026-05-17 12:32:03.36
13d51c0b-13ff-41c3-8ed5-8ae0be9ca26e	d1fba45a-3d80-460d-999a-176778044955	ProductMapping	1247493d-cfca-4335-9651-df4e3162e3c6	bling_product_preparation_succeeded	BLING_TO_MAGAZORD	SUCCESS	Bling product prepared locally for future Magazord sync	{"sku": "SKU-ESTOQUE-1", "blingProductId": "bling-prod-stock-1"}	{"warnings": [], "readyForMagazordSync": true}	\N	\N	\N	\N	2026-05-17 14:35:19.775
4e5bdf43-0dc2-4f73-b89c-399fcc2ce695	72ecc0f2-dfc5-4de1-973d-d4812423145e	PRODUCT	SKU-JOBS-1978333314	sync-simple-product_started	INTERNAL	INFO	Catalog job sync-simple-product started	{"sku": "SKU-JOBS-1978333314", "force": false, "accountId": "72ecc0f2-dfc5-4de1-973d-d4812423145e"}	\N	\N	\N	\N	\N	2026-05-17 21:27:57.388
8128f03c-7b78-48f7-87a9-94c19b99200f	72ecc0f2-dfc5-4de1-973d-d4812423145e	ProductMapping	SKU-JOBS-1978333314	product_simple_sync_failed	BLING_TO_MAGAZORD	ERROR	Product mapping not found	\N	\N	Error	\N	f	\N	2026-05-17 21:27:57.418
463d58bf-7a68-4885-a85f-cd45c230e9c3	72ecc0f2-dfc5-4de1-973d-d4812423145e	PRODUCT	SKU-JOBS-1978333314	sync-simple-product_failed	INTERNAL	ERROR	Catalog job sync-simple-product failed	{"sku": "SKU-JOBS-1978333314", "force": false, "accountId": "72ecc0f2-dfc5-4de1-973d-d4812423145e"}	\N	NOT_FOUND	Product mapping not found	f	\N	2026-05-17 21:27:57.428
31589c1a-fbea-45cc-8d90-d8cf7d7343cd	72ecc0f2-dfc5-4de1-973d-d4812423145e	PRODUCT	SKU-PRICE-JOBS-574342225	sync-product-price_started	INTERNAL	INFO	Catalog job sync-product-price started	{"sku": "SKU-PRICE-JOBS-574342225", "force": false, "accountId": "72ecc0f2-dfc5-4de1-973d-d4812423145e"}	\N	\N	\N	\N	\N	2026-05-17 21:28:20.851
7073a767-4203-49ae-ab08-077f6e8a5e6a	72ecc0f2-dfc5-4de1-973d-d4812423145e	ProductMapping	SKU-PRICE-JOBS-574342225	product_price_sync_failed	BLING_TO_MAGAZORD	ERROR	Product mapping not found	\N	\N	Error	\N	f	\N	2026-05-17 21:28:20.878
88b034af-5db3-443e-bab0-b5a35b9139da	72ecc0f2-dfc5-4de1-973d-d4812423145e	PRODUCT	SKU-STOCK-JOBS-1815059046	sync-product-stock_started	INTERNAL	INFO	Catalog job sync-product-stock started	{"sku": "SKU-STOCK-JOBS-1815059046", "force": false, "accountId": "72ecc0f2-dfc5-4de1-973d-d4812423145e"}	\N	\N	\N	\N	\N	2026-05-17 21:28:20.888
d037aaee-c0a5-4805-af59-291d03f8751e	72ecc0f2-dfc5-4de1-973d-d4812423145e	PRODUCT	SKU-PRICE-JOBS-574342225	sync-product-price_failed	INTERNAL	ERROR	Catalog job sync-product-price failed	{"sku": "SKU-PRICE-JOBS-574342225", "force": false, "accountId": "72ecc0f2-dfc5-4de1-973d-d4812423145e"}	\N	NOT_FOUND	Product mapping not found	f	\N	2026-05-17 21:28:20.889
21410526-8977-4004-afa1-ee3527400903	72ecc0f2-dfc5-4de1-973d-d4812423145e	ProductMapping	SKU-STOCK-JOBS-1815059046	product_stock_sync_failed	BLING_TO_MAGAZORD	ERROR	Product mapping not found	\N	\N	Error	\N	f	\N	2026-05-17 21:28:20.913
1a5605e3-12da-47d4-a862-1e719a05de15	72ecc0f2-dfc5-4de1-973d-d4812423145e	PRODUCT	SKU-STOCK-JOBS-1815059046	sync-product-stock_failed	INTERNAL	ERROR	Catalog job sync-product-stock failed	{"sku": "SKU-STOCK-JOBS-1815059046", "force": false, "accountId": "72ecc0f2-dfc5-4de1-973d-d4812423145e"}	\N	NOT_FOUND	Product mapping not found	f	\N	2026-05-17 21:28:20.923
b525847a-d40a-4209-bb95-ca72d3c287f5	72ecc0f2-dfc5-4de1-973d-d4812423145e	PRODUCT	SKU-JOBS-FINAL-42851466	sync-simple-product_started	INTERNAL	INFO	Catalog job sync-simple-product started	{"sku": "SKU-JOBS-FINAL-42851466", "force": false, "accountId": "72ecc0f2-dfc5-4de1-973d-d4812423145e"}	\N	\N	\N	\N	\N	2026-05-17 21:31:11.661
051bb49a-11a3-43e6-8d3a-b69fc4e747ad	72ecc0f2-dfc5-4de1-973d-d4812423145e	ProductMapping	SKU-JOBS-FINAL-42851466	product_simple_sync_failed	BLING_TO_MAGAZORD	ERROR	Product mapping not found	\N	\N	Error	\N	f	\N	2026-05-17 21:31:11.684
6052ba44-75e4-4452-8ce7-9e1e1b6cdf6c	72ecc0f2-dfc5-4de1-973d-d4812423145e	PRODUCT	SKU-JOBS-FINAL-42851466	sync-simple-product_failed	INTERNAL	ERROR	Catalog job sync-simple-product failed	{"sku": "SKU-JOBS-FINAL-42851466", "force": false, "accountId": "72ecc0f2-dfc5-4de1-973d-d4812423145e"}	\N	NOT_FOUND	Product mapping not found	f	\N	2026-05-17 21:31:11.693
943772a4-02c6-49c3-9f48-73f3da72cc54	72ecc0f2-dfc5-4de1-973d-d4812423145e	ProductMapping	ea102d22-98ee-40e8-b165-43dad9b7387d	bling_product_preparation_succeeded	BLING_TO_MAGAZORD	SUCCESS	Bling product prepared locally for future Magazord sync	{"sku": "SKU-001", "blingProductId": "bling-prod-order-1"}	{"warnings": ["WEIGHT_MISSING", "DIMENSIONS_MISSING"], "readyForMagazordSync": false}	\N	\N	\N	\N	2026-05-17 23:52:04.38
aa25ed13-f742-4d49-a045-54bc166af3cc	72ecc0f2-dfc5-4de1-973d-d4812423145e	OrderMapping	\N	magazord_order_preparation_started	MAGAZORD_TO_BLING	INFO	Magazord order preparation started	\N	\N	\N	\N	\N	\N	2026-05-17 23:52:11.324
cc33e07d-c899-4d4f-90d4-d6818cf9005a	72ecc0f2-dfc5-4de1-973d-d4812423145e	OrderMapping	mag-order-1	magazord_order_preparation_succeeded	MAGAZORD_TO_BLING	SUCCESS	Magazord order preparation succeeded	\N	{"errors": [], "status": "NOVO", "warnings": ["PAYMENT_NOT_PREPARED_IN_MAPPING"], "itemCount": 1, "sourceHash": "a93108abe6295d3d9514340c60ad82ca34590d1f5c21cc0f874094837ff5ac16", "orderNumber": "1001", "orderMappingId": "2f4b0ccd-fde4-44ce-849b-f704db75f5f9", "magazordOrderId": "mag-order-1", "unresolvedItemCount": 0, "readyForBlingOrderSync": true}	\N	\N	\N	\N	2026-05-17 23:52:11.381
80fe34ee-82e6-40d6-aad0-b57b3acabb2b	72ecc0f2-dfc5-4de1-973d-d4812423145e	OrderMapping	\N	magazord_order_preparation_started	MAGAZORD_TO_BLING	INFO	Magazord order preparation started	\N	\N	\N	\N	\N	\N	2026-05-17 23:52:23.259
bd1793eb-aa10-4d50-8077-76607edb354f	72ecc0f2-dfc5-4de1-973d-d4812423145e	OrderMapping	mag-order-1	magazord_order_preparation_succeeded	MAGAZORD_TO_BLING	SUCCESS	Magazord order preparation succeeded	\N	{"errors": [], "status": "NOVO", "warnings": ["PAYMENT_NOT_PREPARED_IN_MAPPING"], "itemCount": 1, "sourceHash": "a93108abe6295d3d9514340c60ad82ca34590d1f5c21cc0f874094837ff5ac16", "orderNumber": "1001", "orderMappingId": "2f4b0ccd-fde4-44ce-849b-f704db75f5f9", "magazordOrderId": "mag-order-1", "unresolvedItemCount": 0, "readyForBlingOrderSync": true}	\N	\N	\N	\N	2026-05-17 23:52:23.307
6f4d851c-53c8-42e1-82f8-ab243d72064b	72ecc0f2-dfc5-4de1-973d-d4812423145e	OrderMapping	\N	magazord_order_preparation_started	MAGAZORD_TO_BLING	INFO	Magazord order preparation started	\N	\N	\N	\N	\N	\N	2026-05-17 23:52:30.592
cdc208bd-2337-4b08-ab89-655897357c31	72ecc0f2-dfc5-4de1-973d-d4812423145e	OrderMapping	mag-order-unmapped-1	magazord_order_preparation_succeeded	MAGAZORD_TO_BLING	SUCCESS	Magazord order preparation succeeded	\N	{"errors": [], "status": "NOVO", "warnings": ["PAYMENT_NOT_PREPARED_IN_MAPPING", "ITEM_PRODUCT_MAPPING_MISSING"], "itemCount": 1, "sourceHash": "511bcccc84a1e1278618c9d93365e4eae526fa079bd48e80ac66051e0775ee66", "orderNumber": "1002", "orderMappingId": "8b8b9d2f-89c1-4c62-bbf1-5645c82db6e3", "magazordOrderId": "mag-order-unmapped-1", "unresolvedItemCount": 1, "readyForBlingOrderSync": false}	\N	\N	\N	\N	2026-05-17 23:52:30.616
bc61a48a-a978-4f24-b68f-f1e2c48b16e4	72ecc0f2-dfc5-4de1-973d-d4812423145e	OrderMapping	mag-order-1	order_bling_dry_run_started	MAGAZORD_TO_BLING	INFO	Order Bling dry-run started	{"options": {"force": false}, "magazordOrderId": "mag-order-1"}	\N	\N	\N	\N	\N	2026-05-18 00:15:29.476
fa06bf24-fe09-4ea2-994d-ea205ba3ddae	72ecc0f2-dfc5-4de1-973d-d4812423145e	OrderMapping	2f4b0ccd-fde4-44ce-849b-f704db75f5f9	order_bling_dry_run_succeeded	MAGAZORD_TO_BLING	SUCCESS	Order Bling dry-run succeeded	\N	{"ready": true, "blockers": []}	\N	\N	\N	\N	2026-05-18 00:15:29.513
99eebf70-b2ec-4967-8aff-9680e1fe2e30	72ecc0f2-dfc5-4de1-973d-d4812423145e	OrderMapping	2f4b0ccd-fde4-44ce-849b-f704db75f5f9	order_bling_sync_skipped	MAGAZORD_TO_BLING	INFO	Order Bling sync skipped because blingOrderId already exists	{"magazordOrderId": "mag-order-1"}	{"blingOrderId": "bling-order-runtime-1"}	\N	\N	\N	\N	2026-05-18 00:15:45.261
1790a965-de3d-4753-a6dc-c38b74516a3e	72ecc0f2-dfc5-4de1-973d-d4812423145e	OrderMapping	mag-order-unmapped-1	order_bling_dry_run_started	MAGAZORD_TO_BLING	INFO	Order Bling dry-run started	{"options": {"force": false}, "magazordOrderId": "mag-order-unmapped-1"}	\N	\N	\N	\N	\N	2026-05-18 00:15:56.241
ed8f1d73-4846-4cbb-8d0f-c80f71e527a1	72ecc0f2-dfc5-4de1-973d-d4812423145e	OrderMapping	8b8b9d2f-89c1-4c62-bbf1-5645c82db6e3	order_bling_dry_run_succeeded	MAGAZORD_TO_BLING	SUCCESS	Order Bling dry-run succeeded	\N	{"ready": false, "blockers": ["ITEM_PRODUCT_MAPPING_MISSING", "ITEM_PRODUCT_MAPPING_MISSING:SKU-NAO-MAPEADO"]}	\N	\N	\N	\N	2026-05-18 00:15:56.253
9d04c756-dc13-4b07-9fcd-08cefd2d6982	72ecc0f2-dfc5-4de1-973d-d4812423145e	OrderMapping	mag-order-unmapped-1	order_bling_sync_failed	MAGAZORD_TO_BLING	ERROR	Order is not ready for Bling sync	\N	\N	Error	\N	f	\N	2026-05-18 00:15:56.444
1eedd77c-a03c-4b9e-8da2-4cba8d279b57	72ecc0f2-dfc5-4de1-973d-d4812423145e	OrderMapping	\N	magazord_order_preparation_started	MAGAZORD_TO_BLING	INFO	Magazord order preparation started	\N	\N	\N	\N	\N	\N	2026-05-18 00:16:04.203
941b9e45-838c-45cd-a446-ec0f0a4ab1a2	72ecc0f2-dfc5-4de1-973d-d4812423145e	OrderMapping	mag-order-cancelled-1	magazord_order_preparation_succeeded	MAGAZORD_TO_BLING	SUCCESS	Magazord order preparation succeeded	\N	{"errors": [], "status": "CANCELADO", "warnings": ["PAYMENT_NOT_PREPARED_IN_MAPPING"], "itemCount": 1, "sourceHash": "12f0c476984bbf805089233b981039e033580da1322a3b83cf068e95e726115c", "orderNumber": "1003", "orderMappingId": "f3dd97c5-308a-4d48-8051-9a487e0b8f4b", "magazordOrderId": "mag-order-cancelled-1", "unresolvedItemCount": 0, "readyForBlingOrderSync": true}	\N	\N	\N	\N	2026-05-18 00:16:04.235
a7d67285-ac39-4b0c-b840-6ad075083a7d	72ecc0f2-dfc5-4de1-973d-d4812423145e	OrderMapping	\N	magazord_order_preparation_started	MAGAZORD_TO_BLING	INFO	Magazord order preparation started	\N	\N	\N	\N	\N	\N	2026-05-18 00:18:48.447
2264e4a7-373c-4fb6-8417-a4e6c1deb711	72ecc0f2-dfc5-4de1-973d-d4812423145e	OrderMapping	mag-order-cancelled-2	magazord_order_preparation_succeeded	MAGAZORD_TO_BLING	SUCCESS	Magazord order preparation succeeded	\N	{"errors": [], "status": "CANCELLED", "warnings": ["PAYMENT_NOT_PREPARED_IN_MAPPING"], "itemCount": 1, "sourceHash": "dde8da169d1d3417dd05ad2289fb7e7f619a17dfaca132a025f1916f30c1e3a7", "orderNumber": "1004", "orderMappingId": "1cbca762-747e-4935-b784-65c2f3fe13d2", "magazordOrderId": "mag-order-cancelled-2", "unresolvedItemCount": 0, "readyForBlingOrderSync": true}	\N	\N	\N	\N	2026-05-18 00:18:48.501
053aab62-bc8c-47be-b8c7-d71f37f535e5	72ecc0f2-dfc5-4de1-973d-d4812423145e	OrderMapping	mag-order-1	order_bling_dry_run_started	MAGAZORD_TO_BLING	INFO	Order Bling dry-run started	{"options": {"force": false}, "magazordOrderId": "mag-order-1"}	\N	\N	\N	\N	\N	2026-05-18 00:21:57.097
9fad3dfd-8236-4bdd-80fe-04e6fd07eaf9	72ecc0f2-dfc5-4de1-973d-d4812423145e	OrderMapping	2f4b0ccd-fde4-44ce-849b-f704db75f5f9	order_bling_dry_run_succeeded	MAGAZORD_TO_BLING	SUCCESS	Order Bling dry-run succeeded	\N	{"ready": true, "blockers": []}	\N	\N	\N	\N	2026-05-18 00:21:57.159
e2e483cb-00a8-46af-8148-d198630c9279	72ecc0f2-dfc5-4de1-973d-d4812423145e	OrderMapping	2f4b0ccd-fde4-44ce-849b-f704db75f5f9	order_bling_sync_skipped	MAGAZORD_TO_BLING	INFO	Order Bling sync skipped because blingOrderId already exists	{"magazordOrderId": "mag-order-1"}	{"blingOrderId": "bling-order-runtime-1"}	\N	\N	\N	\N	2026-05-18 00:21:57.242
66422ef9-023b-46d7-926b-2f1226e50c1d	72ecc0f2-dfc5-4de1-973d-d4812423145e	OrderMapping	mag-order-unmapped-1	order_bling_dry_run_started	MAGAZORD_TO_BLING	INFO	Order Bling dry-run started	{"options": {"force": false}, "magazordOrderId": "mag-order-unmapped-1"}	\N	\N	\N	\N	\N	2026-05-18 00:21:57.347
1d612d0c-e419-4042-9d39-5b6961d8afb2	72ecc0f2-dfc5-4de1-973d-d4812423145e	OrderMapping	8b8b9d2f-89c1-4c62-bbf1-5645c82db6e3	order_bling_dry_run_succeeded	MAGAZORD_TO_BLING	SUCCESS	Order Bling dry-run succeeded	\N	{"ready": false, "blockers": ["ITEM_PRODUCT_MAPPING_MISSING", "ITEM_PRODUCT_MAPPING_MISSING:SKU-NAO-MAPEADO"]}	\N	\N	\N	\N	2026-05-18 00:21:57.362
d6c68bb9-a817-4386-b4ed-4856ded917ac	72ecc0f2-dfc5-4de1-973d-d4812423145e	OrderMapping	mag-order-unmapped-1	order_bling_sync_failed	MAGAZORD_TO_BLING	ERROR	Order is not ready for Bling sync	\N	\N	Error	\N	f	\N	2026-05-18 00:21:57.426
d08cd0fd-fb3e-4ae8-b84b-2fda7d651ef0	72ecc0f2-dfc5-4de1-973d-d4812423145e	OrderMapping	\N	magazord_order_preparation_started	MAGAZORD_TO_BLING	INFO	Magazord order preparation started	\N	\N	\N	\N	\N	\N	2026-05-18 00:22:09.19
2a0f25f5-390a-4e98-8ed2-2ea9ada3af0e	72ecc0f2-dfc5-4de1-973d-d4812423145e	OrderMapping	mag-order-cancelled-3	magazord_order_preparation_succeeded	MAGAZORD_TO_BLING	SUCCESS	Magazord order preparation succeeded	\N	{"errors": [], "status": "CANCELLED", "warnings": ["PAYMENT_NOT_PREPARED_IN_MAPPING"], "itemCount": 1, "sourceHash": "bab04ea77b2a29ad5fbabc5a6e511f980ee32507fb485fb0df7b719dc49d613b", "orderNumber": "1003", "orderMappingId": "8e257dc6-5672-4055-ad4a-0ea298b91c84", "magazordOrderId": "mag-order-cancelled-3", "unresolvedItemCount": 0, "readyForBlingOrderSync": true}	\N	\N	\N	\N	2026-05-18 00:22:09.231
76736198-2eea-4508-86c9-b293d9b7a398	72ecc0f2-dfc5-4de1-973d-d4812423145e	OrderMapping	8e257dc6-5672-4055-ad4a-0ea298b91c84	order_bling_sync_started	MAGAZORD_TO_BLING	INFO	Order Bling sync started	{"magazordOrderId": "mag-order-cancelled-3"}	\N	\N	\N	\N	\N	2026-05-18 00:22:09.34
25956fbe-71aa-4283-a4e0-32eeb8ba755c	72ecc0f2-dfc5-4de1-973d-d4812423145e	OrderMapping	mag-order-cancelled-3	order_bling_sync_failed	MAGAZORD_TO_BLING	ERROR	Bling token is missing	\N	\N	Error	\N	f	\N	2026-05-18 00:22:09.364
37cb47cd-19c7-48bd-aa04-d9d305ddbbd2	72ecc0f2-dfc5-4de1-973d-d4812423145e	OrderMapping	\N	magazord_order_preparation_started	MAGAZORD_TO_BLING	INFO	Magazord order preparation started	\N	\N	\N	\N	\N	\N	2026-05-18 00:24:16.08
2961ff16-0ff9-4013-9b02-8400fa4787f1	72ecc0f2-dfc5-4de1-973d-d4812423145e	OrderMapping	mag-order-cancelled-4	magazord_order_preparation_succeeded	MAGAZORD_TO_BLING	SUCCESS	Magazord order preparation succeeded	\N	{"errors": [], "status": "CANCELLED", "warnings": ["PAYMENT_NOT_PREPARED_IN_MAPPING", "ORDER_CANCELLED"], "itemCount": 1, "sourceHash": "d9742fa25053681f5921267b89b2b566e706dbeec527b54bea25e6cb489db60d", "orderNumber": "1004", "orderMappingId": "a09cbed4-4abc-4345-9368-436d81aa5d66", "magazordOrderId": "mag-order-cancelled-4", "unresolvedItemCount": 0, "readyForBlingOrderSync": false}	\N	\N	\N	\N	2026-05-18 00:24:16.125
34d004bb-bdb8-4c75-bb0b-5bcbb74dba38	72ecc0f2-dfc5-4de1-973d-d4812423145e	OrderMapping	mag-order-cancelled-4	order_bling_sync_failed	MAGAZORD_TO_BLING	ERROR	Order is not ready for Bling sync	\N	\N	Error	\N	f	\N	2026-05-18 00:24:16.256
4905ac44-66a1-4127-a92b-efb4e0874875	72ecc0f2-dfc5-4de1-973d-d4812423145e	invoice	\N	bling_invoice_prepare_started	BLING_TO_MAGAZORD	INFO	Preparing Bling invoice locally	\N	\N	\N	\N	\N	\N	2026-05-18 12:36:28.93
0ab6bd3a-eabc-43ae-9bbd-27c69ec31621	72ecc0f2-dfc5-4de1-973d-d4812423145e	invoice	bling-inv-1	bling_invoice_prepare_succeeded	BLING_TO_MAGAZORD	SUCCESS	Bling invoice prepared locally	\N	{"ready": true, "xmlHash": "961806ecc2946a1999171c8e330052dabd65da952d9b99a0c1ef31a53cf4e0ce", "blockers": [], "invoiceMappingId": "18791511-51fb-4a86-9726-4ecc7fbfdf37"}	\N	\N	\N	\N	2026-05-18 12:36:28.966
bb2999d9-2099-47a6-82a3-405686820e2e	72ecc0f2-dfc5-4de1-973d-d4812423145e	invoice	\N	bling_invoice_prepare_started	BLING_TO_MAGAZORD	INFO	Preparing Bling invoice locally	\N	\N	\N	\N	\N	\N	2026-05-18 12:36:29.158
fc606c91-2faf-4bd0-b722-b449befd8d02	72ecc0f2-dfc5-4de1-973d-d4812423145e	invoice	bling-inv-1	bling_invoice_prepare_succeeded	BLING_TO_MAGAZORD	SUCCESS	Bling invoice prepared locally	\N	{"ready": true, "xmlHash": "961806ecc2946a1999171c8e330052dabd65da952d9b99a0c1ef31a53cf4e0ce", "blockers": [], "invoiceMappingId": "18791511-51fb-4a86-9726-4ecc7fbfdf37"}	\N	\N	\N	\N	2026-05-18 12:36:29.172
658284bd-e93f-45f8-97b8-f0bc8882adaa	72ecc0f2-dfc5-4de1-973d-d4812423145e	invoice	\N	bling_invoice_prepare_started	BLING_TO_MAGAZORD	INFO	Preparing Bling invoice locally	\N	\N	\N	\N	\N	\N	2026-05-18 12:36:43.568
39721d2b-03cc-416f-ba8f-2cbdf6121129	72ecc0f2-dfc5-4de1-973d-d4812423145e	invoice	bling-inv-no-xml-1	bling_invoice_prepare_succeeded	BLING_TO_MAGAZORD	SUCCESS	Bling invoice prepared locally	\N	{"ready": false, "xmlHash": null, "blockers": ["INVOICE_XML_MISSING", "INVOICE_XML_HASH_MISSING"], "invoiceMappingId": "4d0cf044-f16e-47ca-b56d-95e0fc495ac6"}	\N	\N	\N	\N	2026-05-18 12:36:43.58
a74d12ad-183e-4507-a057-9f7cc1f43359	72ecc0f2-dfc5-4de1-973d-d4812423145e	invoice	\N	bling_invoice_prepare_started	BLING_TO_MAGAZORD	INFO	Preparing Bling invoice locally	\N	\N	\N	\N	\N	\N	2026-05-18 12:36:43.677
5e2c9dc5-9f2d-40dd-a8d9-c737d3c1251d	72ecc0f2-dfc5-4de1-973d-d4812423145e	invoice	bling-inv-cancel-1	bling_invoice_prepare_succeeded	BLING_TO_MAGAZORD	SUCCESS	Bling invoice prepared locally	\N	{"ready": false, "xmlHash": "8ab25d9a56cfcf054836f636e378db985bc84f19a364769336cc160ecddeda0c", "blockers": ["INVOICE_CANCELLED"], "invoiceMappingId": "f725e3e0-9a8c-46c3-8636-32a35728e468"}	\N	\N	\N	\N	2026-05-18 12:36:43.692
f621cf25-9418-4125-a89d-9371d3487967	72ecc0f2-dfc5-4de1-973d-d4812423145e	invoice	\N	bling_invoice_prepare_started	BLING_TO_MAGAZORD	INFO	Preparing Bling invoice locally	\N	\N	\N	\N	\N	\N	2026-05-18 12:36:43.787
f97483a5-abc7-45ea-b59b-46c2453253c1	72ecc0f2-dfc5-4de1-973d-d4812423145e	invoice	bling-inv-bad-key-1	bling_invoice_prepare_succeeded	BLING_TO_MAGAZORD	SUCCESS	Bling invoice prepared locally	\N	{"ready": false, "xmlHash": "8ab25d9a56cfcf054836f636e378db985bc84f19a364769336cc160ecddeda0c", "blockers": ["ACCESS_KEY_INVALID"], "invoiceMappingId": "e394f8a8-f082-4287-b863-36334db69f32"}	\N	\N	\N	\N	2026-05-18 12:36:43.799
f1ead4a2-7e28-459d-9764-c02401c09ff9	72ecc0f2-dfc5-4de1-973d-d4812423145e	invoice	bling-inv-1	invoice_magazord_dry_run_started	BLING_TO_MAGAZORD	INFO	Dry-run Magazord invoice sync started	\N	\N	\N	\N	\N	\N	2026-05-18 14:54:09.194
d454dc31-4800-4df5-b305-ef86349f7f06	72ecc0f2-dfc5-4de1-973d-d4812423145e	invoice	bling-inv-1	invoice_magazord_dry_run_succeeded	BLING_TO_MAGAZORD	SUCCESS	Dry-run Magazord invoice sync succeeded	\N	{"ready": true, "xmlHash": "961806ecc2946a1999171c8e330052dabd65da952d9b99a0c1ef31a53cf4e0ce", "blockers": []}	\N	\N	\N	\N	2026-05-18 14:54:09.219
f24639cf-2b39-4bce-934d-e393fd7be430	72ecc0f2-dfc5-4de1-973d-d4812423145e	invoice	bling-inv-1	invoice_magazord_dry_run_started	BLING_TO_MAGAZORD	INFO	Dry-run Magazord invoice sync started	\N	\N	\N	\N	\N	\N	2026-05-18 14:54:16.464
0a4268f3-c1bb-4da6-873a-b8e96f06c5a7	72ecc0f2-dfc5-4de1-973d-d4812423145e	invoice	bling-inv-1	invoice_magazord_dry_run_succeeded	BLING_TO_MAGAZORD	SUCCESS	Dry-run Magazord invoice sync succeeded	\N	{"ready": true, "xmlHash": "961806ecc2946a1999171c8e330052dabd65da952d9b99a0c1ef31a53cf4e0ce", "blockers": []}	\N	\N	\N	\N	2026-05-18 14:54:16.472
e1e5acc2-dfbb-4fed-ac22-28577508b0fe	72ecc0f2-dfc5-4de1-973d-d4812423145e	invoice	bling-inv-1	invoice_magazord_sync_started	BLING_TO_MAGAZORD	INFO	Magazord invoice sync started	\N	\N	\N	\N	\N	\N	2026-05-18 14:54:52.649
7a6da080-eab2-4ef4-a2dc-a00923c9bec1	72ecc0f2-dfc5-4de1-973d-d4812423145e	invoice	bling-inv-no-xml-1	invoice_magazord_dry_run_started	BLING_TO_MAGAZORD	INFO	Dry-run Magazord invoice sync started	\N	\N	\N	\N	\N	\N	2026-05-18 14:54:52.644
a40c8af5-a5e9-4643-9de0-51bfb3975a95	72ecc0f2-dfc5-4de1-973d-d4812423145e	invoice	bling-inv-1	invoice_magazord_sync_skipped	BLING_TO_MAGAZORD	SUCCESS	Invoice already synced to Magazord	\N	\N	\N	\N	\N	\N	2026-05-18 14:54:52.669
07cdb108-a4e0-47fa-863a-7fcf169d8877	72ecc0f2-dfc5-4de1-973d-d4812423145e	invoice	bling-inv-cancel-1	invoice_magazord_sync_started	BLING_TO_MAGAZORD	INFO	Magazord invoice sync started	\N	\N	\N	\N	\N	\N	2026-05-18 14:54:52.677
951a9581-60dd-4d4d-bdc4-2207cb55bc5b	72ecc0f2-dfc5-4de1-973d-d4812423145e	invoice	bling-inv-no-xml-1	invoice_magazord_dry_run_succeeded	BLING_TO_MAGAZORD	SUCCESS	Dry-run Magazord invoice sync succeeded	\N	{"ready": false, "xmlHash": "", "blockers": ["INVOICE_XML_MISSING", "INVOICE_XML_HASH_MISSING"]}	\N	\N	\N	\N	2026-05-18 14:54:52.685
bc223fae-23fb-4660-8a23-83a38dab840a	72ecc0f2-dfc5-4de1-973d-d4812423145e	invoice	bling-inv-cancel-1	invoice_magazord_sync_failed	BLING_TO_MAGAZORD	ERROR	Invoice Magazord sync failed	\N	\N	Error	\N	\N	\N	2026-05-18 14:54:52.701
38441f3e-a33d-48be-9197-da8e0ac3cc44	72ecc0f2-dfc5-4de1-973d-d4812423145e	invoice	bling-inv-bad-key-1	invoice_magazord_dry_run_started	BLING_TO_MAGAZORD	INFO	Dry-run Magazord invoice sync started	\N	\N	\N	\N	\N	\N	2026-05-18 14:54:59.536
43135381-5442-4284-8c13-3fdd14a10841	72ecc0f2-dfc5-4de1-973d-d4812423145e	invoice	bling-inv-bad-key-1	invoice_magazord_dry_run_succeeded	BLING_TO_MAGAZORD	SUCCESS	Dry-run Magazord invoice sync succeeded	\N	{"ready": false, "xmlHash": "8ab25d9a56cfcf054836f636e378db985bc84f19a364769336cc160ecddeda0c", "blockers": ["ACCESS_KEY_INVALID"]}	\N	\N	\N	\N	2026-05-18 14:54:59.544
09b33529-5341-4c99-b5fc-de56853bac86	cc4c9f05-cc54-4a38-bd81-e4998e6cea3d	invoice	\N	bling_invoice_prepare_started	BLING_TO_MAGAZORD	INFO	Preparing Bling invoice locally	\N	\N	\N	\N	\N	\N	2026-05-18 17:58:35.063
645963ab-f883-4c63-b8fa-63336058d040	cc4c9f05-cc54-4a38-bd81-e4998e6cea3d	invoice	bling-inv-cancel-runtime-1	bling_invoice_prepare_succeeded	BLING_TO_MAGAZORD	SUCCESS	Bling invoice prepared locally	\N	{"ready": false, "xmlHash": "961806ecc2946a1999171c8e330052dabd65da952d9b99a0c1ef31a53cf4e0ce", "blockers": ["INVOICE_CANCELLED"], "invoiceMappingId": "10b82cb2-a9dd-4ed3-9408-0ce9557b2f72"}	\N	\N	\N	\N	2026-05-18 17:58:35.097
2bf596c3-48ca-4847-867a-ef1f26b87f2c	cc4c9f05-cc54-4a38-bd81-e4998e6cea3d	fiscal_event	\N	fiscal_event_prepare_started	BLING_TO_MAGAZORD	INFO	Fiscal event preparation started	\N	\N	\N	\N	\N	\N	2026-05-18 17:58:44.783
5b55f262-c9ad-44a2-8db8-8ba42b896c89	cc4c9f05-cc54-4a38-bd81-e4998e6cea3d	fiscal_event	56077134-f3a2-4f13-919e-c0ac83d1f48d	fiscal_event_prepare_succeeded	BLING_TO_MAGAZORD	SUCCESS	Fiscal event preparation succeeded	\N	{"ready": true}	\N	\N	\N	\N	2026-05-18 17:58:44.818
927b84ad-6e48-42a4-b6f1-43d77b9de560	cc4c9f05-cc54-4a38-bd81-e4998e6cea3d	fiscal_event	56077134-f3a2-4f13-919e-c0ac83d1f48d	fiscal_event_magazord_dry_run_started	BLING_TO_MAGAZORD	INFO	Fiscal event Magazord dry-run started	\N	\N	\N	\N	\N	\N	2026-05-18 17:59:05.98
efe36fd1-c814-4fed-84be-33a9d8825171	cc4c9f05-cc54-4a38-bd81-e4998e6cea3d	fiscal_event	56077134-f3a2-4f13-919e-c0ac83d1f48d	fiscal_event_magazord_dry_run_succeeded	BLING_TO_MAGAZORD	SUCCESS	Fiscal event Magazord dry-run succeeded	\N	{"ready": true, "blockers": []}	\N	\N	\N	\N	2026-05-18 17:59:05.988
a6abf56c-cdc7-4ce3-85ec-a28f9a445867	cc4c9f05-cc54-4a38-bd81-e4998e6cea3d	fiscal_event	56077134-f3a2-4f13-919e-c0ac83d1f48d	fiscal_event_magazord_sync_started	BLING_TO_MAGAZORD	INFO	Fiscal event Magazord sync started	\N	\N	\N	\N	\N	\N	2026-05-18 17:59:33.796
f1311560-06c6-4e64-bb14-478e4da5e22a	cc4c9f05-cc54-4a38-bd81-e4998e6cea3d	fiscal_event	56077134-f3a2-4f13-919e-c0ac83d1f48d	fiscal_event_magazord_sync_skipped	BLING_TO_MAGAZORD	SUCCESS	Fiscal event already synced to Magazord	\N	\N	\N	\N	\N	\N	2026-05-18 17:59:33.805
b0998058-ede8-4b25-a475-1d27d4254569	72ecc0f2-dfc5-4de1-973d-d4812423145e	INVOICE	bling-inv-runtime-21	sync-invoice-to-magazord_started	INTERNAL	INFO	Operational job sync-invoice-to-magazord started	{"force": false, "accountId": "72ecc0f2-dfc5-4de1-973d-d4812423145e", "blingInvoiceId": "bling-inv-runtime-21"}	\N	\N	\N	\N	\N	2026-05-18 21:03:03.26
0f793178-966e-4167-8afb-a0d7d3c79c47	72ecc0f2-dfc5-4de1-973d-d4812423145e	ORDER	mag-order-runtime-21	sync-order-to-bling_started	INTERNAL	INFO	Operational job sync-order-to-bling started	{"force": false, "accountId": "72ecc0f2-dfc5-4de1-973d-d4812423145e", "magazordOrderId": "mag-order-runtime-21"}	\N	\N	\N	\N	\N	2026-05-18 21:03:03.262
baf97c1e-f97f-487a-902e-57facfd8ce98	72ecc0f2-dfc5-4de1-973d-d4812423145e	invoice	bling-inv-runtime-21	invoice_magazord_sync_started	BLING_TO_MAGAZORD	INFO	Magazord invoice sync started	\N	\N	\N	\N	\N	\N	2026-05-18 21:03:03.278
85032545-3fe8-48f4-86dc-e6af4ba5e6b7	72ecc0f2-dfc5-4de1-973d-d4812423145e	OrderMapping	mag-order-runtime-21	order_bling_sync_failed	MAGAZORD_TO_BLING	ERROR	Order mapping not found	\N	\N	Error	\N	f	\N	2026-05-18 21:03:03.294
37074dfb-3471-48af-8067-2e04043311f8	72ecc0f2-dfc5-4de1-973d-d4812423145e	invoice	bling-inv-runtime-21	invoice_magazord_sync_failed	BLING_TO_MAGAZORD	ERROR	Invoice Magazord sync failed	\N	\N	Error	\N	\N	\N	2026-05-18 21:03:03.297
9a21c294-4cae-44de-81e5-a97bc94f603e	72ecc0f2-dfc5-4de1-973d-d4812423145e	ORDER	mag-order-runtime-21	sync-order-to-bling_failed	INTERNAL	ERROR	Operational job sync-order-to-bling failed	{"force": false, "accountId": "72ecc0f2-dfc5-4de1-973d-d4812423145e", "magazordOrderId": "mag-order-runtime-21"}	\N	ORDER_NOT_FOUND	Order mapping not found	f	\N	2026-05-18 21:03:03.302
416e7d00-f74e-4dec-acac-ce8bfb825050	72ecc0f2-dfc5-4de1-973d-d4812423145e	INVOICE	bling-inv-runtime-21	sync-invoice-to-magazord_failed	INTERNAL	ERROR	Operational job sync-invoice-to-magazord failed	{"force": false, "accountId": "72ecc0f2-dfc5-4de1-973d-d4812423145e", "blingInvoiceId": "bling-inv-runtime-21"}	\N	INVOICE_NOT_FOUND	Invoice not found	f	\N	2026-05-18 21:03:03.306
0e1d40dc-3c62-4844-83f5-a4690436572d	72ecc0f2-dfc5-4de1-973d-d4812423145e	FISCAL_EVENT	cancel-runtime-21	sync-fiscal-event-to-magazord_started	INTERNAL	INFO	Operational job sync-fiscal-event-to-magazord started	{"force": false, "accountId": "72ecc0f2-dfc5-4de1-973d-d4812423145e", "cancellationEventId": "cancel-runtime-21"}	\N	\N	\N	\N	\N	2026-05-18 21:03:03.46
2367923d-60c3-4183-b96c-28f936423cfe	72ecc0f2-dfc5-4de1-973d-d4812423145e	fiscal_event	cancel-runtime-21	fiscal_event_magazord_sync_started	BLING_TO_MAGAZORD	INFO	Fiscal event Magazord sync started	\N	\N	\N	\N	\N	\N	2026-05-18 21:03:03.467
cb9f5752-0a19-45fa-b1a1-d26ecd7b7e66	72ecc0f2-dfc5-4de1-973d-d4812423145e	fiscal_event	cancel-runtime-21	fiscal_event_magazord_sync_failed	BLING_TO_MAGAZORD	ERROR	Fiscal event Magazord sync failed	\N	\N	Error	\N	\N	\N	2026-05-18 21:03:03.483
6981c70e-a659-44e8-899a-aaebf3e3a236	72ecc0f2-dfc5-4de1-973d-d4812423145e	FISCAL_EVENT	cancel-runtime-21	sync-fiscal-event-to-magazord_failed	INTERNAL	ERROR	Operational job sync-fiscal-event-to-magazord failed	{"force": false, "accountId": "72ecc0f2-dfc5-4de1-973d-d4812423145e", "cancellationEventId": "cancel-runtime-21"}	\N	FISCAL_EVENT_NOT_FOUND	Fiscal event not found	f	\N	2026-05-18 21:03:03.488
00e04f3b-1621-49db-bc4c-b97fa2e8273f	72ecc0f2-dfc5-4de1-973d-d4812423145e	POLLING_CURSOR	e1453f41-5e24-4fdf-a8f6-30ca19a8d73e	bling_invoice_polling_cursor_reset	INTERNAL	INFO	Bling invoice polling cursor reset manually	{"reason": "runtime validation"}	\N	\N	\N	\N	\N	2026-05-19 00:11:05.346
207b087c-099c-4f5f-8330-a83f2519d481	72ecc0f2-dfc5-4de1-973d-d4812423145e	OrderMapping	mag-order-1	order_bling_dry_run_started	MAGAZORD_TO_BLING	INFO	Order Bling dry-run started	{"options": {}, "magazordOrderId": "mag-order-1"}	\N	\N	\N	\N	\N	2026-05-19 01:30:45.392
2b5901f8-baca-4bbf-8392-8848022eb313	72ecc0f2-dfc5-4de1-973d-d4812423145e	OrderMapping	2f4b0ccd-fde4-44ce-849b-f704db75f5f9	order_bling_dry_run_succeeded	MAGAZORD_TO_BLING	SUCCESS	Order Bling dry-run succeeded	\N	{"ready": true, "blockers": []}	\N	\N	\N	\N	2026-05-19 01:30:45.449
aa81fbea-87ae-4263-91d6-2a85e1e3a142	72ecc0f2-dfc5-4de1-973d-d4812423145e	OrderMapping	mag-order-1	order_bling_dry_run_started	MAGAZORD_TO_BLING	INFO	Order Bling dry-run started	{"options": {}, "magazordOrderId": "mag-order-1"}	\N	\N	\N	\N	\N	2026-05-19 01:31:09.163
67028ae4-c422-45b9-8a0d-ce0cbb4ac26f	72ecc0f2-dfc5-4de1-973d-d4812423145e	OrderMapping	2f4b0ccd-fde4-44ce-849b-f704db75f5f9	order_bling_dry_run_succeeded	MAGAZORD_TO_BLING	SUCCESS	Order Bling dry-run succeeded	\N	{"ready": true, "blockers": []}	\N	\N	\N	\N	2026-05-19 01:31:09.179
aebcf3cb-c27f-4c9b-9c76-c32adba19ba7	cc4c9f05-cc54-4a38-bd81-e4998e6cea3d	ORDER	reconciliation-runtime-mag-order-1	sync-order-to-bling_started	INTERNAL	INFO	Operational job sync-order-to-bling started	{"force": false, "accountId": "cc4c9f05-cc54-4a38-bd81-e4998e6cea3d", "magazordOrderId": "reconciliation-runtime-mag-order-1"}	\N	\N	\N	\N	\N	2026-05-19 09:59:01.977
a647eca7-9115-4284-bc00-daf40b36f974	cc4c9f05-cc54-4a38-bd81-e4998e6cea3d	OrderMapping	reconciliation-runtime-mag-order-1	order_bling_sync_failed	MAGAZORD_TO_BLING	ERROR	Order is not ready for Bling sync	\N	\N	Error	\N	f	\N	2026-05-19 09:59:02.008
00311e48-f4c8-42e1-9cba-f9cbfd41bc90	cc4c9f05-cc54-4a38-bd81-e4998e6cea3d	ORDER	reconciliation-runtime-mag-order-1	sync-order-to-bling_failed	INTERNAL	ERROR	Operational job sync-order-to-bling failed	{"force": false, "accountId": "cc4c9f05-cc54-4a38-bd81-e4998e6cea3d", "magazordOrderId": "reconciliation-runtime-mag-order-1"}	\N	ORDER_BLING_SYNC_NOT_READY	Order is not ready for Bling sync	f	\N	2026-05-19 09:59:02.014
19acca27-3f35-440d-8fc7-5c89337a319e	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	\N	magazord_order_preparation_started	MAGAZORD_TO_BLING	INFO	Magazord order preparation started	\N	\N	\N	\N	\N	\N	2026-05-21 10:48:49.693
f8c6eaab-8dbe-4ffe-8560-9e97d3935637	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	2401028	magazord_order_preparation_succeeded	MAGAZORD_TO_BLING	SUCCESS	Magazord order preparation succeeded	\N	{"errors": [], "status": "UNKNOWN", "warnings": ["ADDRESS_STATE_INVALID_OR_MISSING", "ORDER_TOTAL_DIVERGENCE expected=204.9 actual=226.07", "CUSTOMER_DOCUMENT_MISSING", "PAYMENT_NOT_PREPARED_IN_MAPPING"], "itemCount": 3, "sourceHash": "2ec008e3004f2b506fd4f3472b903cb31e98b34fe62b51715728c5dfc06ac80c", "orderNumber": "473", "orderMappingId": "3eecad17-01df-405c-903e-399bd902e0ae", "magazordOrderId": "2401028", "unresolvedItemCount": 0, "readyForBlingOrderSync": true}	\N	\N	\N	\N	2026-05-21 10:48:49.78
e0d4b0df-aac6-4c80-b073-667e20d462fb	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	RealPilot	b24a7981-e6bd-468b-9501-fdb247c60c3e	real_pilot_created	INTERNAL	INFO	Pilot run created	\N	\N	\N	\N	\N	\N	2026-05-21 10:48:49.817
762461a3-db7c-42e3-b71a-80f13cc24597	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	\N	magazord_order_preparation_started	MAGAZORD_TO_BLING	INFO	Magazord order preparation started	\N	\N	\N	\N	\N	\N	2026-05-21 12:06:19.375
8c4850b2-bf00-466a-a17d-4841588581ac	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	0012605146661	magazord_order_preparation_succeeded	MAGAZORD_TO_BLING	SUCCESS	Magazord order preparation succeeded	\N	{"errors": [], "status": "UNKNOWN", "warnings": ["ADDRESS_STATE_INVALID_OR_MISSING", "ORDER_TOTAL_DIVERGENCE expected=204.9 actual=226.07", "CUSTOMER_DOCUMENT_MISSING", "PAYMENT_NOT_PREPARED_IN_MAPPING"], "itemCount": 3, "sourceHash": "90949f3ea3a32b703a3fdb03d3e0aa937ac1c8ba95c4173b427ac0bf56fefc1c", "orderNumber": "473", "orderMappingId": "1babc270-c211-4279-b58b-c2b1adaff83a", "magazordOrderId": "0012605146661", "unresolvedItemCount": 0, "readyForBlingOrderSync": true}	\N	\N	\N	\N	2026-05-21 12:06:19.475
c752c919-4d35-4c47-aa0f-90f1cc603b9d	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	RealPilot	cddc5388-3d67-4898-815c-4e29122d7cbd	real_pilot_created	INTERNAL	INFO	Pilot run created	\N	\N	\N	\N	\N	\N	2026-05-21 12:06:19.516
ada4355a-1b30-4d18-8057-ce31b4721d1e	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	0012605146661	order_bling_dry_run_started	MAGAZORD_TO_BLING	INFO	Order Bling dry-run started	{"options": {"force": false}, "magazordOrderId": "0012605146661"}	\N	\N	\N	\N	\N	2026-05-21 12:06:19.546
ae77c651-e45d-4ef8-803c-e041ea5da883	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	1babc270-c211-4279-b58b-c2b1adaff83a	order_bling_dry_run_succeeded	MAGAZORD_TO_BLING	SUCCESS	Order Bling dry-run succeeded	\N	{"ready": true, "blockers": []}	\N	\N	\N	\N	2026-05-21 12:06:19.561
5ca0411f-87f1-403f-bf08-664f6c8d866b	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	RealPilot	aba97ad6-238e-4273-b8c3-6d4d1504fb49	real_pilot_created	INTERNAL	INFO	Pilot run created	\N	\N	\N	\N	\N	\N	2026-05-21 20:23:57.53
16e13642-a617-467d-9a9b-3529ab46a63d	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	RealControlled	aba97ad6-238e-4273-b8c3-6d4d1504fb49	real_controlled_promoted	INTERNAL	INFO	Derived REAL_CONTROLLED PilotRun created; no real step executed.	\N	\N	\N	\N	\N	\N	2026-05-21 20:23:57.542
7846bf3f-991c-48ce-9298-2a2b39e02f33	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	RealPilot	45cbbffe-490c-48e8-bc82-92788f362b81	real_pilot_created	INTERNAL	INFO	Pilot run created	\N	\N	\N	\N	\N	\N	2026-05-21 22:14:00.286
c3ae03a9-523a-414d-beac-4dd424ae2356	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	RealControlled	45cbbffe-490c-48e8-bc82-92788f362b81	real_controlled_promoted	INTERNAL	INFO	Derived REAL_CONTROLLED PilotRun created; no real step executed.	\N	\N	\N	\N	\N	\N	2026-05-21 22:14:00.299
e95a9eba-9978-4899-b9e4-8b6ef239a221	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	0012605146661	order_bling_dry_run_started	MAGAZORD_TO_BLING	INFO	Order Bling dry-run started	{"options": {"force": false}, "magazordOrderId": "0012605146661"}	\N	\N	\N	\N	\N	2026-05-21 23:03:20.679
799b92c0-ac1d-4ab6-ad82-efed60eaaca7	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	1babc270-c211-4279-b58b-c2b1adaff83a	order_bling_dry_run_succeeded	MAGAZORD_TO_BLING	SUCCESS	Order Bling dry-run succeeded	\N	{"ready": true, "blockers": []}	\N	\N	\N	\N	2026-05-21 23:03:20.704
fcf2cca1-d16d-4094-b539-82bb0f4171b6	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	0012605146661	order_bling_dry_run_started	MAGAZORD_TO_BLING	INFO	Order Bling dry-run started	{"options": {"force": false}, "magazordOrderId": "0012605146661"}	\N	\N	\N	\N	\N	2026-05-22 02:54:34.291
43e317f1-3bdb-4722-993f-48b3e038a9e2	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	1babc270-c211-4279-b58b-c2b1adaff83a	order_bling_dry_run_succeeded	MAGAZORD_TO_BLING	SUCCESS	Order Bling dry-run succeeded	\N	{"ready": true, "blockers": []}	\N	\N	\N	\N	2026-05-22 02:54:34.32
821d0e91-7594-4d62-8a33-8cbbfb9880ae	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	1babc270-c211-4279-b58b-c2b1adaff83a	order_bling_sync_started	MAGAZORD_TO_BLING	INFO	Order Bling sync started	{"magazordOrderId": "0012605146661"}	\N	\N	\N	\N	\N	2026-05-22 02:54:34.339
a9ec39d0-e23e-48e0-a42a-19107946b2bf	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	0012605146661	order_bling_sync_failed	MAGAZORD_TO_BLING	ERROR	[\n  {\n    "code": "invalid_union",\n    "errors": [\n      [\n        {\n          "expected": "string",\n          "code": "invalid_type",\n          "path": [],\n          "message": "Invalid input: expected string, received object"\n        }\n      ],\n      [\n        {\n          "expected": "number",\n          "code": "invalid_type",\n          "path": [],\n          "message": "Invalid input: expected number, received object"\n        }\n      ]\n    ],\n    "path": [\n      "situacao"\n    ],\n    "message": "Invalid input"\n  }\n]	\N	\N	ZodError	\N	f	\N	2026-05-22 02:54:55.416
ef4736fe-5fcf-47e6-ac16-0bd10c502ea2	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	0012605146661	order_bling_dry_run_started	MAGAZORD_TO_BLING	INFO	Order Bling dry-run started	{"options": {"force": false}, "magazordOrderId": "0012605146661"}	\N	\N	\N	\N	\N	2026-05-22 02:54:55.928
c9c03020-9715-497b-bc0f-20eb6dbd657d	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	1babc270-c211-4279-b58b-c2b1adaff83a	order_bling_dry_run_succeeded	MAGAZORD_TO_BLING	SUCCESS	Order Bling dry-run succeeded	\N	{"ready": true, "blockers": []}	\N	\N	\N	\N	2026-05-22 02:54:55.945
aa1619e3-763a-408e-ac4c-8b96b6b4f66e	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	1babc270-c211-4279-b58b-c2b1adaff83a	order_bling_sync_started	MAGAZORD_TO_BLING	INFO	Order Bling sync started	{"magazordOrderId": "0012605146661"}	\N	\N	\N	\N	\N	2026-05-22 02:54:55.962
4475e428-4228-44a6-b794-0fd7b0fa8a22	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	0012605146661	order_bling_dry_run_started	MAGAZORD_TO_BLING	INFO	Order Bling dry-run started	{"options": {"force": false}, "magazordOrderId": "0012605146661"}	\N	\N	\N	\N	\N	2026-05-22 02:55:02.929
53cea394-36f0-400b-b55d-4aaff02c11b1	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	1babc270-c211-4279-b58b-c2b1adaff83a	order_bling_dry_run_succeeded	MAGAZORD_TO_BLING	SUCCESS	Order Bling dry-run succeeded	\N	{"ready": true, "blockers": []}	\N	\N	\N	\N	2026-05-22 02:55:02.943
7387d6fa-eafc-4e31-85ce-dba31e54b8a6	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	1babc270-c211-4279-b58b-c2b1adaff83a	order_bling_sync_started	MAGAZORD_TO_BLING	INFO	Order Bling sync started	{"magazordOrderId": "0012605146661"}	\N	\N	\N	\N	\N	2026-05-22 02:55:02.956
0e941723-6a04-4c43-a6dd-1ff20c0dcff1	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	0012605146661	order_bling_sync_failed	MAGAZORD_TO_BLING	ERROR	[\n  {\n    "code": "invalid_union",\n    "errors": [\n      [\n        {\n          "expected": "string",\n          "code": "invalid_type",\n          "path": [],\n          "message": "Invalid input: expected string, received object"\n        }\n      ],\n      [\n        {\n          "expected": "number",\n          "code": "invalid_type",\n          "path": [],\n          "message": "Invalid input: expected number, received object"\n        }\n      ]\n    ],\n    "path": [\n      "situacao"\n    ],\n    "message": "Invalid input"\n  }\n]	\N	\N	ZodError	\N	f	\N	2026-05-22 02:55:03.438
93e775e6-966a-4308-ace4-66e708aea8c0	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	0012605146661	order_bling_sync_failed	MAGAZORD_TO_BLING	ERROR	[\n  {\n    "code": "invalid_union",\n    "errors": [\n      [\n        {\n          "expected": "string",\n          "code": "invalid_type",\n          "path": [],\n          "message": "Invalid input: expected string, received object"\n        }\n      ],\n      [\n        {\n          "expected": "number",\n          "code": "invalid_type",\n          "path": [],\n          "message": "Invalid input: expected number, received object"\n        }\n      ]\n    ],\n    "path": [\n      "situacao"\n    ],\n    "message": "Invalid input"\n  }\n]	\N	\N	ZodError	\N	f	\N	2026-05-22 02:55:15.883
04a29c0a-ee38-43fa-ba7a-26e9064f5ba8	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	0012605146661	order_bling_dry_run_started	MAGAZORD_TO_BLING	INFO	Order Bling dry-run started	{"options": {"force": false}, "magazordOrderId": "0012605146661"}	\N	\N	\N	\N	\N	2026-05-22 12:22:37.138
c24b379b-b053-4245-a473-8daec4f6e318	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	1babc270-c211-4279-b58b-c2b1adaff83a	order_bling_dry_run_succeeded	MAGAZORD_TO_BLING	SUCCESS	Order Bling dry-run succeeded	\N	{"ready": true, "blockers": []}	\N	\N	\N	\N	2026-05-22 12:22:37.164
42386c2c-f99e-45f2-8187-b545a3374975	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	1babc270-c211-4279-b58b-c2b1adaff83a	order_bling_sync_started	MAGAZORD_TO_BLING	INFO	Order Bling sync started	{"magazordOrderId": "0012605146661"}	\N	\N	\N	\N	\N	2026-05-22 12:22:37.188
489d9796-a70e-497c-9765-416459974271	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	0012605146661	order_bling_sync_failed	MAGAZORD_TO_BLING	ERROR	[\n  {\n    "code": "invalid_union",\n    "errors": [\n      [\n        {\n          "expected": "string",\n          "code": "invalid_type",\n          "path": [],\n          "message": "Invalid input: expected string, received object"\n        }\n      ],\n      [\n        {\n          "expected": "number",\n          "code": "invalid_type",\n          "path": [],\n          "message": "Invalid input: expected number, received object"\n        }\n      ]\n    ],\n    "path": [\n      "situacao"\n    ],\n    "message": "Invalid input"\n  }\n]	\N	\N	ZodError	\N	f	\N	2026-05-22 12:22:38.529
d89885c6-0228-477a-947b-bdc41f8656c8	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	0012605146661	order_bling_dry_run_started	MAGAZORD_TO_BLING	INFO	Order Bling dry-run started	{"options": {"force": false}, "magazordOrderId": "0012605146661"}	\N	\N	\N	\N	\N	2026-05-22 13:36:24.498
793640c3-5f98-46be-9f42-2f1ee6f990d2	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	1babc270-c211-4279-b58b-c2b1adaff83a	order_bling_dry_run_succeeded	MAGAZORD_TO_BLING	SUCCESS	Order Bling dry-run succeeded	\N	{"ready": true, "blockers": []}	\N	\N	\N	\N	2026-05-22 13:36:24.522
4f3cdd8f-0c25-475e-8f78-3cbf8f715799	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	1babc270-c211-4279-b58b-c2b1adaff83a	order_bling_sync_started	MAGAZORD_TO_BLING	INFO	Order Bling sync started	{"magazordOrderId": "0012605146661"}	\N	\N	\N	\N	\N	2026-05-22 13:36:24.539
cfcee7ae-ac2c-4aaa-b2d8-152f80db9912	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	1babc270-c211-4279-b58b-c2b1adaff83a	order_bling_sync_succeeded	MAGAZORD_TO_BLING	SUCCESS	Order synchronized to Bling	{"payload": {"data": "2026-05-22", "itens": [{"valor": 70, "codigo": "57078117-25-MARI", "desconto": 0, "descricao": "Tênis Cano Alto Velcro Infantil Marinho - Cauã - 25", "quantidade": 1}, {"valor": 55, "codigo": "57104002-25-PRET", "desconto": 0, "descricao": "Tênis Calce Fácil Velcro Infantil Preto - Cauã - 25", "quantidade": 1}, {"valor": 79.9, "codigo": "60026155-25-AZUL", "desconto": 0, "descricao": "Tênis Led Cano Alto Infantil Azul - Cauã - 25", "quantidade": 1}], "contato": {"nome": "Cliente sem nome", "tipoPessoa": "E"}, "parcelas": [], "numeroLoja": "MAGAZORD-0012605146661", "totalVenda": 226.07, "transporte": {"frete": 0}, "observacoes": "Pedido Magazord: 0012605146661", "totalProdutos": 204.9, "enderecoEntrega": {"uf": "NA", "cep": "00000000", "pais": "BR", "numero": "S/N", "endereco": "Endereco nao informado", "municipio": "Cidade nao informada"}}, "magazordOrderId": "0012605146661"}	{"action": "SKIPPED", "blingOrderId": "25880738694"}	\N	\N	\N	\N	2026-05-22 13:36:25.579
87d9b6c1-1cb7-40b6-b80f-d30e49b0a501	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	BlingHomologation	0012605146661	bling_real_order_sync_succeeded	MAGAZORD_TO_BLING	SUCCESS	Controlled real Bling order sync completed	{"force": false, "magazordOrderId": "0012605146661"}	{"ready": true, "action": "SKIPPED", "status": "SYNCED", "blockers": [], "warnings": ["CUSTOMER_DOCUMENT_MISSING", "PAYMENT_NOT_PREPARED_IN_MAPPING"], "durationMs": 1061, "orderNumber": "473", "blingOrderId": "25880738694", "orderMappingId": "1babc270-c211-4279-b58b-c2b1adaff83a", "magazordOrderId": "0012605146661"}	\N	\N	\N	\N	2026-05-22 13:36:25.586
4ba70172-137f-43f7-b085-86f989bc71b7	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	RealControlled	45cbbffe-490c-48e8-bc82-92788f362b81	real_controlled_step_executed	INTERNAL	INFO	Real controlled step REAL_SYNC_ORDER_TO_BLING executed.	\N	\N	\N	\N	\N	\N	2026-05-22 13:36:25.596
97c5ed41-71c1-4318-ab53-1bab07108e65	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	RealOrderPilot	0012605146661	real_order_pilot_execute_real_bling	MAGAZORD_TO_BLING	INFO	Real order pilot delegated one order real execution.	\N	\N	\N	\N	\N	\N	2026-05-22 13:36:25.599
1f491365-da32-461e-ab3f-efb92b86c309	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	0012605146661	order_bling_dry_run_started	MAGAZORD_TO_BLING	INFO	Order Bling dry-run started	{"options": {"force": false}, "magazordOrderId": "0012605146661"}	\N	\N	\N	\N	\N	2026-05-22 16:43:09.062
b04997cd-6ec4-4902-b011-f5e23aa55df2	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	1babc270-c211-4279-b58b-c2b1adaff83a	order_bling_dry_run_succeeded	MAGAZORD_TO_BLING	SUCCESS	Order Bling dry-run succeeded	\N	{"ready": true, "blockers": []}	\N	\N	\N	\N	2026-05-22 16:43:09.088
db63fd91-f013-469f-b4cb-756bc5452f43	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	1babc270-c211-4279-b58b-c2b1adaff83a	order_bling_sync_started	MAGAZORD_TO_BLING	INFO	Order Bling sync started	{"magazordOrderId": "0012605146661"}	\N	\N	\N	\N	\N	2026-05-22 16:43:09.107
109bd51a-318f-4c92-aca2-d4753d0f8aed	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	0012605146661	order_bling_sync_failed	MAGAZORD_TO_BLING	ERROR	Bling order validation failed	\N	\N	Error	\N	f	\N	2026-05-22 16:43:10.921
acebd43e-11f4-4193-a282-eeb91a989b02	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	0012605146661	order_bling_dry_run_started	MAGAZORD_TO_BLING	INFO	Order Bling dry-run started	{"options": {"force": true}, "magazordOrderId": "0012605146661"}	\N	\N	\N	\N	\N	2026-05-22 16:53:06.395
9216795c-a545-4a32-97c4-b8f0742606ec	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	1babc270-c211-4279-b58b-c2b1adaff83a	order_bling_dry_run_succeeded	MAGAZORD_TO_BLING	SUCCESS	Order Bling dry-run succeeded	\N	{"ready": true, "blockers": []}	\N	\N	\N	\N	2026-05-22 16:53:06.41
f2248b64-3521-4469-9780-70add25ba9ec	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	0012605146661	order_bling_dry_run_started	MAGAZORD_TO_BLING	INFO	Order Bling dry-run started	{"options": {"force": false}, "magazordOrderId": "0012605146661"}	\N	\N	\N	\N	\N	2026-05-25 12:42:32.58
68863cbc-ed4d-409e-b9a9-ab6222153c85	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	1babc270-c211-4279-b58b-c2b1adaff83a	order_bling_dry_run_succeeded	MAGAZORD_TO_BLING	SUCCESS	Order Bling dry-run succeeded	\N	{"ready": true, "blockers": []}	\N	\N	\N	\N	2026-05-25 12:42:32.593
8b278753-688f-473b-8565-b3763b63f032	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	1babc270-c211-4279-b58b-c2b1adaff83a	order_bling_sync_started	MAGAZORD_TO_BLING	INFO	Order Bling sync started	{"magazordOrderId": "0012605146661"}	\N	\N	\N	\N	\N	2026-05-25 12:42:32.609
56476402-a405-4d83-a032-1463094a5c9d	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	0012605146661	order_bling_sync_failed	MAGAZORD_TO_BLING	ERROR	Bling order validation failed	\N	\N	Error	\N	f	\N	2026-05-25 12:42:35.063
5e6892c8-5831-44bf-8b1c-8a1e1f7bc867	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	0012605146661	order_bling_dry_run_started	MAGAZORD_TO_BLING	INFO	Order Bling dry-run started	{"options": {"force": false}, "magazordOrderId": "0012605146661"}	\N	\N	\N	\N	\N	2026-05-25 13:09:17.414
86402415-067d-477b-94c5-e5f6672ed2ae	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	1babc270-c211-4279-b58b-c2b1adaff83a	order_bling_dry_run_succeeded	MAGAZORD_TO_BLING	SUCCESS	Order Bling dry-run succeeded	\N	{"ready": true, "blockers": []}	\N	\N	\N	\N	2026-05-25 13:09:17.429
85b0c261-3b0b-4502-b4ab-b72c2f7876e2	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	1babc270-c211-4279-b58b-c2b1adaff83a	order_bling_sync_started	MAGAZORD_TO_BLING	INFO	Order Bling sync started	{"magazordOrderId": "0012605146661"}	\N	\N	\N	\N	\N	2026-05-25 13:09:17.449
38d4af77-ba8c-4cd8-b7b7-4f0fc3697358	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	0012605146661	order_bling_sync_failed	MAGAZORD_TO_BLING	ERROR	Bling order validation failed	\N	\N	Error	\N	f	\N	2026-05-25 13:09:19.416
c6f4deb2-ea97-437f-aa80-aabc1660ec5d	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	0012605146661	order_bling_dry_run_started	MAGAZORD_TO_BLING	INFO	Order Bling dry-run started	{"options": {"force": false}, "magazordOrderId": "0012605146661"}	\N	\N	\N	\N	\N	2026-05-25 14:13:15.372
3414db27-722a-4381-9c6e-aaa4d30aa651	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	1babc270-c211-4279-b58b-c2b1adaff83a	order_bling_dry_run_succeeded	MAGAZORD_TO_BLING	SUCCESS	Order Bling dry-run succeeded	\N	{"ready": true, "blockers": []}	\N	\N	\N	\N	2026-05-25 14:13:15.386
26c55473-5f2c-469a-8801-db40cff8a2e2	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	1babc270-c211-4279-b58b-c2b1adaff83a	order_bling_sync_started	MAGAZORD_TO_BLING	INFO	Order Bling sync started	{"magazordOrderId": "0012605146661"}	\N	\N	\N	\N	\N	2026-05-25 14:13:15.404
46cc0ecd-e00d-463f-9aa3-62da56751935	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	0012605146661	order_bling_sync_failed	MAGAZORD_TO_BLING	ERROR	Bling order validation failed	\N	\N	Error	\N	f	\N	2026-05-25 14:13:17.252
fe90aa60-6d3d-4f9a-87d6-797eeef7d761	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	BlingContact	doc:076***64	REAL_ORDER_PILOT_CONTACT_CREATED	MAGAZORD_TO_BLING	SUCCESS	Controlled Bling contact creation completed	{"ie": "", "nome": "Keli dias da costa", "pais": {"nome": "Brasil"}, "tipo": "F", "email": "kellydiasss21@gmail.com", "endereco": {"geral": {"uf": "SP", "cep": "09791100", "bairro": "Ferrazópolis", "numero": "S/N", "endereco": "Avenida Visconde de Cairú", "municipio": "São Bernardo do Campo", "complemento": "Casa 1"}, "cobranca": "[CIRCULAR]"}, "situacao": "A", "indicadorIe": 9, "numeroDocumento": "07685079364"}	{"action": "CREATED", "blingContactId": "18159681409", "foundBeforeCreate": false}	\N	\N	\N	\N	2026-05-25 19:14:51.759
b1b2d620-4b33-4733-99c3-2c059be84a7b	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	0012605146661	order_bling_dry_run_started	MAGAZORD_TO_BLING	INFO	Order Bling dry-run started	{"options": {"force": false}, "magazordOrderId": "0012605146661"}	\N	\N	\N	\N	\N	2026-05-25 19:19:21.172
74226984-8319-433c-9bba-bc0f7dd7c9fb	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	1babc270-c211-4279-b58b-c2b1adaff83a	order_bling_dry_run_succeeded	MAGAZORD_TO_BLING	SUCCESS	Order Bling dry-run succeeded	\N	{"ready": true, "blockers": []}	\N	\N	\N	\N	2026-05-25 19:19:21.189
90812284-a10d-453c-8645-4bd111b013ae	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	1babc270-c211-4279-b58b-c2b1adaff83a	order_bling_sync_started	MAGAZORD_TO_BLING	INFO	Order Bling sync started	{"magazordOrderId": "0012605146661"}	\N	\N	\N	\N	\N	2026-05-25 19:19:22.07
61a7e6f0-935e-4f9e-ae1e-7f1dc2e9f0d6	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	OrderMapping	0012605146661	order_bling_sync_failed	MAGAZORD_TO_BLING	ERROR	[\n  {\n    "code": "invalid_union",\n    "errors": [\n      [\n        {\n          "expected": "string",\n          "code": "invalid_type",\n          "path": [],\n          "message": "Invalid input: expected string, received undefined"\n        }\n      ],\n      [\n        {\n          "expected": "number",\n          "code": "invalid_type",\n          "path": [],\n          "message": "Invalid input: expected number, received undefined"\n        }\n      ]\n    ],\n    "path": [\n      "id"\n    ],\n    "message": "Invalid input"\n  }\n]	\N	\N	ZodError	\N	f	\N	2026-05-25 19:19:23.443
644fa58e-b845-4ca5-bd97-6cb2a5f12d32	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	CAME_STOCK_MOVEMENT	CAME_STOCK_MOVEMENT:dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:16654503584:vestido-gatinho-fluflu-cinza-04:251:1:1:1	EXECUTE_REAL_CONTROLLED	BLING_TO_MAGAZORD	ERROR	Provider result is uncertain after stock movement POST attempt.	{"tipo": 1, "produto": "vestido-gatinho-fluflu-cinza-04", "deposito": 251, "observacao": "Dry-run pacote piloto CAME KIDS deposito 251 - sem escrita real", "quantidade": 1, "numeroSerie": [], "tipoOperacao": 1, "valorMovimento": 0, "origemMovimento": 1, "dataHoraMovimento": "2026-05-27T11:26:07.715Z"}	{"code": "MAGAZORD_STOCK_MOVEMENT_PROVIDER_UNCERTAIN_RESULT", "message": "Provider result is uncertain after stock movement POST attempt.", "retryable": true, "nextRecommendedAction": "Nao repetir automaticamente. Verificar manualmente no painel Magazord antes de qualquer retry."}	MAGAZORD_STOCK_MOVEMENT_PROVIDER_UNCERTAIN_RESULT	\N	t	\N	2026-05-27 11:26:07.771
f4785f6f-3305-40c6-a79e-56c4858fb474	dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66	CAME_PRODUCT_CREATE	CAME_PRODUCT_CREATE:dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:16654503584:vestido-gatinho-fluflu-cinza-04:18:154	EXECUTE_REAL_CONTROLLED	BLING_TO_MAGAZORD	ERROR	Provider result is uncertain after CAME product creation POST attempt.	{"nome": "Vestido Infantil Blogueira Gatinhos Verão Confortável Bonito", "ativo": true, "preco": 26.05, "codigo": "vestido-gatinho-fluflu-cinza-04", "marcaId": "154", "categoriaId": "18", "descricaoCurta": ""}	{"code": "MAGAZORD_PRODUCT_CREATE_PROVIDER_UNCERTAIN_RESULT", "message": "Provider result is uncertain after CAME product creation POST attempt.", "retryable": true, "nextRecommendedAction": "Nao repetir automaticamente. Verificar manualmente no painel Magazord antes de qualquer retry."}	MAGAZORD_PRODUCT_CREATE_PROVIDER_UNCERTAIN_RESULT	\N	t	\N	2026-05-27 17:29:04.092
\.


--
-- Data for Name: SystemEvent; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."SystemEvent" (id, type, message, metadata, "createdAt") FROM stdin;
9bb6d945-7ed3-4a9f-85e6-75dac1d833c4	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/system-info", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-19T01:53:55.037Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 01:53:55.039
370fb7d6-5c1d-4539-accb-64ab439ba11a	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/system-info", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-19T01:53:55.095Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 01:53:55.096
9f9be95e-16b3-4ee1-b7b5-c41364131d14	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/security/auth-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-19T01:53:55.147Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 01:53:55.149
174ca646-4b5e-400c-95d1-73b3fd24ad93	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/system-info", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-19T13:18:13.843Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 13:18:13.853
87336b9c-239e-4672-9abb-aab0d9521e4c	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/security/auth-status", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-19T13:18:50.401Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 13:18:50.402
4b8df182-bf58-4cd7-b418-2ae93ec1478f	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/integration-accounts", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-19T13:23:58.185Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 13:23:58.186
5949664d-1b01-4890-859a-54a6f915cf06	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/bling/auth/9b1adc48-5089-4527-a304-979f135933e8/authorize-url", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-19T13:27:35.517Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 13:27:35.518
450b083d-7e68-44ca-a072-3af020f67df5	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/bling/auth/9b1adc48-5089-4527-a304-979f135933e8/authorize-url", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-19T13:27:45.579Z", "userAgentHash": "2efe31d10f76c485332c7bf4dba8fe8272eb4cb7f5e35d544dc126eb3bf993be"}	2026-05-19 13:27:45.58
e7914373-eb61-4aac-9b1f-5dcf4b583919	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/integration-accounts", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "POST", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-19T13:29:04.595Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 13:29:04.596
c64d661c-f881-48cb-9e90-78d575c40c2e	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/integration-accounts", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-19T13:46:04.347Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 13:46:04.349
8b1b6f8a-9ba7-45a3-9cab-f238b613a179	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/bling/auth/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/authorize-url", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-19T13:46:51.678Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 13:46:51.679
1a8d645c-a430-4df2-aa7b-ecdb30293348	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/bling/auth/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/authorize-url", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-19T13:49:04.979Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 13:49:04.986
d1d894ef-f6f2-4fc8-a355-ccfa621d2edf	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/bling/auth/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/authorize-url", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-19T13:49:38.655Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 13:49:38.656
df44d514-0ef2-4dc9-bd32-05a9b812371b	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/bling/auth/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/authorize-url", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-19T13:51:38.951Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 13:51:38.954
5a48e6be-b0ea-4f49-a3d0-7d8d998236e9	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/bling/auth/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/authorize-url", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-19T13:51:51.234Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 13:51:51.235
214775b3-efc7-4a80-bc62-dc5322c84c8e	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/bling/auth/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/authorize-url", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-19T13:52:00.924Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 13:52:00.925
aa41b8f8-a59c-4ff6-9c38-7c7ece74be13	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/bling/auth/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/authorize-url", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-19T13:52:07.051Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 13:52:07.052
9c5c3386-2752-4603-9492-2666f89b4f77	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/bling/auth/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/authorize-url", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-19T13:52:12.351Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 13:52:12.352
17a46a28-ad96-4f58-bb8a-911ed55cea2d	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/bling/auth/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/authorize-url", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-19T13:52:53.603Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 13:52:53.604
26fa9021-b12b-463a-ba2a-14a22457a007	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/bling/auth/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/authorize-url", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-19T13:57:17.419Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 13:57:17.424
8e568aa3-68d0-40c0-be3f-443dd2715a71	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/bling/auth/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/status", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-19T13:58:46.731Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 13:58:46.732
ba54bf10-b3cc-4722-8c06-bf121753e2ce	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/bling/auth/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/status", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-19T14:01:13.576Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 14:01:13.578
5a7d1c0f-be01-4938-a731-c5939914cb2f	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/bling/auth/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/status", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-19T14:06:45.953Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 14:06:45.96
08bca4a4-bbaf-4a50-a2bd-6d8bef3666a3	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/bling/auth/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/authorize-url", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-19T14:07:27.653Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 14:07:27.654
e206701c-5a08-4ff3-b881-34ccb9ccbe96	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/bling/auth/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/status", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-19T14:10:17.777Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 14:10:17.778
2e55a8b9-878a-4de0-a222-713738a1affe	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/production-readiness/status", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-19T14:11:02.308Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 14:11:02.309
0bb7e976-840a-463f-a4f4-35a6d1fc5e52	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/observability/accounts/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/status", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-19T14:11:15.920Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 14:11:15.921
2dd9fe74-9dcd-4a79-aa2c-c34fd2b171d3	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/bling/homologation/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/status", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-19T14:11:22.348Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 14:11:22.349
fae99704-1ec6-4d7e-8cea-13d9e80b5e54	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/security/auth-status", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-19T18:45:03.210Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 18:45:03.214
bfe1d557-e0a3-40ef-9290-498a43fa6408	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/integration-accounts/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "PATCH", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-19T18:56:45.082Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 18:56:45.083
d7686ae4-0ce8-4e09-b1aa-d04d5ddd09b1	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/magazord/auth/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/status", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-19T18:56:52.587Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 18:56:52.589
c0519c30-e7cf-4e29-9b84-fe912decd160	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/magazord/auth/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/test-connection", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-19T18:56:56.565Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 18:56:56.566
ea8923f0-d5d0-4b54-81e0-206af01e7b21	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/integration-accounts/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "PATCH", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-19T18:58:38.101Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 18:58:38.103
9e912654-ca3e-42b2-a512-d8079e8b7761	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/magazord/auth/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/status", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-19T18:58:43.008Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 18:58:43.009
69c19203-d6c1-4ce4-98b3-838e512a0d84	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/magazord/auth/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/status", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-19T18:59:22.195Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 18:59:22.196
3c0d0c90-f942-47a3-bc55-195de06bc09c	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/magazord/auth/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/test-connection", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-19T18:59:27.518Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 18:59:27.519
de469ac1-ddbd-47c8-9087-10fe560927c5	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/magazord/auth/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/test-connection", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-19T19:01:36.935Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 19:01:36.946
848c931c-1aea-4e6e-b887-ba9a197e1357	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/magazord/auth/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/test-connection", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-19T19:02:46.792Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 19:02:46.797
0c93cb76-da4e-447d-9c90-eb4df0e228d9	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/magazord/auth/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/status", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-19T19:36:18.243Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-19 19:36:18.253
07e979cd-91fe-4c25-9651-5ebd8983b592	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/magazord/auth/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/test-connection", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-20T02:22:48.078Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-20 02:22:48.088
cc69b494-33a2-4b22-b947-3c6bdf7e5fec	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/magazord/homologation/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/status", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-20T02:23:11.585Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-20 02:23:11.586
dc59b681-fc2f-4fec-aaf4-235f941d0470	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/bling/auth/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/refresh-token", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-20T02:24:37.454Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-20 02:24:37.455
6a38b0d4-f555-4795-ac4d-702dae41db6a	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/bling/auth/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/status", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-20T02:25:03.912Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-20 02:25:03.913
4b741b8e-5019-4d41-8db0-f6546a627b81	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/production-readiness/backups", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-20T02:28:06.589Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-20 02:28:06.59
6ac3fdc3-d129-4cc2-bdcb-6a35825dc8ad	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/observability/queues", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-20T02:28:37.978Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-20 02:28:37.979
5c0661ad-a575-431f-9c25-6f9d482395ea	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/reconciliation/report", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-20T02:28:46.751Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-20 02:28:46.752
2776e79a-604e-4e23-8596-4cd147400a73	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/production-readiness/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-20T10:53:37.753Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-20 10:53:37.76
a04846d7-a5b0-4a3e-86ea-7688c93473ac	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/real-pilot/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-20T10:53:37.933Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-20 10:53:37.935
ad895480-4459-4818-a860-2c9497135744	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/security/auth-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-20T10:53:37.969Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-20 10:53:37.97
f2c755de-c543-4c9f-abed-fc5d9ef8a87a	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/production-readiness/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-20T10:53:54.500Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-20 10:53:54.501
3a09eb09-ca15-4a46-9ced-ca649a2abef0	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/security/auth-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-20T10:53:54.515Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-20 10:53:54.517
e83bab95-d2a5-49b0-a2c6-ccfce76c68a4	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/real-pilot/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-20T10:53:54.553Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-20 10:53:54.555
53400a4d-5dbd-4712-93a4-6a614ea76d18	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/real-pilot/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-20T11:34:10.704Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-20 11:34:10.71
692b6ae7-887a-4a47-a396-28c42ebd6f9b	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/security/auth-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-20T11:34:10.726Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-20 11:34:10.727
166b2a9f-a6cf-4dc2-9df7-02a507c05b28	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/real-pilot-assistant/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-20T11:34:10.773Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-20 11:34:10.774
c58b3201-8e25-49db-9441-1965f9d11d5f	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/real-pilot/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-20T12:05:30.526Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-20 12:05:30.529
854ed09a-0201-4335-8f7b-259f7b7553aa	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/real-pilot-assistant/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-20T12:05:30.585Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-20 12:05:30.586
98254b5b-d48c-4c0c-9f36-d76cf23123ff	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/real-controlled/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-20T12:05:30.587Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-20 12:05:30.589
951160bc-9a1c-44f9-b8dc-9f104df86987	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/security/auth-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-20T12:05:30.630Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-20 12:05:30.632
257bc7d2-a09c-44d3-ae25-f8b1e2c2758a	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/security/auth-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-20T12:50:26.245Z", "userAgentHash": "4fa36102b1f228f6798e89e76da2c71d252f570fd75c903a7bfab0e5f607bed8"}	2026-05-20 12:50:26.247
26ccb4ca-0587-4682-a069-84f1fcbcef82	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/real-pilot/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-20T12:50:26.287Z", "userAgentHash": "4fa36102b1f228f6798e89e76da2c71d252f570fd75c903a7bfab0e5f607bed8"}	2026-05-20 12:50:26.288
e77ae92f-c4ba-47de-8698-5024322fa409	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/real-pilot-assistant/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-20T12:50:26.298Z", "userAgentHash": "4fa36102b1f228f6798e89e76da2c71d252f570fd75c903a7bfab0e5f607bed8"}	2026-05-20 12:50:26.3
6a24f139-fae6-4a55-a7cf-263320d7a65b	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/real-controlled/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-20T12:50:26.311Z", "userAgentHash": "4fa36102b1f228f6798e89e76da2c71d252f570fd75c903a7bfab0e5f607bed8"}	2026-05-20 12:50:26.312
bc5d028a-c9b2-45ef-b8f7-1c3810c02aa4	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/real-order-pilot/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-20T12:50:26.322Z", "userAgentHash": "4fa36102b1f228f6798e89e76da2c71d252f570fd75c903a7bfab0e5f607bed8"}	2026-05-20 12:50:26.323
266e14dc-d883-4909-a469-7f533e3b7084	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/security/auth-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-20T19:47:03.080Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-20 19:47:03.084
2a990252-74cf-409d-a9ac-f2a0e45c52c2	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/real-pilot/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-20T19:47:03.090Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-20 19:47:03.091
15c89890-bf78-4fe8-9a4d-7df9dc33e00c	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/first-real-order-wizard/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-20T19:47:03.150Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-20 19:47:03.151
a895e74a-4540-465d-9076-4f2519b5700c	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/security/auth-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-20T20:14:23.307Z", "userAgentHash": "4fa36102b1f228f6798e89e76da2c71d252f570fd75c903a7bfab0e5f607bed8"}	2026-05-20 20:14:23.309
cfa2d6fb-6d63-4aee-9302-b9dae3877ada	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/real-pilot/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-20T20:14:23.351Z", "userAgentHash": "4fa36102b1f228f6798e89e76da2c71d252f570fd75c903a7bfab0e5f607bed8"}	2026-05-20 20:14:23.352
4c0b1214-619b-48dd-b5d7-004871931ce8	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/real-pilot-assistant/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-20T20:14:23.363Z", "userAgentHash": "4fa36102b1f228f6798e89e76da2c71d252f570fd75c903a7bfab0e5f607bed8"}	2026-05-20 20:14:23.364
d9503861-e03a-450e-b808-503958639736	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/real-controlled/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-20T20:14:23.375Z", "userAgentHash": "4fa36102b1f228f6798e89e76da2c71d252f570fd75c903a7bfab0e5f607bed8"}	2026-05-20 20:14:23.376
639cd676-8c02-49fb-bdd4-e55278b078b2	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/real-order-pilot/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-20T20:14:23.387Z", "userAgentHash": "4fa36102b1f228f6798e89e76da2c71d252f570fd75c903a7bfab0e5f607bed8"}	2026-05-20 20:14:23.388
336013b5-ce20-481d-ba79-0e09aa6bb8ba	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/first-real-order-wizard/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-20T20:14:23.398Z", "userAgentHash": "4fa36102b1f228f6798e89e76da2c71d252f570fd75c903a7bfab0e5f607bed8"}	2026-05-20 20:14:23.4
9d41cf39-a9da-40a7-bc3b-6add353ef62e	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/first-real-order-prep/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-20T20:14:23.410Z", "userAgentHash": "4fa36102b1f228f6798e89e76da2c71d252f570fd75c903a7bfab0e5f607bed8"}	2026-05-20 20:14:23.411
3b357475-63c8-40f8-b148-16bcbd126a9c	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/first-real-order-operation/status", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-21T01:26:43.344Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 01:26:43.348
f22e837c-a4a5-42d7-9c5a-089e5bb7f18a	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/first-real-order-operation/status", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-21T01:26:50.374Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 01:26:50.375
c6efab22-d968-494c-aa1d-162630be0f57	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-pilot/status", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T01:27:10.195Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 01:27:10.196
fb6c5944-eeed-448a-a2b2-d55b98aec732	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-pilot-assistant/status", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T01:27:26.784Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 01:27:26.785
0d623a01-50f7-4a01-9f52-79741ebbe3fa	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/status", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T01:27:41.872Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 01:27:41.873
d9e60168-db0b-4305-bc7c-fcf3a95e42a1	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/status", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T01:27:55.988Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 01:27:55.989
abf12007-c38f-4dab-9124-6ae919dceca7	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/status", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T01:28:09.105Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 01:28:09.106
b96c357b-efa0-4e2c-bbb9-2e2204fb1162	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-prep/status", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T01:28:21.195Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 01:28:21.196
42532609-5b3f-4d18-9f3b-c1c6a0e2713f	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-operation/status", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T01:30:08.011Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 01:30:08.012
d578625b-896b-4c15-8e75-3569314f84f2	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/first-real-order-operation/status", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-21T01:38:52.185Z", "userAgentHash": "4fa36102b1f228f6798e89e76da2c71d252f570fd75c903a7bfab0e5f607bed8"}	2026-05-21 01:38:52.187
b0697931-db05-4b39-8611-d78bcf120bc6	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/first-real-order-operation/plan/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-21T01:38:52.231Z", "userAgentHash": "4fa36102b1f228f6798e89e76da2c71d252f570fd75c903a7bfab0e5f607bed8"}	2026-05-21 01:38:52.232
c2ae6c60-5bcf-4233-9dae-b426237dc792	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/first-real-order-operation/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-21T01:41:40.598Z", "userAgentHash": "4fa36102b1f228f6798e89e76da2c71d252f570fd75c903a7bfab0e5f607bed8"}	2026-05-21 01:41:40.601
c385ae7d-1948-4325-a178-830748592a57	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/first-real-order-operation/plan/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-21T01:41:40.643Z", "userAgentHash": "4fa36102b1f228f6798e89e76da2c71d252f570fd75c903a7bfab0e5f607bed8"}	2026-05-21 01:41:40.644
17e6bd91-78e2-4ce1-a457-4b7c7027de32	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/first-real-order-operation/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-21T02:09:57.073Z", "userAgentHash": "4fa36102b1f228f6798e89e76da2c71d252f570fd75c903a7bfab0e5f607bed8"}	2026-05-21 02:09:57.076
3779525c-b9bc-4263-90a5-932936150cff	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/first-real-order-operation/plan/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-21T02:09:57.103Z", "userAgentHash": "4fa36102b1f228f6798e89e76da2c71d252f570fd75c903a7bfab0e5f607bed8"}	2026-05-21 02:09:57.105
f33d9bd2-388d-43dd-a611-035bee9bf443	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/first-real-order-operation/status", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-21T03:45:40.205Z", "userAgentHash": "2efe31d10f76c485332c7bf4dba8fe8272eb4cb7f5e35d544dc126eb3bf993be"}	2026-05-21 03:45:40.217
eda7cb0d-9ffd-4ece-a120-cfae461d4558	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-operation/status", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T03:46:35.961Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 03:46:35.963
c1ec1e8e-f6f7-4408-b8f8-20fc2f47bae1	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-operation/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/read-and-analyze", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T03:49:48.978Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 03:49:48.98
19a14b9f-259e-4e44-b496-d6eb6f42f229	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-operation/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/read-and-analyze", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T03:51:24.689Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 03:51:24.69
75098822-16dd-43c7-9bbe-33f683fa8765	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-operation/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/read-and-analyze", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T03:54:00.417Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 03:54:00.418
6a57cba7-11b0-4f06-9912-d9dc14cd202c	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-operation/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/read-and-analyze", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T03:54:21.771Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 03:54:21.772
3460f5cf-20dd-47a6-9e30-5b0612d847c6	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-operation/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/read-and-analyze", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T04:00:07.078Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 04:00:07.079
d389aba0-1649-4e40-a2c2-39c7552db383	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-operation/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/read-and-analyze", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T04:02:05.451Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 04:02:05.455
ece62a09-fec9-4dc8-aa07-f85d695c9ac7	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-operation/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/read-and-analyze", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T04:04:16.949Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 04:04:16.957
c578da95-9e30-426c-9331-2db7e8c2a881	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-operation/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/read-and-analyze", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T04:15:16.700Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 04:15:16.703
541952b0-f744-4b9f-b6db-471caff264e5	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/first-real-order-operation/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/read-and-analyze", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-21T04:23:52.228Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 04:23:52.233
2fc3dd98-5043-4429-ac8a-ce32d0c8d681	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/first-real-order-operation/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/read-and-analyze", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-21T04:24:35.940Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 04:24:35.941
150ca9a6-ec33-45b9-8e31-b58e919d38ef	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-operation/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/read-and-analyze", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T04:24:43.247Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 04:24:43.248
9d4c7ae7-a6ba-43cf-ad06-b00290bef6ce	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/first-real-order-operation/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/read-and-analyze", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-21T04:35:31.984Z", "userAgentHash": "4fa36102b1f228f6798e89e76da2c71d252f570fd75c903a7bfab0e5f607bed8"}	2026-05-21 04:35:31.986
e01dc919-abf2-4d29-8e95-7cf86c302eed	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/system-info", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-21T04:41:41.740Z", "userAgentHash": "9edf57cbc564dc506f6433c32bfd3252ba0e275159f7a704e54fda3cdedb1a79"}	2026-05-21 04:41:41.741
bd6d1fa5-b1d3-4975-8378-56596134af9a	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/database-info", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-21T04:41:41.741Z", "userAgentHash": "9edf57cbc564dc506f6433c32bfd3252ba0e275159f7a704e54fda3cdedb1a79"}	2026-05-21 04:41:41.742
82f47435-aa6f-4597-a260-c2daf4c3d3d4	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/integration-accounts", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-21T04:41:41.744Z", "userAgentHash": "9edf57cbc564dc506f6433c32bfd3252ba0e275159f7a704e54fda3cdedb1a79"}	2026-05-21 04:41:41.745
2bfa504e-4928-43b3-b583-6d4a2fe380f3	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/http-client-info", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-21T04:41:41.754Z", "userAgentHash": "9edf57cbc564dc506f6433c32bfd3252ba0e275159f7a704e54fda3cdedb1a79"}	2026-05-21 04:41:41.755
bde081c3-9c5a-4b32-b9a7-64c4b27560a1	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/integration-accounts/%7Bid%7D/readiness", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-21T04:41:41.746Z", "userAgentHash": "9edf57cbc564dc506f6433c32bfd3252ba0e275159f7a704e54fda3cdedb1a79"}	2026-05-21 04:41:41.748
5a605bf5-b3f0-468f-989b-a0d0a5e3452c	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/bling/auth/%7BaccountId%7D/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-21T04:41:41.762Z", "userAgentHash": "9edf57cbc564dc506f6433c32bfd3252ba0e275159f7a704e54fda3cdedb1a79"}	2026-05-21 04:41:41.763
3458cbde-a424-4df5-b974-a7734d5b9407	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/bling/auth/%7BaccountId%7D/authorize-url", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-21T04:41:41.764Z", "userAgentHash": "9edf57cbc564dc506f6433c32bfd3252ba0e275159f7a704e54fda3cdedb1a79"}	2026-05-21 04:41:41.766
6872d2f4-493f-435c-af42-eebfd5f7a639	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/first-real-order-operation/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/read-and-analyze", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-21T10:13:18.108Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 10:13:18.115
0bc0f9d5-6d88-4009-be90-72a6a76f9f08	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-operation/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/read-and-analyze", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T10:13:23.888Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 10:13:23.891
f6c1d538-29b7-4c3f-80ef-4efbef6caada	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/products/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/mappings/manual", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T10:43:46.440Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 10:43:46.442
f381536e-6043-4e86-aab0-30591ee1108f	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/products/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/mappings/manual", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T10:44:23.516Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 10:44:23.517
3c6d8229-ce08-47ae-8005-fd2c86e65e4b	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/products/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/mappings/manual", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T10:44:58.494Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 10:44:58.495
b0445a97-dacf-4b19-be85-58926bfcd4e8	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-operation/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/validate-mappings", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T10:45:18.775Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 10:45:18.776
40d7ef98-6f9b-49ea-8c97-d795db2dd952	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-operation/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/start-session-from-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T10:46:29.053Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 10:46:29.054
2de93eb8-8cd9-4184-86cd-6893273ada2d	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-operation/sessions/bec6a519-7fe2-4454-b4b3-0ea0e844d01b/prepare-and-dry-run", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T10:48:48.762Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 10:48:48.763
a8d66e8a-478c-43f8-992a-d8060a1096a4	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-operation/sessions/bec6a519-7fe2-4454-b4b3-0ea0e844d01b/operation-report", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T10:49:28.971Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 10:49:28.972
ee005277-949b-4350-9927-db204d3010a7	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-operation/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/start-session-from-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T12:04:51.934Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 12:04:51.947
3179dfc1-df39-483b-a672-31e02d5b7a2c	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-operation/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/prepare-and-dry-run", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T12:06:18.678Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 12:06:18.681
7f82f39f-2b12-4f77-b11f-402466e1b66a	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-operation/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/operation-report", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T12:10:18.715Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 12:10:18.717
d0ed237d-ecad-4aef-b568-ca9294b053da	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/first-real-order-wizard/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-21T12:25:51.125Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 12:25:51.133
1bda3903-67e5-4eea-b5b6-3805443641fc	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/real-order-pilot/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-21T12:25:51.224Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 12:25:51.225
f6d45948-c522-4915-94de-bcbc5466b247	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/real-controlled/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-21T12:25:51.234Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 12:25:51.236
3a8859e8-ff66-4c37-895e-a942581511d7	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/real-order-pilot/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-21T12:45:45.657Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 12:45:45.658
16b902d8-46a8-4a29-aaea-9facff444eb3	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/production-readiness/backups", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T13:04:22.305Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 13:04:22.307
f15870a5-c995-4b87-85dc-d6ab7634090c	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/production-readiness/backups", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T13:06:03.619Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 13:06:03.621
840666a8-7332-470a-8f91-10068a3163ef	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/production-readiness/backups", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T13:19:33.526Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 13:19:33.531
a696fb86-bd78-4d35-89d1-3828958b7c90	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T13:20:08.765Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 13:20:08.767
9ba8f62f-e89d-4e03-82ff-a9d9747f5ea7	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T13:20:20.577Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 13:20:20.578
0f8cec64-1bdb-4633-93e7-cc2abff20848	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T13:20:26.238Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 13:20:26.239
e6b520ca-eab1-44c5-8587-7d5dba8eb31d	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/cddc5388-3d67-4898-815c-4e29122d7cbd/promotion-preview", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T13:20:33.918Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 13:20:33.919
e921a70e-d818-4327-8fd2-b1705fd80fa9	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/cddc5388-3d67-4898-815c-4e29122d7cbd/promotion-checklist", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T13:20:38.949Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 13:20:38.951
6f3fa4f8-1d26-40ef-a417-109b5ed423f9	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/production-readiness/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T13:21:47.463Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 13:21:47.465
e49f683b-ab9f-41f6-b994-9d78ba5b6bda	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/ready-for-real", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T13:21:51.810Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 13:21:51.811
2786e598-cc3d-426c-ac98-94b62e098539	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/ready-for-real", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T13:36:23.930Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 13:36:23.937
529006dd-8e4b-4834-aa6e-02667bcd4b2a	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/cddc5388-3d67-4898-815c-4e29122d7cbd/promotion-preview", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T13:36:45.214Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 13:36:45.215
35e06c7b-5b6a-4852-8ebb-e97949c5a0c4	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/cddc5388-3d67-4898-815c-4e29122d7cbd/promotion-checklist", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T13:36:54.357Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 13:36:54.358
62ae3ee7-34f8-453d-94bb-59693c450dcf	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/production-readiness/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T18:49:54.843Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 18:49:54.855
e4385c19-2843-4666-9e55-6bd1a9374089	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/cddc5388-3d67-4898-815c-4e29122d7cbd/promotion-preview", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T18:49:59.350Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 18:49:59.351
76affec2-5df4-4777-bb55-f4caf8253997	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/real-controlled/runs/cddc5388-3d67-4898-815c-4e29122d7cbd/promotion-preview", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-21T19:02:58.288Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 19:02:58.291
ff54fbd6-1848-4bf6-9f57-b36556d33465	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/real-controlled/runs/cddc5388-3d67-4898-815c-4e29122d7cbd/promotion-checklist", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-21T19:02:58.300Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 19:02:58.301
d5600503-6d48-4741-ba7d-bd8769a8876f	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/cddc5388-3d67-4898-815c-4e29122d7cbd/promotion-preview", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T20:00:39.682Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 20:00:39.693
f77688ac-8ae6-4e62-8ce3-402ebd9b7938	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/cddc5388-3d67-4898-815c-4e29122d7cbd/promotion-checklist", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T20:01:03.167Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 20:01:03.169
5b69196a-7f5c-4950-ad4e-f6d7c9862324	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/cddc5388-3d67-4898-815c-4e29122d7cbd/promote", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T20:05:27.860Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 20:05:27.865
ba16b776-0628-4913-84dc-6d395f5f348e	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/cddc5388-3d67-4898-815c-4e29122d7cbd/promote", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T20:05:27.874Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 20:05:27.874
2df425ee-88f1-4130-af7a-a1d3f491af8e	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/cddc5388-3d67-4898-815c-4e29122d7cbd/promote", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T20:06:13.226Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 20:06:13.228
9663299b-95e2-4573-b5aa-21cc2c5c4bb4	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/cddc5388-3d67-4898-815c-4e29122d7cbd/promote", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T20:06:13.232Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 20:06:13.233
0f85fdff-5964-4e90-a4f7-d0e0ae85cb60	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/cddc5388-3d67-4898-815c-4e29122d7cbd/promotion-preview", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T20:07:28.240Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 20:07:28.242
194531b2-fa8c-45c5-8ff6-4d9df0347a86	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/cddc5388-3d67-4898-815c-4e29122d7cbd/promote", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T20:07:58.726Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 20:07:58.727
3f3d6416-87e4-44f1-ac94-d54561c27846	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/cddc5388-3d67-4898-815c-4e29122d7cbd/promote", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T20:07:58.730Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 20:07:58.73
fac396be-bcb4-45b1-b2af-ce2b3b9c1c49	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/production-readiness/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T20:08:45.958Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 20:08:45.959
94706f18-96b1-4041-b2c1-4ed7baf11277	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/cddc5388-3d67-4898-815c-4e29122d7cbd/promotion-preview", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T20:23:16.290Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 20:23:16.293
3cd706a3-91af-4956-82f7-e23065c4ff56	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/cddc5388-3d67-4898-815c-4e29122d7cbd/promote", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T20:23:57.400Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 20:23:57.401
53429494-a6f2-49cd-b6b4-348db35ebad4	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/cddc5388-3d67-4898-815c-4e29122d7cbd/promote", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T20:23:57.405Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 20:23:57.406
f1fea235-da60-4a40-bf51-60e4aeeabd99	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/aba97ad6-238e-4273-b8c3-6d4d1504fb49/promotion-checklist", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T20:24:41.344Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 20:24:41.345
70c75185-cb58-4d21-87f6-ed35c9cbd274	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/aba97ad6-238e-4273-b8c3-6d4d1504fb49/promotion-checklist", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T20:25:08.491Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 20:25:08.492
a93e904e-4d6f-46dc-b069-c042477ed9f8	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T20:25:33.784Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 20:25:33.785
e4acd529-f444-41cd-9440-1c85200053dd	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/aba97ad6-238e-4273-b8c3-6d4d1504fb49/promotion-checklist", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T20:36:41.561Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 20:36:41.564
e604b15f-9ae8-40ea-892c-f7709328378f	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T20:37:06.916Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 20:37:06.916
dfa30d28-a3a2-4460-a191-7532e85d0744	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T20:37:06.919Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 20:37:06.919
ec51fd23-1019-4840-a74a-60802c752e62	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/aba97ad6-238e-4273-b8c3-6d4d1504fb49/promotion-checklist", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T21:38:24.673Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 21:38:24.689
c3f52436-ae6f-4493-9676-3de94fb46fd3	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/ready-for-real", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T22:08:44.971Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 22:08:44.975
50577765-fa99-4472-aaa5-05c2a97eda11	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/ready-for-real", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T22:10:49.753Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 22:10:49.759
c6aee06f-e027-4820-9df2-6908a17a1ebf	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T22:12:00.433Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 22:12:00.436
d01906cd-3af0-48a5-9c36-766cfc11a4af	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T22:12:00.439Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 22:12:00.44
c7b20c07-6868-49c7-9342-d658f25540c4	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/ready-for-real", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-21T22:12:37.278Z", "userAgentHash": "2efe31d10f76c485332c7bf4dba8fe8272eb4cb7f5e35d544dc126eb3bf993be"}	2026-05-21 22:12:37.28
0ee58f19-8648-4d63-b0f5-d6b395e0bff9	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/promotion-preview", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T22:12:44.445Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 22:12:44.446
122d1aac-1534-45f6-8257-798ddba1cf2a	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/promotion-checklist", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T22:12:49.386Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 22:12:49.387
73d0fcf6-c9cc-45fe-ac23-0d763e42f141	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/promote-real-controlled", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T22:12:55.347Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 22:12:55.348
45929e61-3c90-44dc-9a13-e348d6c7dc45	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/order-routing/config-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T23:52:27.953Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 23:52:27.958
76302144-a775-4897-8140-69672e1d5baa	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/promote-real-controlled", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T22:12:55.350Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 22:12:55.351
a647e15b-e2b2-470b-bad8-85ae716a0581	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/ready-for-real", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T22:13:00.574Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 22:13:00.575
f7ed5ba5-e9f2-4a5a-ae08-8fb0099d995b	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/promote-real-controlled", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T22:14:00.167Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 22:14:00.168
ec6839af-9a8f-4db9-af19-36b19927200b	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/promote-real-controlled", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T22:14:00.170Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 22:14:00.171
11aff715-d18b-4817-9af8-75f2ff2289e2	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/45cbbffe-490c-48e8-bc82-92788f362b81/promotion-checklist", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T22:14:30.672Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 22:14:30.673
61b7aff6-1cf0-43b6-b110-2a31ca7914f7	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/production-readiness/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T22:15:06.299Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 22:15:06.3
6f8fc690-35ef-444e-80d3-0e3848b72a08	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/promotion-preview", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T22:15:11.077Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 22:15:11.078
447e430a-7b13-47f2-9bd3-97c9652684d2	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/45cbbffe-490c-48e8-bc82-92788f362b81/promotion-checklist", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T22:16:07.836Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 22:16:07.837
c07af126-6d3b-46a1-a564-defb60e3df02	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/ready-for-real", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T22:16:12.801Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 22:16:12.802
10660e8e-6d5d-4971-90e9-f7f75380800e	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/45cbbffe-490c-48e8-bc82-92788f362b81/promotion-checklist", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T22:52:23.307Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 22:52:23.312
d01fbcd3-655e-450d-9ab2-3ccca6ab0ba8	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/ready-for-real", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T23:00:54.247Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 23:00:54.249
5000c55f-9d6c-4b94-bf4e-c597eb27e1d3	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T23:01:38.424Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 23:01:38.425
08110d93-025d-405f-8f59-6e59dd7ab847	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T23:01:38.427Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 23:01:38.428
3f36072f-8654-4faa-a348-9fe406f58dc6	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T23:02:13.126Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 23:02:13.127
46b8a68c-a156-460e-9190-9d79cc1a32cb	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/database-info", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-28T10:42:31.896Z", "userAgentHash": "9edf57cbc564dc506f6433c32bfd3252ba0e275159f7a704e54fda3cdedb1a79"}	2026-05-28 10:42:31.897
87ce4622-0078-4682-a2de-7829b68595e7	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T23:02:13.129Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 23:02:13.13
67267aaa-fbe8-4957-87c3-b9e8cc332934	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T23:02:24.921Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 23:02:24.922
527f3a6a-f57d-41bb-b97a-797891139a33	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T23:02:24.924Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 23:02:24.925
5f2201b1-831e-4553-b42e-fd9a3d236e6e	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/readiness", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T23:02:51.973Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 23:02:51.974
c04c669e-0be0-40c1-a305-71f65b2b6fbf	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/dry-run-bling", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T23:03:20.656Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 23:03:20.657
94f32d46-4f98-4f18-be8d-3521a3f859d4	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T23:03:43.022Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 23:03:43.023
3b765550-09e5-4390-ba87-f44af84cad50	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-21T23:03:43.026Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-21 23:03:43.026
cec97b28-1871-4874-9739-fea073545b1f	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/45cbbffe-490c-48e8-bc82-92788f362b81/promotion-checklist", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T01:33:00.014Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 01:33:00.031
c37893b2-d335-44e2-b88e-a3e8f0dd4a5b	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/ready-for-real", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T01:35:55.618Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 01:35:55.622
63d3cc76-7c44-4d40-aa21-6cdf07842f64	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/readiness", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T01:36:02.904Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 01:36:02.905
71f456bb-2c22-4e11-9eb9-90043990d33a	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T01:38:25.680Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 01:38:25.681
6f504ec2-bb33-4b6c-85c5-79735f910c95	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T01:38:25.693Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 01:38:25.694
06a66810-83ca-48aa-962a-8f8f9a333843	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/45cbbffe-490c-48e8-bc82-92788f362b81/promotion-checklist", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T01:45:51.311Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 01:45:51.315
22d19902-11c7-414e-973b-77f23f0e0342	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T01:46:00.167Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 01:46:00.168
9bb12fdd-0036-4190-ae7e-772ce3bcba1c	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T01:46:00.170Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 01:46:00.171
d6be6605-c755-4735-afe7-f3bdbbf85704	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/45cbbffe-490c-48e8-bc82-92788f362b81/promotion-checklist", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T01:58:34.392Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 01:58:34.395
559a8b0a-375b-4bba-bff7-6dc7e92752f4	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/ready-for-real", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T01:58:44.989Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 01:58:44.99
6dfcb78e-2d4e-4048-99a5-7d74ab0e0568	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/readiness", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T01:58:55.265Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 01:58:55.266
2dd7e0ea-2058-4bd9-805b-d9ee72241ad9	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:00:42.618Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:00:42.621
bbe0b80e-ecf8-4751-8a0a-6e6d9ffc0150	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:00:42.638Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:00:42.638
eb25845f-4d5d-4610-8c7c-bb9d79bbcf3e	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/real-controlled/runs/45cbbffe-490c-48e8-bc82-92788f362b81/promotion-checklist", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-22T02:14:26.741Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:14:26.745
5f108ccb-6b0b-4b1c-908a-d825c513a0ee	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/45cbbffe-490c-48e8-bc82-92788f362b81/promotion-checklist", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:18:28.973Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:18:28.974
774ac2e9-0062-48a0-9761-5f331d2d5bf0	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/ready-for-real", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:18:35.760Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:18:35.762
95c18a74-31a0-4530-81e5-4cc98d847f6c	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/readiness", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:18:47.743Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:18:47.744
96180994-3548-4cba-b3c1-e5b12048b8e6	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:18:53.973Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:18:53.974
3e51250b-f91e-440d-a46c-df38c43f6651	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:18:53.976Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:18:53.977
4b21009e-8453-4a24-8109-43b7dba524fe	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/readiness", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:23:27.501Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:23:27.505
5c0a41e7-9614-443f-80d5-dd807561de7a	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:24:18.462Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:24:18.463
d35d4066-ab0c-47f7-9898-8a2f15b15c71	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:24:18.466Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:24:18.467
3208085f-6647-4518-b7f6-5369af7cc5c7	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/45cbbffe-490c-48e8-bc82-92788f362b81/promotion-checklist", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:35:06.748Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:35:06.751
841a96df-4ac9-4719-8c4a-1995dcae9634	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/ready-for-real", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:35:13.082Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:35:13.083
12d78a6b-97a2-48f4-b87d-6f83949713dc	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/readiness", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:35:16.711Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:35:16.712
ca41fb1c-275b-4291-abb5-5632fda66b98	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:35:20.466Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:35:20.467
80450969-a403-4e1e-8dbb-2520b766979c	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:35:20.468Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:35:20.469
7b128eae-9426-4e22-b13e-6320eaa2841b	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/45cbbffe-490c-48e8-bc82-92788f362b81/promotion-checklist", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:47:32.590Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:47:32.596
fca86c97-d573-4691-a26a-57f6bc95bea0	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/ready-for-real", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:47:37.226Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:47:37.227
88a94c09-13eb-49e8-8f53-78b8183c36de	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/readiness", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:47:40.523Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:47:40.525
769a6a70-0c3b-4260-9fcd-6906b042b20c	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:47:46.206Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:47:46.207
04ec4647-093e-41d9-9c56-607c4121510a	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:47:46.212Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:47:46.213
722dd570-9493-4026-91c1-035cbe728c89	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/readiness", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:54:27.230Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:54:27.237
dd782330-4e3f-45f1-b59e-e866931f3440	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:54:34.044Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:54:34.046
674b5020-b8f3-407b-a63e-2974326b0dde	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:54:34.053Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:54:34.054
844bf94c-f274-4569-be62-1c60b27cc03c	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:54:55.793Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:54:55.794
10ed7da5-6ef2-421d-b476-aecdd697be8d	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:54:55.797Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:54:55.797
ac207ad5-855f-40b3-9215-1983b984f8bd	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/readiness", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:54:59.981Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:54:59.982
950ccba3-413f-409e-b8d2-aca4363f3a53	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:55:02.809Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:55:02.81
f3346c32-bba8-4ed3-81bf-ecae988a0abe	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:55:02.812Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:55:02.813
918a0145-219b-4006-9d89-ed732120f366	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:55:08.986Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:55:08.987
d7f361b8-052a-412a-bb3b-4384e5b1233a	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:55:08.990Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:55:08.99
8df1ba6b-e1a1-4810-94e4-1b210acbb113	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/readiness", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:55:11.699Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:55:11.7
f4dba859-b968-4983-96af-0bbb813fb737	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:55:15.198Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:55:15.199
7adee991-ba01-42e2-8515-1d103fd66717	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:55:15.200Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:55:15.201
a24e078a-d2ad-459e-8bd7-0164fc7cb0cd	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/readiness", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:55:37.359Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:55:37.36
b1f59fc2-4ab6-44b0-8699-c9c63f42b430	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:55:46.325Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:55:46.327
37a34a20-067d-4132-8f5c-44eccc3fb6ae	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:55:46.329Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 02:55:46.33
04d2afbd-75ee-4c48-bb05-ee449ac3cf26	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/45cbbffe-490c-48e8-bc82-92788f362b81/promotion-checklist", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:59:28.735Z", "authMethod": "API_KEY", "userAgentHash": "4fa36102b1f228f6798e89e76da2c71d252f570fd75c903a7bfab0e5f607bed8"}	2026-05-22 02:59:28.736
3617acf9-977a-4429-981f-64b66c9a389a	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/ready-for-real", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:59:28.933Z", "authMethod": "API_KEY", "userAgentHash": "4fa36102b1f228f6798e89e76da2c71d252f570fd75c903a7bfab0e5f607bed8"}	2026-05-22 02:59:28.935
7bab316c-85f9-4d83-ab47-860520c06f73	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/readiness", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T02:59:28.963Z", "authMethod": "API_KEY", "userAgentHash": "4fa36102b1f228f6798e89e76da2c71d252f570fd75c903a7bfab0e5f607bed8"}	2026-05-22 02:59:28.964
81d3ad84-39dd-4409-b4a9-63bd717fa0aa	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/45cbbffe-490c-48e8-bc82-92788f362b81/promotion-checklist", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T12:06:53.053Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 12:06:53.068
62191eef-1dfe-4d37-99c3-5422eaf19cf9	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/readiness", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T12:06:57.483Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 12:06:57.484
191a7312-eebe-4ed6-96dc-d08c682a0724	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T12:07:14.152Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 12:07:14.153
33118473-4810-4868-bb2c-38d09fce411c	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T12:07:14.156Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 12:07:14.157
b5b0fa16-aa44-4d4b-9f79-a21e2fc942e4	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/45cbbffe-490c-48e8-bc82-92788f362b81/execution-guard-debug", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T12:17:44.688Z", "authMethod": "API_KEY", "userAgentHash": "4fa36102b1f228f6798e89e76da2c71d252f570fd75c903a7bfab0e5f607bed8"}	2026-05-22 12:17:44.691
ef100ea5-3a26-46c7-809a-b92dab2a4f07	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/45cbbffe-490c-48e8-bc82-92788f362b81/promotion-checklist", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T12:18:18.342Z", "authMethod": "API_KEY", "userAgentHash": "4fa36102b1f228f6798e89e76da2c71d252f570fd75c903a7bfab0e5f607bed8"}	2026-05-22 12:18:18.343
4b874cc4-a4fc-4de8-af1f-7eb287df60b3	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/ready-for-real", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T12:18:18.446Z", "authMethod": "API_KEY", "userAgentHash": "4fa36102b1f228f6798e89e76da2c71d252f570fd75c903a7bfab0e5f607bed8"}	2026-05-22 12:18:18.447
24d6976e-f95d-4775-aa26-b62ba522cc6e	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/readiness", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T12:18:18.460Z", "authMethod": "API_KEY", "userAgentHash": "4fa36102b1f228f6798e89e76da2c71d252f570fd75c903a7bfab0e5f607bed8"}	2026-05-22 12:18:18.461
c7d42f38-9bbf-45dd-9679-fed56dd9548f	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/45cbbffe-490c-48e8-bc82-92788f362b81/execution-guard-debug", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T12:22:26.352Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 12:22:26.354
650df684-839a-4545-91d2-4efcad4787c5	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/readiness", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T12:22:31.447Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 12:22:31.448
f3b516ce-1743-4fa4-b50c-a04790d1af6c	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T12:22:37.023Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 12:22:37.024
e96d4694-9a6c-44e4-bf44-9eddb45e78c4	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T12:22:37.025Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 12:22:37.026
686746b5-837d-4a76-91ac-d001d0bb99b3	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/readiness", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T12:59:42.887Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 12:59:42.891
03c650be-77f7-4230-849d-3a9e62dd8148	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/45cbbffe-490c-48e8-bc82-92788f362b81/execution-guard-debug", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T12:59:47.254Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 12:59:47.256
c9aa7e28-55cd-40d1-bb58-af5ae3f70f4f	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T13:02:55.125Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 13:02:55.126
687309fe-8711-4764-b690-c05a7888ec2f	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T13:02:55.129Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 13:02:55.13
6f105c85-a030-4e4e-8197-41f2990212d3	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/real-controlled/runs/45cbbffe-490c-48e8-bc82-92788f362b81/execution-guard-debug", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-22T13:05:35.090Z", "userAgentHash": "545ea538461003efdc8c81c244531b003f6f26cfccf6c0073b3239fdedf49446"}	2026-05-22 13:05:35.092
3e08d4d1-e265-4fa5-881f-f98e7a761837	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/real-controlled/runs/45cbbffe-490c-48e8-bc82-92788f362b81/execution-guard-debug", "ipHash": "eff8e7ca506627fe15dda5e0e512fcaad70b6d520f37cc76597fdb4f2d83a1a3", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-22T13:05:51.207Z", "userAgentHash": "545ea538461003efdc8c81c244531b003f6f26cfccf6c0073b3239fdedf49446"}	2026-05-22 13:05:51.208
b3362e15-7062-47ef-9d26-27efb0319654	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T13:36:24.198Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 13:36:24.202
1047e61c-d3bb-4109-a6c3-d77b81717048	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T13:36:24.229Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 13:36:24.23
dc6065e9-8319-4957-bf0e-aa7a365b9b87	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-verification", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T16:23:35.494Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 16:23:35.498
399bee80-2339-4250-9dec-b5ba92e5b638	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/bling/orders/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/by-id/25880738694", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T16:23:42.419Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 16:23:42.42
ae0c8ae2-ede2-46e5-b7fb-5cd2f0c449d0	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-verification", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T16:35:40.006Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 16:35:40.008
97ae6896-efd7-42f9-a976-16a6887a7c0d	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/readiness", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T16:36:49.402Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 16:36:49.403
d98fa99f-6ff7-466d-9c1d-fa8ba6fdcf8f	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/45cbbffe-490c-48e8-bc82-92788f362b81/execution-guard-debug", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T16:36:55.512Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 16:36:55.513
be865f50-b278-42e3-b25e-38872d61997a	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T16:43:08.896Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 16:43:08.898
9ffe64f7-4fbe-4e58-b322-55b243b72945	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T16:43:08.909Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 16:43:08.91
7ac9349e-e4a7-46bc-99f7-1d8e67f1a929	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/dry-run-bling", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-22T16:52:03.675Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 16:52:03.676
65420ced-6df9-48e1-beb2-226315d8da7c	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/dry-run-bling", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-22T16:53:06.363Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-22 16:53:06.364
f5ea931b-020b-4657-b890-3c4dd7600976	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-payload-debug", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T12:01:01.412Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 12:01:01.42
208e0a06-2d23-4f34-a4d4-221e3bd2966a	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/raw-data-debug", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T12:39:27.192Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 12:39:27.198
82ef18b4-5917-4b3c-8fe8-2cf72d69f8ec	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-payload-debug", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T12:40:19.748Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 12:40:19.749
efcc8cbb-00cd-4eeb-9dfd-1db14125344f	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-verification", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T12:41:22.552Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 12:41:22.553
d2fa7073-5d44-486e-ac23-ffc961738c95	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/45cbbffe-490c-48e8-bc82-92788f362b81/execution-guard-debug", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T12:41:32.457Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 12:41:32.458
1301e27d-32f9-4a27-8a00-f7c1d2a39b79	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T12:41:46.557Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 12:41:46.558
ca94fd9b-5c11-4e42-81c8-890b60e1e28e	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T12:41:46.560Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 12:41:46.561
9cea685e-e03d-41ba-8918-c172386aa2c2	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T12:42:32.467Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 12:42:32.468
4ae7752e-f68a-4f60-99fe-240138c1de53	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T12:42:32.470Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 12:42:32.471
8c77cd55-d443-4d77-95de-3adf5898ce32	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/real-order-pilot/SEU_ACCOUNT_ID/magazord-orders/0012605146661/bling-payload-debug", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-25T13:04:22.243Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 13:04:22.246
f6bf2046-d3bc-4a23-8567-0e7e3e5b62bf	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/SEU_ACCOUNT_ID/magazord-orders/0012605146661/bling-payload-debug", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T13:04:50.063Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 13:04:50.064
ed086c35-b540-495c-8f5d-3ee5d812dfeb	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-payload-debug", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-25T13:05:31.909Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 13:05:31.91
38fcdb11-8520-4605-9f3e-8138084b0cac	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-payload-debug", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T13:05:47.384Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 13:05:47.385
049eaf5f-63c0-4662-b8b5-93071ee80125	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-verification", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T13:07:04.243Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 13:07:04.245
91339362-3332-4c6c-a3d5-8bc5e71081d9	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/readiness", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T13:07:10.321Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 13:07:10.322
0a0159fd-fc73-4bdd-8e3c-ed3f039239f5	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/45cbbffe-490c-48e8-bc82-92788f362b81/execution-guard-debug", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T13:07:47.325Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 13:07:47.327
22e8e3de-054a-4273-99cc-b34174cd7962	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/ready-for-real", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T13:07:52.359Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 13:07:52.36
45d2f62c-d68e-4c36-aebc-56554f2a91b8	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execution-preview", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T13:09:02.668Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 13:09:02.669
5060a7a6-9ca2-4400-88b1-863cf3929e67	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T13:09:17.298Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 13:09:17.299
819bc7e5-691a-4455-a313-b46418235977	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T13:09:17.301Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 13:09:17.302
41855742-cb59-4871-8bd7-2a3ca70ce3ba	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-verification", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T13:10:08.266Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 13:10:08.267
6223af07-55b1-4a23-9f0f-592cf74c1373	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-verification", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T14:06:02.380Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 14:06:02.385
fcb93101-5e6f-4993-ab81-07c61f9347e5	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-payload-debug", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T14:09:46.046Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 14:09:46.047
e8d18b37-6085-4ad2-8c3e-e37f42c473cc	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/45cbbffe-490c-48e8-bc82-92788f362b81/execution-guard-debug", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T14:09:54.999Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 14:09:55
3403dc26-11c0-4083-a79a-90375d447594	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-verification", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T14:11:38.383Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 14:11:38.384
af7cffa1-3de8-4e2b-b135-a574d83a2cb5	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T14:12:30.037Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 14:12:30.038
b5a8bf4e-599f-4920-b185-33e3cfe61597	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T14:12:30.040Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 14:12:30.04
412cc798-763a-4aa5-b84b-65f73f55c306	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-verification", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-25T14:12:36.667Z", "userAgentHash": "2efe31d10f76c485332c7bf4dba8fe8272eb4cb7f5e35d544dc126eb3bf993be"}	2026-05-25 14:12:36.668
07aaae58-6e56-4cf7-9054-e5863dbb09c6	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T14:13:15.238Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 14:13:15.239
b4277366-dd66-42bb-9f86-906cbb7286d1	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T14:13:15.254Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 14:13:15.255
bf393e4f-c980-40c2-b53b-da917d9696c7	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-payload-debug", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T17:49:29.064Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 17:49:29.081
1ea3a797-23e4-498b-8494-429fc0fc45c2	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-verification", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T17:49:39.767Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 17:49:39.768
9167a0ec-cac8-4aea-9050-2afda19abec6	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/45cbbffe-490c-48e8-bc82-92788f362b81/execution-guard-debug", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T17:49:48.369Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 17:49:48.372
ece1a533-eed8-45b1-81b7-bcbc1f32ce80	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/bling/contacts/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/by-document/07685079364", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T17:51:14.860Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 17:51:14.862
9c862399-5f1f-4b30-b627-422bb7265448	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-payload-debug", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T17:51:25.455Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 17:51:25.456
cd60c31b-e199-4242-a6d8-f72b1619be65	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/bling/contacts/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/by-document/07685079364", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T17:52:47.565Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 17:52:47.567
af6590a8-4f6d-470a-afa4-63c0e149e950	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-payload-debug", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T17:53:07.566Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 17:53:07.567
d5f893e7-2acb-4dce-9460-eb1748f338ee	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-contact-preview", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T18:24:13.840Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 18:24:13.845
b4017b3b-6b7a-4bf0-b597-c25264187d77	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/dry-run-bling-contact", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T18:24:19.669Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 18:24:19.67
309e1acb-626e-4d6a-897c-7222ab25f936	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/upsert-one-real-contact", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T18:24:25.971Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 18:24:25.972
a340970a-338a-4e49-b92b-a2a4b53ef748	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/upsert-one-real-contact", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T18:24:25.975Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 18:24:25.975
2701b7ab-ba2e-4336-b452-ca7898548ae0	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-payload-debug", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T18:24:32.056Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 18:24:32.058
048f6f16-64a7-4135-bb46-b20243859cd9	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-contact-preview", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T18:48:31.705Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 18:48:31.711
6ce19af4-2a18-4cf3-bca3-6fee1810c5da	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/dry-run-bling-contact", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T18:49:44.606Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 18:49:44.607
e0e285e5-499e-49cd-af0b-72ce7ed64c45	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/upsert-one-real-contact", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T18:49:51.538Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 18:49:51.539
ae7973d3-bacc-42d1-8034-e8c3d0ee1c7c	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/upsert-one-real-contact", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T18:49:51.543Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 18:49:51.544
9e9d5152-e45c-4eaf-9425-32f3fa6b5546	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/dry-run-bling-contact", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T18:50:37.120Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 18:50:37.122
54b8f560-766e-4527-95f1-5d931ac97cbd	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/upsert-one-real-contact", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T18:50:42.059Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 18:50:42.06
a824d0c5-880b-4ed5-9dc5-96c29e086e60	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/upsert-one-real-contact", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T18:50:42.062Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 18:50:42.062
1726bc2d-6e90-4e99-9b9a-60e9f7c3323c	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-contact-verification", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T18:50:51.634Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 18:50:51.635
0620d892-595b-4356-9e14-61399c3ca045	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-payload-debug", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T18:50:56.973Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 18:50:56.974
81b4f8ff-b219-4106-b09f-19229f8bbfed	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-contact-verification", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T18:59:21.556Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 18:59:21.557
599c98e2-52d0-4383-94ea-114d1d984ab5	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-contact-preview", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T19:14:30.013Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 19:14:30.016
f9445ca9-b47f-4fc5-a904-5763deea8db4	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/dry-run-bling-contact", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T19:14:36.381Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 19:14:36.383
184db07b-b0b7-48ae-8404-dc844a09c465	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/upsert-one-real-contact", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T19:14:50.260Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 19:14:50.261
cb3b56a1-40b6-4b8a-b763-65c3d3276eb5	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/upsert-one-real-contact", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T19:14:50.263Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 19:14:50.264
95806356-8d4b-4987-858b-08451b9e3b9f	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-contact-verification", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T19:15:47.336Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 19:15:47.337
8935c724-7604-465e-94d5-e96fa1625f61	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-contact-verification", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T19:14:40.976Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 19:14:40.977
8513ba7b-d612-4b1c-b771-f9388446f8fd	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-payload-debug", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T19:16:16.258Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 19:16:16.259
ecab7730-6121-4cde-ab6c-d250fac528ca	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-verification", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T19:18:06.738Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 19:18:06.739
6dd301b2-43fa-41f1-845b-08c3f013d541	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-controlled/runs/45cbbffe-490c-48e8-bc82-92788f362b81/execution-guard-debug", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T19:18:11.640Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 19:18:11.641
de9248de-77d6-4c08-bc48-f4e5cd83a5f6	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T19:19:21.043Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 19:19:21.044
af3b4e8a-bceb-4125-be61-71dbade91ca9	admin_sensitive_operation_accessed	Admin auth event: SUCCESS	{"path": "/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T19:19:21.047Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 19:19:21.048
79409826-5f32-41ad-b965-07e2c6745f21	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-verification", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T19:19:36.215Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 19:19:36.216
2e15a5aa-26f6-4531-890a-d7870be868bc	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/bling/orders/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/by-id/25902929271", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T19:21:35.364Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 19:21:35.365
e6deb391-08b9-4883-a1c9-7a19c249e44e	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-verification", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T19:23:17.750Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 19:23:17.751
ef9bd41a-3ff6-4466-85c5-e8be20bc803d	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/bling/orders/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/by-id/25902929271", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T19:39:54.668Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 19:39:54.672
b3b81c85-adef-43ee-9125-facd1c4324fb	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/final-report", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T20:03:50.275Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 20:03:50.278
2bfdff93-5345-42db-8940-84503ebbcce1	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/final-report", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-25T20:04:43.565Z", "userAgentHash": "2efe31d10f76c485332c7bf4dba8fe8272eb4cb7f5e35d544dc126eb3bf993be"}	2026-05-25 20:04:43.567
b172bc79-14d8-4845-9183-769c3965e6bb	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/routing-debug", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T22:39:04.165Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 22:39:04.167
428b430c-b5b3-4c59-a798-ff9adf76d0d5	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/order-routing/rules/preview", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T22:39:08.131Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 22:39:08.133
d41f0fac-eaa3-437d-9701-f85eee39f05a	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/order-routing/config-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-25T23:57:27.120Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-25 23:57:27.124
4d7d5f8b-7fee-4495-841f-c606206f41ae	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/order-routing/config-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T00:27:27.089Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 00:27:27.092
d531dcff-8004-403f-a7d7-efc849bf10f6	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/order-routing/rules/preview", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T00:29:50.967Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 00:29:50.968
d041a242-474e-4a4f-8810-b3f237833fa2	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/order-routing/rules/preview", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T00:29:54.874Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 00:29:54.876
1bfbec03-ed2f-413c-b001-668eef5127dc	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/order-routing/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/split-preview", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T01:35:35.184Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 01:35:35.19
2418ac79-1e3b-4b54-b13d-a700bd06df2d	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/split-preview", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T01:35:38.376Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 01:35:38.377
e5bb7c90-e9ea-493a-aae1-41a0a8978e5e	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/order-routing/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/split-preview", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-26T11:33:42.545Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 11:33:42.547
5bdf0fd9-dd48-4430-9647-0aa0c61457cc	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/order-sub-mappings/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/draft-preview", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-26T11:33:52.400Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 11:33:52.401
c7990fb3-7970-4cd5-91c4-a095f1c1e1f3	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/order-routing/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/split-preview", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T11:34:32.352Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 11:34:32.354
3b73097d-53b2-473f-ab8a-59e6de088a9a	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/order-sub-mappings/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T11:34:42.935Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 11:34:42.937
6b16721b-a42f-48cd-99a7-e4cf826e893a	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/order-sub-mappings/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/readiness", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T11:34:51.273Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 11:34:51.275
4693e627-a5ff-4f2c-b23c-f5266b321132	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/order-sub-mappings/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/create-drafts-from-split", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T11:34:55.401Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 11:34:55.402
0f94aef5-4f9d-409e-94f1-67035d3a2cbb	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/order-sub-mappings/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T11:48:36.492Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 11:48:36.493
a17cda98-451d-43b9-904c-54df734f7b3c	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/order-sub-mappings/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/readiness", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T11:48:38.941Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 11:48:38.942
2d66b829-787d-446a-9ccf-77bc8d1a7660	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/order-sub-mappings/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/suborders/f49aa44c-28fe-4dcd-846f-17a70b8c42a4/execution-preview", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T11:49:34.957Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 11:49:34.957
a1ace6c8-eb52-49a1-9f33-d84ce10b88e6	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/order-sub-mappings/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/suborders/f49aa44c-28fe-4dcd-846f-17a70b8c42a4/execute-one-suborder-real", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T11:49:38.161Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 11:49:38.162
b2286a6b-82f2-41d7-8ff5-ee7d441932f8	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/raw-data-debug", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T12:47:58.996Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 12:47:59.013
53637714-20f6-44e8-aeab-85abbcf77e71	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/magazord/catalog/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/products/PRODUTO_ID_AQUI/deposit-debug", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T12:54:52.272Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 12:54:52.276
0246f224-7bd0-47a8-85a6-1dd713b8f96a	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/magazord/catalog/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/products/58381/deposit-debug", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T13:00:48.522Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 13:00:48.524
d011dec5-56be-476f-b372-8f29840abcbb	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/magazord/catalog/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/products/73161/deposit-debug", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T13:00:52.778Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 13:00:52.78
eb5a2815-f99c-458a-96b6-a096de5cc1f1	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/magazord/catalog/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/products/79729/deposit-debug", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T13:00:56.070Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 13:00:56.071
194ba28b-e72b-4a5b-97be-7f463724201e	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/magazord/catalog/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/products/58381/deposit-debug", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T13:15:25.583Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 13:15:25.586
8d92583b-2ced-4b53-ab19-4c717478ab7d	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/magazord/catalog/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/products/73161/deposit-debug", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T13:15:29.310Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 13:15:29.311
34765cbb-cb63-4c8e-88f6-7f3a915787b7	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/magazord/catalog/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/products/79729/deposit-debug", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T13:15:32.593Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 13:15:32.594
8839b707-c33a-4ae8-b9cb-be2aa25dd90f	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/magazord/catalog/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/products/58381/deposit-debug", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T13:17:40.084Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 13:17:40.087
a3f08895-d4e5-46d3-a6b1-d9424da07a95	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/magazord/catalog/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/deposit-path-probe", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T13:28:59.455Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 13:28:59.459
cf397afc-f8fb-49dc-8071-21d451a1db53	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/magazord/catalog/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/deposit-path-probe", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T13:29:08.065Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 13:29:08.067
dbb93a05-12a8-4b4b-8dcb-e070f08659e6	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/magazord/catalog/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/deposit-path-probe", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T13:29:13.471Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 13:29:13.472
b44f27cc-2239-4321-af81-347b318f3bbe	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/stock-movement/prepare", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T14:07:21.363Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 14:07:21.368
0d28f06d-d756-40e3-9436-8a686be0f7c4	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/candidates", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T17:03:34.970Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 17:03:34.973
2741c791-74a7-4b40-878c-5444020e5569	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/prepare-full-pilot-package", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T17:05:32.583Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 17:05:32.59
6e01300b-bd59-4d9c-8200-8d17683449e8	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/prepare-magazord-payload", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T17:17:01.659Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 17:17:01.713
401a7cdf-8402-476d-a125-b1878d202f03	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/candidates", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T17:36:15.516Z", "authMethod": "API_KEY", "userAgentHash": "4fa36102b1f228f6798e89e76da2c71d252f570fd75c903a7bfab0e5f607bed8"}	2026-05-26 17:36:15.519
7dba7ade-8249-48eb-8189-2900ba7fd814	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/prepare-magazord-payload", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T17:36:16.707Z", "authMethod": "API_KEY", "userAgentHash": "4fa36102b1f228f6798e89e76da2c71d252f570fd75c903a7bfab0e5f607bed8"}	2026-05-26 17:36:16.709
c3d28e80-ab9e-49aa-9ea1-a6f96c5c6d74	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/prepare-full-pilot-package", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T17:36:17.797Z", "authMethod": "API_KEY", "userAgentHash": "4fa36102b1f228f6798e89e76da2c71d252f570fd75c903a7bfab0e5f607bed8"}	2026-05-26 17:36:17.798
f2c85c73-7fa9-42b8-b00d-0f07adf4fb55	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/prepare-full-pilot-package", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T18:11:34.369Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 18:11:34.375
d67744c1-efcb-42ae-9930-955af02eae23	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/prepare-full-pilot-package", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T18:26:26.291Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 18:26:26.293
59e7c168-f3d0-466a-98c2-0f9bf29376f3	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/mapping-readiness", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T18:29:20.675Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 18:29:20.676
2ad6f6e5-6469-4a7f-9a96-ef3b733bc8b4	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/prepare-full-pilot-package", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T18:29:25.556Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 18:29:25.557
9524042e-a5a5-4016-b7b2-bdcb7c2d773b	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/mapping-plan", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T19:06:29.434Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 19:06:29.438
7bf6dc46-3be9-4da4-84a8-c3d8d59df6ac	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/catalog/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/categories", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T19:07:02.470Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 19:07:02.472
dc889058-6a33-49db-8b18-36849aae05fb	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/catalog/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/brands", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T19:07:10.973Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 19:07:10.974
119b7c82-e6c5-4773-b4a0-14bd759c9040	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/categories/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T19:21:25.176Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 19:21:25.179
11b369c6-0aa1-48d0-9830-91154f35ffd3	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/categories/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T19:21:31.761Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 19:21:31.762
e29ef6ac-ba65-40a1-8915-266fa38e4af1	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/brands/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T19:21:34.887Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 19:21:34.888
bbbe2321-de93-4183-b83c-4277c3b7685e	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/category-brand-path-probe", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T19:21:38.708Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 19:21:38.709
b1b220ce-d53e-4bea-a45a-97b356283781	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/category-mappings/preview", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T19:30:31.849Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 19:30:31.851
69e1189e-f265-402e-95d6-b16ceb3a7d43	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/brand-mappings/preview", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T19:30:35.473Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 19:30:35.474
d2ea8067-0384-47b6-90df-913d3d2fdb35	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/category-mappings/create-local", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T19:31:21.337Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 19:31:21.338
4b67ffe3-503b-4b01-b0e3-8569e0cb327e	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/brand-mappings/create-local", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T19:31:26.389Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 19:31:26.39
9f01e8a9-6f58-48f4-9b8e-92e3c448ef3c	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/prepare-full-pilot-package", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T19:31:28.873Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 19:31:28.874
0f9f4aff-c45f-4da1-8edd-1f2529d8bb31	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/prepare-full-pilot-package", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T20:38:11.725Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 20:38:11.74
11ab1949-444a-46d7-b8fc-8c2c4cb7f2ab	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/prepare-full-pilot-package", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T21:34:39.168Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 21:34:39.172
8b55762c-9467-4790-a5f9-e309038b79be	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-verification", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T22:36:07.826Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 22:36:07.839
cb52ddf6-fff5-48aa-91a4-c6f1931f9581	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-verification", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T22:58:00.052Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 22:58:00.054
252c3bb8-c448-4bdf-a395-6f15416ac214	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/final-preflight", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T23:44:55.416Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 23:44:55.424
9b95f79a-e186-4165-b70e-8bacf43f244e	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/final-preflight", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-26T23:45:02.496Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-26 23:45:02.497
06f9b394-a6ed-4d86-aa73-8a151eaeb8be	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/stock-movement-real-contract-preview", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T03:05:39.022Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 03:05:39.027
727a6fa9-c072-4ca2-bcae-e0e0dba1f9b8	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/stock-movement/allowlist-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T03:17:32.948Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 03:17:32.952
d91c2647-0de7-49fc-b66a-a9f9fcef9f96	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/stock-movement/allowlist-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T03:30:08.121Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 03:30:08.129
e5a37d43-8d15-46ff-9493-8288e9727f3d	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/stock-movement/allowlist-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T03:31:51.857Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 03:31:51.86
bd98e035-1422-4cc2-8634-0527b7ff7351	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/came-catalog/stock-movement/allowlist-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-27T03:37:16.302Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 03:37:16.304
17054a00-56c4-48a3-9c96-81b8402de933	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/came-catalog/stock-movement/allowlist-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-27T03:40:01.133Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 03:40:01.136
4b3b8141-04e7-4bd2-b6e8-abf594c9a0cb	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/stock-movement/allowlist-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T03:40:31.433Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 03:40:31.435
d9c41a1f-1055-497a-88ec-20779515c54e	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/stock-movement/allowlist-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T03:42:22.912Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 03:42:22.916
35dbfed8-77d9-46e2-a201-ef48e330e1db	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/stock-movement/allowlist-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T03:43:44.692Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 03:43:44.696
00a3e06e-b50e-4037-bb76-bdb4b93a9b4e	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/stock-movement/allowlist-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T03:47:07.397Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 03:47:07.4
29144f96-4ee6-4971-a027-5f32332fdca2	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/stock-movement/allowlist-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T03:49:26.364Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 03:49:26.368
5c217867-edd7-41d2-920b-93d925955af1	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/final-preflight", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T03:50:41.488Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 03:50:41.489
8a997ba6-057b-48a3-a9f6-f1ec5e5376a6	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/stock-movement-real-contract-preview", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T03:50:45.585Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 03:50:45.586
58fdd585-d067-4cda-8eb8-520aafb58565	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/stock-movement/execute-real-controlled", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T10:24:39.226Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 10:24:39.232
88c37e95-8157-41cb-8650-645ed5bc3874	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/stock-movement/execute-real-controlled", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T11:15:06.529Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 11:15:06.532
4ea06363-dddb-436c-981c-4c3ee1def150	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/stock-movement/execute-real-controlled", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T11:15:23.099Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 11:15:23.102
18900be9-82bf-4e00-8beb-1001b2f3a854	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/stock-movement/verification", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T11:15:27.546Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 11:15:27.547
75a843b7-a432-4687-b776-dc244ba4f292	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/stock-movement/allowlist-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T11:25:11.710Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 11:25:11.713
00e8400f-f0fb-4f47-a87f-5011caf22aa4	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/stock-movement/execute-real-controlled", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T11:26:06.338Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 11:26:06.339
cab99d81-ca86-46de-9580-f1fbf6694919	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/stock-movement/verification", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T11:26:48.930Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 11:26:48.934
1595f812-32a5-4b1e-8a32-21919c7a10f9	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/stock-movement/allowlist-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T11:29:10.238Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 11:29:10.24
edc77393-fc82-48c1-842d-4ed7a0fb1cd6	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/stock-movement/allowlist-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T11:50:59.278Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 11:50:59.279
e6b780b0-56c6-4283-96b4-0f64dbfc995b	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/came-catalog/stock-movement/repair-uncertain-idempotency", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-27T12:04:55.544Z", "userAgentHash": "4fa36102b1f228f6798e89e76da2c71d252f570fd75c903a7bfab0e5f607bed8"}	2026-05-27 12:04:55.546
c5f11700-df12-46b4-896b-4edea0d948a8	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/stock-movement/execute-real-controlled", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T12:42:22.253Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 12:42:22.257
6df35532-e1e3-4023-9ea7-2688174914f6	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/stock-movement/verification", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T12:42:27.727Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 12:42:27.728
48dfee2f-c37a-4073-a25e-dae802504b8d	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/product-real/allowlist-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T13:06:14.053Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 13:06:14.055
7de97e9e-ccfb-4988-b36d-0db6efec6d90	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/product-real-contract-preview", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T13:06:18.181Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 13:06:18.182
e189f244-380d-4635-a778-497e852d16a0	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/product/execute-real-controlled", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T13:06:24.313Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 13:06:24.314
716a2875-ece9-4209-97df-3eb33daea657	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/product/verification", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T13:06:30.488Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 13:06:30.489
8df9c097-bc74-41dd-95be-0ee3c3fb9bfc	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/product-real/allowlist-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T13:13:27.715Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 13:13:27.718
53db747a-110c-4b87-b37b-c497931091ad	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/product-real/allowlist-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T13:15:01.758Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 13:15:01.762
efb71ac1-c569-416a-8f4d-1cfe7a24d69c	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/product-real/allowlist-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T13:21:48.250Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 13:21:48.254
1e209d8b-6a1a-45b3-a334-dd300f02527c	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/product/execute-real-controlled", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T13:22:40.856Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 13:22:40.857
3fd297b0-1007-40bb-8139-ef8f73bac138	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/product-real-contract-preview", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T13:40:58.724Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 13:40:58.726
b221e0f4-d1a7-4885-9ec0-d51c69a3dbf9	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/product/execute-real-controlled", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T13:41:05.146Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 13:41:05.146
1e1571c3-833b-44e3-acfb-96f9e6434d98	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/product/execute-real-controlled", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T14:04:25.498Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 14:04:25.502
86d7ed0d-f0cb-42d6-9796-b30c7d1f24fb	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/product-real/allowlist-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T14:28:17.769Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 14:28:17.778
abfe669d-aeeb-405e-a4f1-8dbfd5acad38	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/product/execute-real-controlled", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T14:28:25.855Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 14:28:25.856
5158a0e3-782e-427c-9586-4972dbd6b68d	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/product/verification", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T14:28:57.212Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 14:28:57.215
6df06101-7031-4827-bee8-6f75ca85ab94	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/product-real/allowlist-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T15:06:56.412Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 15:06:56.416
8c781519-acf2-41a0-8735-a683ef98c6ba	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/product/execute-real-controlled", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T15:07:04.600Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 15:07:04.601
1b7af2ff-a8b0-460e-9386-0894cc809e84	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/came-catalog/product-real/allowlist-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-27T16:35:36.985Z", "userAgentHash": "4fa36102b1f228f6798e89e76da2c71d252f570fd75c903a7bfab0e5f607bed8"}	2026-05-27 16:35:36.988
6b2d8ee1-8807-4f7d-aa11-9fb591543f77	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/came-catalog/product-real/allowlist-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-27T16:35:47.488Z", "userAgentHash": "4fa36102b1f228f6798e89e76da2c71d252f570fd75c903a7bfab0e5f607bed8"}	2026-05-27 16:35:47.489
54a95366-552d-4390-b5be-c76bcc04b17e	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/product-real/allowlist-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T16:41:19.547Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 16:41:19.551
c007d9c7-03d6-4945-8dd8-f583d0d3fb0a	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/product-real/allowlist-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T17:23:25.267Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 17:23:25.271
37840264-d15a-4004-96bf-3bbedff7b845	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/product/execute-real-controlled", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T17:29:01.025Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 17:29:01.027
9d438ee1-8515-44c3-8a71-f659415458ea	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/product/uncertain-attempt-report", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T18:36:51.046Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 18:36:51.049
2d099496-7b6b-4a1a-8518-92bc041ac25d	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/product/verification", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T18:36:55.446Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 18:36:55.447
416aefea-bce3-4f96-a44a-3d7159a60050	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/product/provider-lookup", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-27T18:37:02.511Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-27 18:37:02.512
f022b661-a441-43ad-903f-e4ecc8de8607	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/came-catalog/bling-products/16654503584/came-catalog-plan", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-27T19:37:39.587Z", "userAgentHash": "4fa36102b1f228f6798e89e76da2c71d252f570fd75c903a7bfab0e5f607bed8"}	2026-05-27 19:37:39.589
01ee4782-82e3-40c8-9a85-f255587b8565	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/came-catalog/bling-products/16654503584/product/execute-real-controlled", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-27T19:37:39.732Z", "userAgentHash": "4fa36102b1f228f6798e89e76da2c71d252f570fd75c903a7bfab0e5f607bed8"}	2026-05-27 19:37:39.733
cc7a5d7e-9ae1-4dd2-964f-c3823c02aecd	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/came-catalog-plan", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T01:13:19.569Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 01:13:19.579
3010b1a7-55ae-4974-86be-6c93ed65cdf6	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/product/execute-real-controlled", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T01:13:34.512Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 01:13:34.513
042d2d15-0bc5-4960-a71c-7c91c6ccbf90	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/parent-product/execute-real-controlled", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T01:13:42.142Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 01:13:42.143
171ce2b3-33dc-4dd9-9e7c-43711c8c355e	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/product-derivative/execute-real-controlled", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T01:13:46.477Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 01:13:46.478
cb97d513-c926-49c8-9456-a07d95cb9d32	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/requirements-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T10:10:38.476Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 10:10:38.49
9a5f9dc2-9ce3-4341-a318-d3a743253f5e	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/stores/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T10:10:44.415Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 10:10:44.417
6032a0aa-892d-4846-abf5-8ca393dd303b	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/stores/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T10:10:55.724Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 10:10:55.726
5bcef981-693a-4c0a-b6c2-3fb1368626eb	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/derivations/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T10:11:06.499Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 10:11:06.5
9b6dc85c-895c-4144-ac5a-b9eb99396624	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/derivations/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T10:11:10.514Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 10:11:10.515
714c51f5-c9cf-47b9-bd68-32b74a9a5fed	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/derivations/COLOQUE_ID_DERIVACAO_TAMANHO/items/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T10:11:14.721Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 10:11:14.722
75b2a176-83ca-4e70-8f9e-8c0f5fceb080	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/derivations/COLOQUE_ID_DERIVACAO_COR/items/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T10:11:19.471Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 10:11:19.472
d9c230f7-4101-4116-be2f-50d0947dac07	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/documented-endpoints", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T10:35:22.153Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 10:35:22.156
6efcad7e-5369-4366-b9a9-622fe4633ec5	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/stores/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T10:35:25.979Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 10:35:25.98
f3449bc0-411e-4e5c-bead-ba949bad8621	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/stores/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T10:35:30.156Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 10:35:30.157
60054924-b7b5-4560-82bb-58b4d95dae25	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/documented-endpoints", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T10:35:56.371Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 10:35:56.375
6e275f1e-dae8-4371-9edc-51baaff7bbf6	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/stores/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T10:35:58.879Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 10:35:58.88
01c30aeb-a7fa-4506-99a2-ee4f5c8acd0d	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/stores/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T10:36:06.958Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 10:36:06.959
4927555e-2b8b-4243-9248-08aa8e26f775	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/derivations/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T10:36:11.546Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 10:36:11.548
3a55d46a-3eb1-4882-8ead-0a49335524a6	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/derivations/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T10:36:22.535Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 10:36:22.536
5886a8c7-990e-4cd9-b593-6b1797e591c7	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/derivations/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T10:36:25.872Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 10:36:25.873
0d065ac5-695c-4633-9638-388efd3ba61b	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/derivations/ID_DERIVACAO_TAMANHO/items/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T10:36:29.289Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 10:36:29.29
e9fb199b-4170-4da1-a0f3-c155b13a7050	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/derivations/ID_DERIVACAO_COR/items/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T10:36:32.817Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 10:36:32.818
dbac53fd-31aa-42e2-b4c2-89cd0054fe96	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/came-catalog/magazord/stores/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-28T10:42:05.407Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 10:42:05.408
169f4b0f-e83a-4c59-a618-186d9ebba7f4	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/came-catalog/magazord/stores/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-28T10:42:27.679Z", "userAgentHash": "600d9393b9e8e1360ad388543c39353028049cb9df324ba27f8cc5cf7aebda3c"}	2026-05-28 10:42:27.683
86718b0a-ef5d-4996-89cd-b20ef3945286	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/came-catalog/magazord/stores/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-28T10:42:31.888Z", "userAgentHash": "9edf57cbc564dc506f6433c32bfd3252ba0e275159f7a704e54fda3cdedb1a79"}	2026-05-28 10:42:31.89
a376a181-7849-4549-9b1d-a6f05cb3193e	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/system-info", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-28T10:42:31.894Z", "userAgentHash": "9edf57cbc564dc506f6433c32bfd3252ba0e275159f7a704e54fda3cdedb1a79"}	2026-05-28 10:42:31.895
13cbff68-2afa-4f0a-96f7-4fd267c2387c	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/integration-accounts", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-28T10:42:31.906Z", "userAgentHash": "9edf57cbc564dc506f6433c32bfd3252ba0e275159f7a704e54fda3cdedb1a79"}	2026-05-28 10:42:31.908
92cf3196-0f20-40a2-9ce1-a8cb88029be6	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/integration-accounts/%7Bid%7D/readiness", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-28T10:42:31.911Z", "userAgentHash": "9edf57cbc564dc506f6433c32bfd3252ba0e275159f7a704e54fda3cdedb1a79"}	2026-05-28 10:42:31.912
11137183-3f77-4b5b-bd85-6fbbe1c85d43	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/http-client-info", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-28T10:42:31.915Z", "userAgentHash": "9edf57cbc564dc506f6433c32bfd3252ba0e275159f7a704e54fda3cdedb1a79"}	2026-05-28 10:42:31.916
0b162ac4-1c1e-4cf9-b666-a856c3abe7a0	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/bling/auth/%7BaccountId%7D/status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-28T10:42:31.973Z", "userAgentHash": "9edf57cbc564dc506f6433c32bfd3252ba0e275159f7a704e54fda3cdedb1a79"}	2026-05-28 10:42:31.974
967b81a0-48a0-46a5-b60e-32209761010d	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/bling/auth/%7BaccountId%7D/authorize-url", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-28T10:42:31.974Z", "userAgentHash": "9edf57cbc564dc506f6433c32bfd3252ba0e275159f7a704e54fda3cdedb1a79"}	2026-05-28 10:42:31.975
2406a482-0097-4cd2-a01d-558c9a40d9bd	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/stores/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T10:46:18.773Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 10:46:18.777
0d6e1fd7-868a-4fda-801b-ba52a91ac6fd	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/derivations/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T10:46:18.794Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 10:46:18.795
d44943c5-93e1-492f-ba63-2540198b76ff	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/derivations/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T10:46:32.074Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 10:46:32.076
debe2312-91db-494a-ae82-fa1640874594	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/derivations/2/items/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T10:46:32.126Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 10:46:32.127
4c5937d4-bb88-4324-b801-0d23cc4b3068	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/derivations/1/items/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T10:46:32.217Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 10:46:32.218
5ee2fd7e-88d6-4423-a565-e04fe143f8e1	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/requirements-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T11:48:53.916Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 11:48:53.92
bf1531a1-74b3-4ba7-8cbb-f85d9d6de187	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/requirements-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T11:51:14.011Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 11:51:14.016
98673f78-e5fc-4888-b404-97bf73d4643f	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/stores/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T11:51:16.632Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 11:51:16.633
0f4a5640-4206-4dec-b040-31bf146ed329	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/derivations/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T11:51:20.507Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 11:51:20.508
268be237-8ba1-4b03-bfde-0b7890ab2ee9	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/derivations/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T11:51:24.334Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 11:51:24.336
73a858b2-500c-4a40-b856-9dbcaf7b0744	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/derivations/2/items/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T11:51:32.108Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 11:51:32.109
bb457b38-3f3a-496c-a584-509099c39eb7	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/derivations/2/items/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T11:51:36.357Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 11:51:36.358
e0eaeda0-fc43-4e19-8417-e042caa13b2c	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/derivations/1/items/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T11:51:40.481Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 11:51:40.482
124452c4-6757-49ff-89e5-b5e81cb6a9d8	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/derivations/1/items/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T11:51:43.863Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 11:51:43.864
306e552e-db84-4c4e-a321-38267af84566	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/derivations/2/items/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T11:53:11.841Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 11:53:11.843
a94dcd3e-966c-4c22-b727-f3a7b378b087	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/derivations/2/items/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T11:53:15.428Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 11:53:15.429
0751a28b-bb49-44fc-a9e3-682fe5edcad3	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/derivations/1/items/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T11:53:19.087Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 11:53:19.088
100c2aff-a485-4ad5-a5a3-49a839a88e94	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/derivations/1/items/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T11:53:22.374Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 11:53:22.375
f0963f18-eab1-4fd0-a633-617aa80c3e13	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/came-catalog-plan", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T11:55:28.915Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 11:55:28.916
17e42fe3-5047-4037-91f9-e5cc0228e1e8	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/parent-product/execute-real-controlled", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T12:00:40.742Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 12:00:40.743
e6bda146-5f1d-4e33-a5be-e168a7dfb3b2	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/magazord/stores/search", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T12:02:32.015Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 12:02:32.016
042f479c-cdf0-4d13-b7ed-f555b61b8a17	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/came-catalog-plan", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T12:02:49.645Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 12:02:49.646
b49bfecf-1d5c-4caf-95ac-fe200992ed43	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/parent-product/execute-real-controlled", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T12:04:13.228Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 12:04:13.229
cfd095bd-1629-4465-8119-0060ee02ff82	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/product-derivative/execute-real-controlled", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T12:04:16.959Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 12:04:16.96
98acdac2-4025-42d9-a764-324d2a8574dc	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/requirements-status", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T12:07:45.270Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 12:07:45.274
1e376d8d-4a60-4fbe-ad1a-d61f0552ee4d	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/came-catalog-plan", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T12:09:16.598Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 12:09:16.599
25b2bb1c-f66d-4f2b-b6da-aac0f819b989	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/parent-product/execute-real-controlled", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T12:09:40.174Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 12:09:40.176
9a4061df-b0c7-4589-b97e-5d9ffc55a87d	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/product-derivative/execute-real-controlled", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T12:09:44.992Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 12:09:44.993
152f368b-595a-4ddb-b911-967bf7bb33ab	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/came-catalog/bling-products/16654503584/parent-product/verification", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-28T13:26:35.384Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 13:26:35.386
539f9499-04a2-415d-b994-65aee148f06d	admin_auth_failed	Admin auth event: FAILED	{"path": "/admin/came-catalog/bling-products/16654503584/parent-product/verification", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "reason": "ADMIN_AUTH_FAILURE", "scopes": [], "status": "FAILED", "timestamp": "2026-05-28T13:26:48.398Z", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 13:26:48.4
9c201beb-2950-444d-a8a5-1fcf62a18f89	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/parent-product/verification", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "GET", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T13:26:56.752Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 13:26:56.753
d4575539-b41b-4ba2-a0f9-6c034fe74ae8	admin_auth_success	Admin auth event: SUCCESS	{"path": "/admin/came-catalog/bling-products/16654503584/parent-product/execute-real-controlled", "ipHash": "85b139d3e2498a48bbcbf54ed3d0ac0fd2c3c04261155f9017e1498d5ca9a1ac", "method": "POST", "scopes": ["admin:read", "admin:write"], "status": "SUCCESS", "timestamp": "2026-05-28T13:27:07.979Z", "authMethod": "API_KEY", "userAgentHash": "f01167580b06b3dd85152c5062e7230e012f7534e9f8c8d768eb1d00e2f4ca1a"}	2026-05-28 13:27:07.98
\.


--
-- Data for Name: _prisma_migrations; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public._prisma_migrations (id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count) FROM stdin;
d7ffe89e-10a3-4b0a-9d4b-01e8f833fcc2	17f465a9f4ddaaaebeccf8445d660a338f30d9c45e65cc63b1709abbc53f372f	2026-05-15 11:51:03.53708+00	20260515000000_init	\N	\N	2026-05-15 11:51:03.521351+00	1
2202e6bb-6097-49b9-925c-3c0749d8029c	b2e113973101969258a15d8a2b3f4a06b8fc1a84ee3c7b5c1e3a89904b3879cc	2026-05-20 10:50:34.994492+00	20260520090000_add_real_pilot	\N	\N	2026-05-20 10:50:34.937263+00	1
44de357e-2919-4d8b-9ae2-a53c18750ee9	0bae6477f539aa1ed6b07f73a90908069a791e5ec649637f722ad0ca601e750f	2026-05-15 11:51:03.727926+00	20260515010000_core_domain_model	\N	\N	2026-05-15 11:51:03.539102+00	1
907b3d56-06f2-4ee9-8a68-06b319f5df6c	b195e4e2a00584da50cded575483ac3108353c76519cd8a2d3864527ec34aa55	2026-05-15 13:23:11.304421+00	20260515020000_bling_oauth	\N	\N	2026-05-15 13:23:11.257452+00	1
b571b6ff-a74b-4cfe-ac40-1db73689369b	d1f6cf26068d0a24c3528ed9bd589e745fa836b6b6a4c38be46ff3e380352990	2026-05-15 14:18:40.560465+00	20260515030000_magazord_base_client	\N	\N	2026-05-15 14:18:40.550952+00	1
00696878-3349-47f5-bd2d-b1166789019e	2118fb16c433aa690bdae0f7a776bad11709fe47250abe462ec4219585e5850d	2026-05-20 19:46:51.517813+00	20260520120000_first_real_order_wizard	\N	\N	2026-05-20 19:46:51.423562+00	1
2ec4e533-3d65-47ab-bea8-4136879ebd20	a12e344f7679b53a9d33f45e07b12c1a14bc6042f6b45b7f3ed027839b211ea0	2026-05-15 14:53:27.438771+00	20260515040000_catalog_base	\N	\N	2026-05-15 14:53:27.343469+00	1
ffb0f046-a68b-4ea0-9152-346bf2a11519	cf444aad01ee0ae599096ec675339a06de2ebafb87bbca85d2c1d5585b3670bb	2026-05-15 15:01:03.749305+00	20260515150103	\N	\N	2026-05-15 15:01:03.740994+00	1
0a621e64-3799-460d-b01c-71038849035c	0e6026b02c1080a015730afd573a1b9b9898e95facf2625dcedca995f20f4844	2026-05-17 05:19:33.009099+00	20260517051932_product_image_mapping	\N	\N	2026-05-17 05:19:32.960681+00	1
38dc445a-f9cf-41e0-af47-541e803ad462	2851ace83eaad8aafa7b03f6d869e925410fbd6f5d966634c790d2754f7bf932	2026-05-26 02:39:23.028528+00	20260526023231_order_sub_mapping	\N	\N	2026-05-26 02:39:22.97543+00	1
eb714cf9-ed05-499f-bc2b-1ded9dd25945	5f7c0e74624108d6b8a5953d771aeb2fdb0e0bc4e41828dd476f3f805b156a0e	2026-05-17 12:31:06.988613+00	20260517120000_product_price_sync	\N	\N	2026-05-17 12:31:06.961629+00	1
4184199b-cbda-47d7-924a-dbc8dd625d2e	4f94326f0e6b1a9641a80c790a19a0cb0eb7bbf5958fc4c51b35bbaadbf1b0f2	2026-05-17 13:20:13.102556+00	20260517130000_product_stock_sync	\N	\N	2026-05-17 13:20:13.0765+00	1
c7bc9b9b-ba09-42d6-b9c4-4745015e089e	1bc4360d987cd9d43171247d95381e37b48654c34fa2e26ff0756dc4cbf6937d	2026-05-17 23:31:04.063119+00	20260517160000_magazord_orders_preparation	\N	\N	2026-05-17 23:31:04.021843+00	1
a3d3b9ef-c178-41cb-8771-b8a03d07e910	81b2343cd6a4e7342c1ba6080f38c6ddea4b416e7bcb6360eb5d81e6a51f48f5	2026-05-18 12:33:37.646273+00	20260518180000_bling_invoices_preparation	\N	\N	2026-05-18 12:33:37.623353+00	1
256472f9-05ce-4cfc-85f0-4d3d17b12ffc	8020fc2a4099aafe6e684b7882f546b8668d040f302579005ed27d3c956aa012	2026-05-18 17:53:44.871996+00	20260518130000_fiscal_events_sync	\N	\N	2026-05-18 17:53:44.835724+00	1
09ef65ce-d7aa-4d0e-b392-dea5baebb254	043f39388f3da092af0b804c1ad334db921e12f1df8d61b44db019006d62e1d3	2026-05-18 22:56:56.757054+00	20260518220000_magazord_order_polling	\N	\N	2026-05-18 22:56:56.702343+00	1
\.


--
-- Name: AttributeMapping AttributeMapping_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."AttributeMapping"
    ADD CONSTRAINT "AttributeMapping_pkey" PRIMARY KEY (id);


--
-- Name: BlingOAuthState BlingOAuthState_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."BlingOAuthState"
    ADD CONSTRAINT "BlingOAuthState_pkey" PRIMARY KEY (id);


--
-- Name: BrandMapping BrandMapping_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."BrandMapping"
    ADD CONSTRAINT "BrandMapping_pkey" PRIMARY KEY (id);


--
-- Name: CancellationEvent CancellationEvent_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."CancellationEvent"
    ADD CONSTRAINT "CancellationEvent_pkey" PRIMARY KEY (id);


--
-- Name: CategoryAttributeMapping CategoryAttributeMapping_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."CategoryAttributeMapping"
    ADD CONSTRAINT "CategoryAttributeMapping_pkey" PRIMARY KEY (id);


--
-- Name: CategoryMapping CategoryMapping_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."CategoryMapping"
    ADD CONSTRAINT "CategoryMapping_pkey" PRIMARY KEY (id);


--
-- Name: FirstRealOrderWizardSession FirstRealOrderWizardSession_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."FirstRealOrderWizardSession"
    ADD CONSTRAINT "FirstRealOrderWizardSession_pkey" PRIMARY KEY (id);


--
-- Name: IdempotencyKey IdempotencyKey_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."IdempotencyKey"
    ADD CONSTRAINT "IdempotencyKey_pkey" PRIMARY KEY (id);


--
-- Name: IntegrationAccount IntegrationAccount_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."IntegrationAccount"
    ADD CONSTRAINT "IntegrationAccount_pkey" PRIMARY KEY (id);


--
-- Name: InvoiceMapping InvoiceMapping_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."InvoiceMapping"
    ADD CONSTRAINT "InvoiceMapping_pkey" PRIMARY KEY (id);


--
-- Name: JobAttempt JobAttempt_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."JobAttempt"
    ADD CONSTRAINT "JobAttempt_pkey" PRIMARY KEY (id);


--
-- Name: OrderItemMapping OrderItemMapping_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."OrderItemMapping"
    ADD CONSTRAINT "OrderItemMapping_pkey" PRIMARY KEY (id);


--
-- Name: OrderMapping OrderMapping_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."OrderMapping"
    ADD CONSTRAINT "OrderMapping_pkey" PRIMARY KEY (id);


--
-- Name: OrderSubMapping OrderSubMapping_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."OrderSubMapping"
    ADD CONSTRAINT "OrderSubMapping_pkey" PRIMARY KEY (id);


--
-- Name: PilotRunStep PilotRunStep_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."PilotRunStep"
    ADD CONSTRAINT "PilotRunStep_pkey" PRIMARY KEY (id);


--
-- Name: PilotRun PilotRun_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."PilotRun"
    ADD CONSTRAINT "PilotRun_pkey" PRIMARY KEY (id);


--
-- Name: PollingCursor PollingCursor_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."PollingCursor"
    ADD CONSTRAINT "PollingCursor_pkey" PRIMARY KEY (id);


--
-- Name: PollingRun PollingRun_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."PollingRun"
    ADD CONSTRAINT "PollingRun_pkey" PRIMARY KEY (id);


--
-- Name: PriceSyncHistory PriceSyncHistory_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."PriceSyncHistory"
    ADD CONSTRAINT "PriceSyncHistory_pkey" PRIMARY KEY (id);


--
-- Name: ProductImageMapping ProductImageMapping_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ProductImageMapping"
    ADD CONSTRAINT "ProductImageMapping_pkey" PRIMARY KEY (id);


--
-- Name: ProductMapping ProductMapping_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ProductMapping"
    ADD CONSTRAINT "ProductMapping_pkey" PRIMARY KEY (id);


--
-- Name: ProductVariationMapping ProductVariationMapping_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ProductVariationMapping"
    ADD CONSTRAINT "ProductVariationMapping_pkey" PRIMARY KEY (id);


--
-- Name: StockSyncHistory StockSyncHistory_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."StockSyncHistory"
    ADD CONSTRAINT "StockSyncHistory_pkey" PRIMARY KEY (id);


--
-- Name: SyncLog SyncLog_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."SyncLog"
    ADD CONSTRAINT "SyncLog_pkey" PRIMARY KEY (id);


--
-- Name: SystemEvent SystemEvent_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."SystemEvent"
    ADD CONSTRAINT "SystemEvent_pkey" PRIMARY KEY (id);


--
-- Name: _prisma_migrations _prisma_migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public._prisma_migrations
    ADD CONSTRAINT _prisma_migrations_pkey PRIMARY KEY (id);


--
-- Name: AttributeMapping_accountId_blingAttributeId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "AttributeMapping_accountId_blingAttributeId_idx" ON public."AttributeMapping" USING btree ("accountId", "blingAttributeId");


--
-- Name: AttributeMapping_accountId_magazordAttributeId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "AttributeMapping_accountId_magazordAttributeId_idx" ON public."AttributeMapping" USING btree ("accountId", "magazordAttributeId");


--
-- Name: AttributeMapping_accountId_normalizedName_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "AttributeMapping_accountId_normalizedName_key" ON public."AttributeMapping" USING btree ("accountId", "normalizedName");


--
-- Name: AttributeMapping_syncStatus_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "AttributeMapping_syncStatus_idx" ON public."AttributeMapping" USING btree ("syncStatus");


--
-- Name: BlingOAuthState_accountId_stateHash_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "BlingOAuthState_accountId_stateHash_key" ON public."BlingOAuthState" USING btree ("accountId", "stateHash");


--
-- Name: BlingOAuthState_expiresAt_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "BlingOAuthState_expiresAt_idx" ON public."BlingOAuthState" USING btree ("expiresAt");


--
-- Name: BlingOAuthState_stateHash_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "BlingOAuthState_stateHash_idx" ON public."BlingOAuthState" USING btree ("stateHash");


--
-- Name: BlingOAuthState_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "BlingOAuthState_status_idx" ON public."BlingOAuthState" USING btree (status);


--
-- Name: BrandMapping_accountId_blingBrandId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "BrandMapping_accountId_blingBrandId_idx" ON public."BrandMapping" USING btree ("accountId", "blingBrandId");


--
-- Name: BrandMapping_accountId_magazordBrandId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "BrandMapping_accountId_magazordBrandId_idx" ON public."BrandMapping" USING btree ("accountId", "magazordBrandId");


--
-- Name: BrandMapping_accountId_normalizedName_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "BrandMapping_accountId_normalizedName_key" ON public."BrandMapping" USING btree ("accountId", "normalizedName");


--
-- Name: BrandMapping_syncStatus_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "BrandMapping_syncStatus_idx" ON public."BrandMapping" USING btree ("syncStatus");


--
-- Name: CancellationEvent_accessKey_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "CancellationEvent_accessKey_idx" ON public."CancellationEvent" USING btree ("accessKey");


--
-- Name: CancellationEvent_accountId_blingInvoiceId_eventType_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "CancellationEvent_accountId_blingInvoiceId_eventType_key" ON public."CancellationEvent" USING btree ("accountId", "blingInvoiceId", "eventType");


--
-- Name: CancellationEvent_accountId_eventType_accessKey_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "CancellationEvent_accountId_eventType_accessKey_key" ON public."CancellationEvent" USING btree ("accountId", "eventType", "accessKey");


--
-- Name: CancellationEvent_accountId_externalEventId_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "CancellationEvent_accountId_externalEventId_key" ON public."CancellationEvent" USING btree ("accountId", "externalEventId");


--
-- Name: CancellationEvent_accountId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "CancellationEvent_accountId_idx" ON public."CancellationEvent" USING btree ("accountId");


--
-- Name: CancellationEvent_eventType_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "CancellationEvent_eventType_idx" ON public."CancellationEvent" USING btree ("eventType");


--
-- Name: CancellationEvent_invoiceMappingId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "CancellationEvent_invoiceMappingId_idx" ON public."CancellationEvent" USING btree ("invoiceMappingId");


--
-- Name: CancellationEvent_orderMappingId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "CancellationEvent_orderMappingId_idx" ON public."CancellationEvent" USING btree ("orderMappingId");


--
-- Name: CancellationEvent_sourceHash_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "CancellationEvent_sourceHash_idx" ON public."CancellationEvent" USING btree ("sourceHash");


--
-- Name: CancellationEvent_syncStatus_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "CancellationEvent_syncStatus_idx" ON public."CancellationEvent" USING btree ("syncStatus");


--
-- Name: CancellationEvent_targetHash_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "CancellationEvent_targetHash_idx" ON public."CancellationEvent" USING btree ("targetHash");


--
-- Name: CategoryAttributeMapping_accountId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "CategoryAttributeMapping_accountId_idx" ON public."CategoryAttributeMapping" USING btree ("accountId");


--
-- Name: CategoryAttributeMapping_attributeMappingId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "CategoryAttributeMapping_attributeMappingId_idx" ON public."CategoryAttributeMapping" USING btree ("attributeMappingId");


--
-- Name: CategoryAttributeMapping_categoryMappingId_attributeMapping_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "CategoryAttributeMapping_categoryMappingId_attributeMapping_key" ON public."CategoryAttributeMapping" USING btree ("categoryMappingId", "attributeMappingId");


--
-- Name: CategoryAttributeMapping_categoryMappingId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "CategoryAttributeMapping_categoryMappingId_idx" ON public."CategoryAttributeMapping" USING btree ("categoryMappingId");


--
-- Name: CategoryMapping_accountId_blingCategoryId_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "CategoryMapping_accountId_blingCategoryId_key" ON public."CategoryMapping" USING btree ("accountId", "blingCategoryId");


--
-- Name: CategoryMapping_accountId_magazordCategoryId_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "CategoryMapping_accountId_magazordCategoryId_key" ON public."CategoryMapping" USING btree ("accountId", "magazordCategoryId");


--
-- Name: CategoryMapping_accountId_normalizedName_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "CategoryMapping_accountId_normalizedName_idx" ON public."CategoryMapping" USING btree ("accountId", "normalizedName");


--
-- Name: CategoryMapping_accountId_normalizedPath_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "CategoryMapping_accountId_normalizedPath_key" ON public."CategoryMapping" USING btree ("accountId", "normalizedPath");


--
-- Name: CategoryMapping_syncStatus_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "CategoryMapping_syncStatus_idx" ON public."CategoryMapping" USING btree ("syncStatus");


--
-- Name: FirstRealOrderWizardSession_accountId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "FirstRealOrderWizardSession_accountId_idx" ON public."FirstRealOrderWizardSession" USING btree ("accountId");


--
-- Name: FirstRealOrderWizardSession_createdAt_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "FirstRealOrderWizardSession_createdAt_idx" ON public."FirstRealOrderWizardSession" USING btree ("createdAt");


--
-- Name: FirstRealOrderWizardSession_magazordOrderId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "FirstRealOrderWizardSession_magazordOrderId_idx" ON public."FirstRealOrderWizardSession" USING btree ("magazordOrderId");


--
-- Name: FirstRealOrderWizardSession_mode_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "FirstRealOrderWizardSession_mode_idx" ON public."FirstRealOrderWizardSession" USING btree (mode);


--
-- Name: FirstRealOrderWizardSession_pilotRunId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "FirstRealOrderWizardSession_pilotRunId_idx" ON public."FirstRealOrderWizardSession" USING btree ("pilotRunId");


--
-- Name: FirstRealOrderWizardSession_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "FirstRealOrderWizardSession_status_idx" ON public."FirstRealOrderWizardSession" USING btree (status);


--
-- Name: IdempotencyKey_accountId_scope_key_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "IdempotencyKey_accountId_scope_key_key" ON public."IdempotencyKey" USING btree ("accountId", scope, key);


--
-- Name: IdempotencyKey_expiresAt_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "IdempotencyKey_expiresAt_idx" ON public."IdempotencyKey" USING btree ("expiresAt");


--
-- Name: IdempotencyKey_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "IdempotencyKey_status_idx" ON public."IdempotencyKey" USING btree (status);


--
-- Name: IntegrationAccount_slug_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "IntegrationAccount_slug_key" ON public."IntegrationAccount" USING btree (slug);


--
-- Name: InvoiceMapping_accountId_accessKey_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "InvoiceMapping_accountId_accessKey_key" ON public."InvoiceMapping" USING btree ("accountId", "accessKey");


--
-- Name: InvoiceMapping_accountId_blingInvoiceId_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "InvoiceMapping_accountId_blingInvoiceId_key" ON public."InvoiceMapping" USING btree ("accountId", "blingInvoiceId");


--
-- Name: InvoiceMapping_accountId_blingOrderId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "InvoiceMapping_accountId_blingOrderId_idx" ON public."InvoiceMapping" USING btree ("accountId", "blingOrderId");


--
-- Name: InvoiceMapping_orderMappingId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "InvoiceMapping_orderMappingId_idx" ON public."InvoiceMapping" USING btree ("orderMappingId");


--
-- Name: InvoiceMapping_sourceHash_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "InvoiceMapping_sourceHash_idx" ON public."InvoiceMapping" USING btree ("sourceHash");


--
-- Name: InvoiceMapping_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "InvoiceMapping_status_idx" ON public."InvoiceMapping" USING btree (status);


--
-- Name: InvoiceMapping_targetHash_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "InvoiceMapping_targetHash_idx" ON public."InvoiceMapping" USING btree ("targetHash");


--
-- Name: InvoiceMapping_xmlHash_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "InvoiceMapping_xmlHash_idx" ON public."InvoiceMapping" USING btree ("xmlHash");


--
-- Name: JobAttempt_accountId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "JobAttempt_accountId_idx" ON public."JobAttempt" USING btree ("accountId");


--
-- Name: JobAttempt_entity_entityId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "JobAttempt_entity_entityId_idx" ON public."JobAttempt" USING btree (entity, "entityId");


--
-- Name: JobAttempt_jobName_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "JobAttempt_jobName_idx" ON public."JobAttempt" USING btree ("jobName");


--
-- Name: JobAttempt_nextRetryAt_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "JobAttempt_nextRetryAt_idx" ON public."JobAttempt" USING btree ("nextRetryAt");


--
-- Name: JobAttempt_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "JobAttempt_status_idx" ON public."JobAttempt" USING btree (status);


--
-- Name: OrderItemMapping_accountId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "OrderItemMapping_accountId_idx" ON public."OrderItemMapping" USING btree ("accountId");


--
-- Name: OrderItemMapping_externalItemId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "OrderItemMapping_externalItemId_idx" ON public."OrderItemMapping" USING btree ("externalItemId");


--
-- Name: OrderItemMapping_orderMappingId_externalItemId_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "OrderItemMapping_orderMappingId_externalItemId_key" ON public."OrderItemMapping" USING btree ("orderMappingId", "externalItemId");


--
-- Name: OrderItemMapping_orderMappingId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "OrderItemMapping_orderMappingId_idx" ON public."OrderItemMapping" USING btree ("orderMappingId");


--
-- Name: OrderItemMapping_productMappingId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "OrderItemMapping_productMappingId_idx" ON public."OrderItemMapping" USING btree ("productMappingId");


--
-- Name: OrderItemMapping_sku_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "OrderItemMapping_sku_idx" ON public."OrderItemMapping" USING btree (sku);


--
-- Name: OrderItemMapping_variationMappingId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "OrderItemMapping_variationMappingId_idx" ON public."OrderItemMapping" USING btree ("variationMappingId");


--
-- Name: OrderMapping_accountId_blingOrderId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "OrderMapping_accountId_blingOrderId_idx" ON public."OrderMapping" USING btree ("accountId", "blingOrderId");


--
-- Name: OrderMapping_accountId_idempotencyKey_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "OrderMapping_accountId_idempotencyKey_key" ON public."OrderMapping" USING btree ("accountId", "idempotencyKey");


--
-- Name: OrderMapping_accountId_magazordOrderId_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "OrderMapping_accountId_magazordOrderId_key" ON public."OrderMapping" USING btree ("accountId", "magazordOrderId");


--
-- Name: OrderMapping_sourceHash_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "OrderMapping_sourceHash_idx" ON public."OrderMapping" USING btree ("sourceHash");


--
-- Name: OrderMapping_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "OrderMapping_status_idx" ON public."OrderMapping" USING btree (status);


--
-- Name: OrderMapping_syncStatus_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "OrderMapping_syncStatus_idx" ON public."OrderMapping" USING btree ("syncStatus");


--
-- Name: OrderMapping_targetHash_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "OrderMapping_targetHash_idx" ON public."OrderMapping" USING btree ("targetHash");


--
-- Name: OrderSubMapping_blingOrderId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "OrderSubMapping_blingOrderId_idx" ON public."OrderSubMapping" USING btree ("blingOrderId");


--
-- Name: OrderSubMapping_depositId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "OrderSubMapping_depositId_idx" ON public."OrderSubMapping" USING btree ("depositId");


--
-- Name: OrderSubMapping_sourceMagazordAccountId_magazordOrderId_de_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "OrderSubMapping_sourceMagazordAccountId_magazordOrderId_de_key" ON public."OrderSubMapping" USING btree ("sourceMagazordAccountId", "magazordOrderId", "depositId", "targetBlingAccountSlug");


--
-- Name: OrderSubMapping_sourceMagazordAccountId_magazordOrderId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "OrderSubMapping_sourceMagazordAccountId_magazordOrderId_idx" ON public."OrderSubMapping" USING btree ("sourceMagazordAccountId", "magazordOrderId");


--
-- Name: OrderSubMapping_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "OrderSubMapping_status_idx" ON public."OrderSubMapping" USING btree (status);


--
-- Name: OrderSubMapping_targetBlingAccountId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "OrderSubMapping_targetBlingAccountId_idx" ON public."OrderSubMapping" USING btree ("targetBlingAccountId");


--
-- Name: OrderSubMapping_targetBlingAccountSlug_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "OrderSubMapping_targetBlingAccountSlug_idx" ON public."OrderSubMapping" USING btree ("targetBlingAccountSlug");


--
-- Name: OrderSubMapping_targetBlingAccountSlug_numeroLoja_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "OrderSubMapping_targetBlingAccountSlug_numeroLoja_key" ON public."OrderSubMapping" USING btree ("targetBlingAccountSlug", "numeroLoja");


--
-- Name: PilotRunStep_pilotRunId_stepKey_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "PilotRunStep_pilotRunId_stepKey_key" ON public."PilotRunStep" USING btree ("pilotRunId", "stepKey");


--
-- Name: PilotRunStep_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "PilotRunStep_status_idx" ON public."PilotRunStep" USING btree (status);


--
-- Name: PilotRunStep_stepKey_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "PilotRunStep_stepKey_idx" ON public."PilotRunStep" USING btree ("stepKey");


--
-- Name: PilotRun_accountId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "PilotRun_accountId_idx" ON public."PilotRun" USING btree ("accountId");


--
-- Name: PilotRun_createdAt_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "PilotRun_createdAt_idx" ON public."PilotRun" USING btree ("createdAt");


--
-- Name: PilotRun_mode_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "PilotRun_mode_idx" ON public."PilotRun" USING btree (mode);


--
-- Name: PilotRun_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "PilotRun_status_idx" ON public."PilotRun" USING btree (status);


--
-- Name: PollingCursor_accountId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "PollingCursor_accountId_idx" ON public."PollingCursor" USING btree ("accountId");


--
-- Name: PollingCursor_accountId_source_resource_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "PollingCursor_accountId_source_resource_key" ON public."PollingCursor" USING btree ("accountId", source, resource);


--
-- Name: PollingCursor_source_resource_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "PollingCursor_source_resource_idx" ON public."PollingCursor" USING btree (source, resource);


--
-- Name: PollingCursor_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "PollingCursor_status_idx" ON public."PollingCursor" USING btree (status);


--
-- Name: PollingRun_accountId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "PollingRun_accountId_idx" ON public."PollingRun" USING btree ("accountId");


--
-- Name: PollingRun_mode_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "PollingRun_mode_idx" ON public."PollingRun" USING btree (mode);


--
-- Name: PollingRun_source_resource_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "PollingRun_source_resource_idx" ON public."PollingRun" USING btree (source, resource);


--
-- Name: PollingRun_startedAt_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "PollingRun_startedAt_idx" ON public."PollingRun" USING btree ("startedAt");


--
-- Name: PollingRun_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "PollingRun_status_idx" ON public."PollingRun" USING btree (status);


--
-- Name: PriceSyncHistory_accountId_sku_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "PriceSyncHistory_accountId_sku_idx" ON public."PriceSyncHistory" USING btree ("accountId", sku);


--
-- Name: PriceSyncHistory_createdAt_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "PriceSyncHistory_createdAt_idx" ON public."PriceSyncHistory" USING btree ("createdAt");


--
-- Name: PriceSyncHistory_productMappingId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "PriceSyncHistory_productMappingId_idx" ON public."PriceSyncHistory" USING btree ("productMappingId");


--
-- Name: PriceSyncHistory_sourceHash_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "PriceSyncHistory_sourceHash_idx" ON public."PriceSyncHistory" USING btree ("sourceHash");


--
-- Name: PriceSyncHistory_targetHash_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "PriceSyncHistory_targetHash_idx" ON public."PriceSyncHistory" USING btree ("targetHash");


--
-- Name: PriceSyncHistory_variationMappingId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "PriceSyncHistory_variationMappingId_idx" ON public."PriceSyncHistory" USING btree ("variationMappingId");


--
-- Name: ProductImageMapping_accountId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "ProductImageMapping_accountId_idx" ON public."ProductImageMapping" USING btree ("accountId");


--
-- Name: ProductImageMapping_accountId_productMappingId_normalizedSo_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "ProductImageMapping_accountId_productMappingId_normalizedSo_key" ON public."ProductImageMapping" USING btree ("accountId", "productMappingId", "normalizedSourceUrl");


--
-- Name: ProductImageMapping_blingImageId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "ProductImageMapping_blingImageId_idx" ON public."ProductImageMapping" USING btree ("blingImageId");


--
-- Name: ProductImageMapping_magazordImageId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "ProductImageMapping_magazordImageId_idx" ON public."ProductImageMapping" USING btree ("magazordImageId");


--
-- Name: ProductImageMapping_position_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "ProductImageMapping_position_idx" ON public."ProductImageMapping" USING btree ("position");


--
-- Name: ProductImageMapping_productMappingId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "ProductImageMapping_productMappingId_idx" ON public."ProductImageMapping" USING btree ("productMappingId");


--
-- Name: ProductImageMapping_syncStatus_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "ProductImageMapping_syncStatus_idx" ON public."ProductImageMapping" USING btree ("syncStatus");


--
-- Name: ProductImageMapping_variationMappingId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "ProductImageMapping_variationMappingId_idx" ON public."ProductImageMapping" USING btree ("variationMappingId");


--
-- Name: ProductMapping_accountId_blingProductId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "ProductMapping_accountId_blingProductId_idx" ON public."ProductMapping" USING btree ("accountId", "blingProductId");


--
-- Name: ProductMapping_accountId_magazordProductId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "ProductMapping_accountId_magazordProductId_idx" ON public."ProductMapping" USING btree ("accountId", "magazordProductId");


--
-- Name: ProductMapping_accountId_sku_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "ProductMapping_accountId_sku_key" ON public."ProductMapping" USING btree ("accountId", sku);


--
-- Name: ProductMapping_syncStatus_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "ProductMapping_syncStatus_idx" ON public."ProductMapping" USING btree ("syncStatus");


--
-- Name: ProductVariationMapping_accountId_variationSku_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "ProductVariationMapping_accountId_variationSku_key" ON public."ProductVariationMapping" USING btree ("accountId", "variationSku");


--
-- Name: ProductVariationMapping_productMappingId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "ProductVariationMapping_productMappingId_idx" ON public."ProductVariationMapping" USING btree ("productMappingId");


--
-- Name: ProductVariationMapping_syncStatus_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "ProductVariationMapping_syncStatus_idx" ON public."ProductVariationMapping" USING btree ("syncStatus");


--
-- Name: StockSyncHistory_accountId_sku_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "StockSyncHistory_accountId_sku_idx" ON public."StockSyncHistory" USING btree ("accountId", sku);


--
-- Name: StockSyncHistory_createdAt_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "StockSyncHistory_createdAt_idx" ON public."StockSyncHistory" USING btree ("createdAt");


--
-- Name: StockSyncHistory_productMappingId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "StockSyncHistory_productMappingId_idx" ON public."StockSyncHistory" USING btree ("productMappingId");


--
-- Name: StockSyncHistory_sourceHash_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "StockSyncHistory_sourceHash_idx" ON public."StockSyncHistory" USING btree ("sourceHash");


--
-- Name: StockSyncHistory_targetHash_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "StockSyncHistory_targetHash_idx" ON public."StockSyncHistory" USING btree ("targetHash");


--
-- Name: StockSyncHistory_variationMappingId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "StockSyncHistory_variationMappingId_idx" ON public."StockSyncHistory" USING btree ("variationMappingId");


--
-- Name: StockSyncHistory_warehouseId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "StockSyncHistory_warehouseId_idx" ON public."StockSyncHistory" USING btree ("warehouseId");


--
-- Name: SyncLog_accountId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "SyncLog_accountId_idx" ON public."SyncLog" USING btree ("accountId");


--
-- Name: SyncLog_action_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "SyncLog_action_idx" ON public."SyncLog" USING btree (action);


--
-- Name: SyncLog_createdAt_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "SyncLog_createdAt_idx" ON public."SyncLog" USING btree ("createdAt");


--
-- Name: SyncLog_entity_entityId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "SyncLog_entity_entityId_idx" ON public."SyncLog" USING btree (entity, "entityId");


--
-- Name: SyncLog_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "SyncLog_status_idx" ON public."SyncLog" USING btree (status);


--
-- Name: SystemEvent_createdAt_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "SystemEvent_createdAt_idx" ON public."SystemEvent" USING btree ("createdAt");


--
-- Name: SystemEvent_type_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "SystemEvent_type_idx" ON public."SystemEvent" USING btree (type);


--
-- Name: AttributeMapping AttributeMapping_accountId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."AttributeMapping"
    ADD CONSTRAINT "AttributeMapping_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES public."IntegrationAccount"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: BlingOAuthState BlingOAuthState_accountId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."BlingOAuthState"
    ADD CONSTRAINT "BlingOAuthState_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES public."IntegrationAccount"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: BrandMapping BrandMapping_accountId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."BrandMapping"
    ADD CONSTRAINT "BrandMapping_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES public."IntegrationAccount"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: CancellationEvent CancellationEvent_accountId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."CancellationEvent"
    ADD CONSTRAINT "CancellationEvent_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES public."IntegrationAccount"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: CancellationEvent CancellationEvent_invoiceMappingId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."CancellationEvent"
    ADD CONSTRAINT "CancellationEvent_invoiceMappingId_fkey" FOREIGN KEY ("invoiceMappingId") REFERENCES public."InvoiceMapping"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: CancellationEvent CancellationEvent_orderMappingId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."CancellationEvent"
    ADD CONSTRAINT "CancellationEvent_orderMappingId_fkey" FOREIGN KEY ("orderMappingId") REFERENCES public."OrderMapping"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: CategoryAttributeMapping CategoryAttributeMapping_accountId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."CategoryAttributeMapping"
    ADD CONSTRAINT "CategoryAttributeMapping_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES public."IntegrationAccount"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: CategoryAttributeMapping CategoryAttributeMapping_attributeMappingId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."CategoryAttributeMapping"
    ADD CONSTRAINT "CategoryAttributeMapping_attributeMappingId_fkey" FOREIGN KEY ("attributeMappingId") REFERENCES public."AttributeMapping"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: CategoryAttributeMapping CategoryAttributeMapping_categoryMappingId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."CategoryAttributeMapping"
    ADD CONSTRAINT "CategoryAttributeMapping_categoryMappingId_fkey" FOREIGN KEY ("categoryMappingId") REFERENCES public."CategoryMapping"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: CategoryMapping CategoryMapping_accountId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."CategoryMapping"
    ADD CONSTRAINT "CategoryMapping_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES public."IntegrationAccount"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: FirstRealOrderWizardSession FirstRealOrderWizardSession_accountId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."FirstRealOrderWizardSession"
    ADD CONSTRAINT "FirstRealOrderWizardSession_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES public."IntegrationAccount"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: IdempotencyKey IdempotencyKey_accountId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."IdempotencyKey"
    ADD CONSTRAINT "IdempotencyKey_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES public."IntegrationAccount"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: InvoiceMapping InvoiceMapping_accountId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."InvoiceMapping"
    ADD CONSTRAINT "InvoiceMapping_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES public."IntegrationAccount"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: InvoiceMapping InvoiceMapping_orderMappingId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."InvoiceMapping"
    ADD CONSTRAINT "InvoiceMapping_orderMappingId_fkey" FOREIGN KEY ("orderMappingId") REFERENCES public."OrderMapping"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: JobAttempt JobAttempt_accountId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."JobAttempt"
    ADD CONSTRAINT "JobAttempt_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES public."IntegrationAccount"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: OrderItemMapping OrderItemMapping_orderMappingId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."OrderItemMapping"
    ADD CONSTRAINT "OrderItemMapping_orderMappingId_fkey" FOREIGN KEY ("orderMappingId") REFERENCES public."OrderMapping"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: OrderMapping OrderMapping_accountId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."OrderMapping"
    ADD CONSTRAINT "OrderMapping_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES public."IntegrationAccount"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: OrderSubMapping OrderSubMapping_sourceMagazordAccountId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."OrderSubMapping"
    ADD CONSTRAINT "OrderSubMapping_sourceMagazordAccountId_fkey" FOREIGN KEY ("sourceMagazordAccountId") REFERENCES public."IntegrationAccount"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: PilotRunStep PilotRunStep_pilotRunId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."PilotRunStep"
    ADD CONSTRAINT "PilotRunStep_pilotRunId_fkey" FOREIGN KEY ("pilotRunId") REFERENCES public."PilotRun"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: PilotRun PilotRun_accountId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."PilotRun"
    ADD CONSTRAINT "PilotRun_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES public."IntegrationAccount"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: PollingCursor PollingCursor_accountId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."PollingCursor"
    ADD CONSTRAINT "PollingCursor_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES public."IntegrationAccount"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: PollingRun PollingRun_accountId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."PollingRun"
    ADD CONSTRAINT "PollingRun_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES public."IntegrationAccount"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: PriceSyncHistory PriceSyncHistory_accountId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."PriceSyncHistory"
    ADD CONSTRAINT "PriceSyncHistory_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES public."IntegrationAccount"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: ProductImageMapping ProductImageMapping_accountId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ProductImageMapping"
    ADD CONSTRAINT "ProductImageMapping_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES public."IntegrationAccount"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: ProductImageMapping ProductImageMapping_productMappingId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ProductImageMapping"
    ADD CONSTRAINT "ProductImageMapping_productMappingId_fkey" FOREIGN KEY ("productMappingId") REFERENCES public."ProductMapping"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: ProductImageMapping ProductImageMapping_variationMappingId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ProductImageMapping"
    ADD CONSTRAINT "ProductImageMapping_variationMappingId_fkey" FOREIGN KEY ("variationMappingId") REFERENCES public."ProductVariationMapping"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: ProductMapping ProductMapping_accountId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ProductMapping"
    ADD CONSTRAINT "ProductMapping_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES public."IntegrationAccount"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: ProductVariationMapping ProductVariationMapping_accountId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ProductVariationMapping"
    ADD CONSTRAINT "ProductVariationMapping_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES public."IntegrationAccount"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: ProductVariationMapping ProductVariationMapping_productMappingId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ProductVariationMapping"
    ADD CONSTRAINT "ProductVariationMapping_productMappingId_fkey" FOREIGN KEY ("productMappingId") REFERENCES public."ProductMapping"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: StockSyncHistory StockSyncHistory_accountId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."StockSyncHistory"
    ADD CONSTRAINT "StockSyncHistory_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES public."IntegrationAccount"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: SyncLog SyncLog_accountId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."SyncLog"
    ADD CONSTRAINT "SyncLog_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES public."IntegrationAccount"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- PostgreSQL database dump complete
--

\unrestrict pOE3ddlBCy8uIEa02dk9dM5gBWupatQAphgof06IrOKvoI1l6ahiQ8bRepBT8K8

