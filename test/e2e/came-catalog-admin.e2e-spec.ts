import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { CameCatalogAdminController } from '../../src/admin/came-catalog-admin.controller';
import { CameCatalogPrepService } from '../../src/domain/products/came-catalog-prep.service';
import { CameMagazordCatalogSearchService } from '../../src/domain/products/came-magazord-catalog-search.service';
import { CameStockMovementPrepService } from '../../src/domain/products/came-stock-movement-prep.service';
import { setupApplication } from '../../src/setup-application';

describe('CAME catalog admin e2e', () => {
  let app: INestApplication;
  const cameCatalog = {
    getStatus: jest.fn().mockResolvedValue({
      accountId: 'dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66',
      accountSlug: 'loja-real-oauth',
      targetDepositId: '251',
      blingOAuthReady: true,
      magazordAuthReady: true,
      magazordWriteEnabled: false,
      productSyncRealEnabled: false,
      blockers: ['MAGAZORD_DEPOSIT_MAPPING_NOT_CONFIRMED'],
      warnings: [],
      writesPerformed: false,
    }),
    listCandidates: jest.fn().mockResolvedValue({
      sourceBlingAccountSlug: 'loja-real-oauth',
      limit: 5,
      count: 1,
      candidates: [{ blingProductId: 'bling-prod-1', sku: 'CAME-SKU-001' }],
      writesPerformed: false,
    }),
    prepareMagazordPayload: jest.fn().mockResolvedValue({
      sourceBlingAccountSlug: 'loja-real-oauth',
      blingProductId: 'bling-prod-1',
      sku: 'CAME-SKU-001',
      targetDepositId: '251',
      magazordPayloadPreview: { codigo: 'CAME-SKU-001' },
      pavaniProductReferenceEvidence: { productId: '58381', confidence: 'FOUND_IN_ORDER_ONLY' },
      productDepositMappingHypothesis: {
        likelyWritePath: 'UNKNOWN',
        recommendedNextAction: 'Confirmar contrato Magazord antes de escrita real.',
        recommendedBlockers: [
          'MAGAZORD_DEPOSIT_MAPPING_NOT_CONFIRMED',
          'MAGAZORD_PRODUCT_DEPOSIT_FIELD_UNKNOWN',
        ],
      },
      depositDiscoveryDiagnostics: {
        confidence: 'FOUND_IN_ORDER_ONLY',
        pathBlockers: [],
      },
      depositPathProbeSummary: {
        recommended: true,
        nextDiagnosticEndpoint:
          '/admin/magazord/catalog/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/deposit-path-probe',
      },
      productReadDiagnostics: {
        attempted: true,
        found: false,
        errorCode: 'MAGAZORD_PRODUCT_NOT_FOUND',
      },
      stockReadDiagnostics: {
        attempted: true,
        found: false,
        errorCode: 'MAGAZORD_STOCK_NOT_FOUND',
      },
      depositWritePathCandidate: 'STOCK_MOVEMENT',
      likelyWritePath: 'STOCK_MOVEMENT',
      confidence: 'DOCS_SUPPORT_STOCK_DEPOSIT_FIELD',
      stockMovementPreview: {
        targetDepositId: '251',
        requiresDerivativeCode: true,
        requestPreview: {
          method: 'POST',
          providerPath: '/v1/estoque',
          wouldSendBody: true,
        },
        readyForRealMagazordStockWrite: false,
        writesPerformed: false,
        providerWritesPerformed: false,
      },
      nextRecommendedAction: 'Confirmar contrato Magazord antes de escrita real.',
      blockers: ['MAGAZORD_DEPOSIT_MAPPING_NOT_CONFIRMED'],
      readyForRealMagazordWrite: false,
      writesPerformed: false,
    }),
    prepareFullPilotPackage: jest.fn().mockResolvedValue({
      sourceBlingAccountSlug: 'loja-real-oauth',
      sourceBlingAccountId: 'dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66',
      targetDepositId: 251,
      selectedBlingProduct: {
        id: 'bling-prod-1',
        sku: 'CAME-SKU-001',
        nome: 'Tenis CAME Kids',
      },
      productPayloadPreview: { codigo: 'CAME-SKU-001' },
      pricePayloadPreview: { sku: 'CAME-SKU-001', preco: 99.9 },
      stockMovementPreview: {
        providerPath: '/v1/estoque',
        payloadPreview: { produto: 'CAME-SKU-001', deposito: 251 },
        requestPreview: {
          method: 'POST',
          providerPath: '/v1/estoque',
          wouldSendBody: true,
        },
      },
      skuSanitization: {
        originalSku: 'CAME-SKU-001',
        normalizedSku: 'CAME-SKU-001',
        derivativeCodeCandidate: 'CAME-SKU-001',
      },
      stockPolicy: {
        blingStockRaw: 5,
        quantityForStockDryRun: 1,
        willNeverUseNegativeStockForMagazord: true,
      },
      productPayloadValidation: {
        valid: false,
        errors: [
          {
            field: 'categoriaId',
            code: 'CATEGORY_MAPPING_MISSING',
            message: 'Categoria Magazord nao resolvida para o produto CAME.',
            severity: 'BLOCKER',
          },
        ],
        warnings: [],
      },
      canonicalMappingDiagnostics: {
        attempted: true,
        usedFallback: false,
        sourceRawKeys: ['id', 'codigo', 'nome'],
        missingFields: [],
        invalidFields: [],
        normalizedFields: ['codigo', 'nome', 'preco', 'ativo'],
        recoverable: true,
      },
      categoryMappingDiagnostics: {
        existingCategoryMappingFound: false,
        blockers: ['CATEGORY_MAPPING_MISSING'],
      },
      brandMappingDiagnostics: {
        existingBrandMappingFound: false,
        blockers: ['BRAND_MAPPING_MISSING'],
      },
      operatorActionChecklist: [
        { id: 'CONFIRM_DERIVATIVE_CODE', status: 'PENDING' },
        { id: 'PREPARE_CATEGORY_MAPPING', status: 'PENDING' },
        { id: 'PREPARE_BRAND_MAPPING', status: 'PENDING' },
      ],
      readiness: {
        readyForDryRun: false,
        readyForRealMagazordProductWrite: false,
        readyForRealMagazordStockWrite: false,
        executionAllowed: false,
        blockers: ['CAME_STOCK_MOVEMENT_REAL_DISABLED'],
        warnings: [],
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    finalPreflight: jest.fn().mockResolvedValue({
      selectedBlingProduct: {
        id: 'bling-prod-1',
        sku: 'CAME-SKU-001',
        nome: 'Tenis CAME Kids',
      },
      productPayloadPreview: { codigo: 'CAME-SKU-001' },
      variationPayloadPreview: [],
      pricePayloadPreview: { sku: 'CAME-SKU-001', preco: 99.9 },
      stockMovementPreview: {
        providerPath: '/v1/estoque',
        payloadPreview: { produto: 'CAME-SKU-001', deposito: 251, quantidade: 1 },
      },
      mappingSummary: {
        categoryReady: true,
        brandReady: true,
        derivativeCodeCandidate: 'CAME-SKU-001',
        targetDepositId: 251,
      },
      canonicalMappingDiagnostics: { attempted: true, usedFallback: false },
      categoryMappingDiagnostics: { existingCategoryMappingFound: true },
      brandMappingDiagnostics: { existingBrandMappingFound: true },
      finalPreflight: {
        stage: 'READY_FOR_FUTURE_REAL_CONTROLLED_PROMPT',
        readyForRealProductWrite: false,
        readyForRealStockWrite: false,
        readyForFutureControlledExecution: true,
        executionAllowed: false,
        blockers: ['CAME_PRODUCT_REAL_WRITE_DISABLED', 'CAME_STOCK_MOVEMENT_REAL_DISABLED'],
        warnings: ['MAGAZORD_STOCK_MOVEMENT_ORIGIN_REQUIRES_PROVIDER_CONFIRMATION'],
        confirmations: [
          { id: 'CONFIRM_DERIVATIVE_CODE', status: 'DONE' },
          { id: 'CONFIRM_INITIAL_STOCK_QUANTITY', status: 'DONE' },
        ],
        operatorActionChecklist: [
          { id: 'CONFIRM_DERIVATIVE_CODE', status: 'DONE' },
          { id: 'CONFIRM_INITIAL_STOCK_QUANTITY', status: 'DONE' },
        ],
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    stockMovementRealContractPreview: jest.fn().mockResolvedValue({
      providerPath: '/v1/estoque',
      method: 'POST',
      payloadPreview: { produto: 'CAME-SKU-001', deposito: 251, quantidade: 1 },
      requestPreview: {
        method: 'POST',
        providerPath: '/v1/estoque',
        wouldSendBody: true,
      },
      antiAccidentalWrite: {
        providerWritesPerformed: false,
        writesPerformed: false,
        realEndpointAvailable: false,
        realExecutionImplemented: false,
      },
      requiredFutureFlags: {
        allowedOriginMovements: {
          env: 'CAME_STOCK_MOVEMENT_ALLOWED_ORIGIN_MOVEMENTS',
          mustInclude: '1',
          configuredValues: [],
        },
      },
      requiredConfirmationPhrase: 'I_UNDERSTAND_THIS_MOVES_REAL_MAGAZORD_STOCK_FOR_CAME_251',
      blockers: ['CAME_STOCK_MOVEMENT_REAL_DISABLED'],
      warnings: [],
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    getStockMovementAllowlistStatus: jest.fn().mockReturnValue({
      cameStockMovementRealEnabled: false,
      allowedDerivativeCodes: [],
      allowedDepositIds: ['251'],
      allowedOriginMovements: [],
      targetPilot: {
        blingProductId: '16654503584',
        derivativeCode: 'vestido-gatinho-fluflu-cinza-04',
        targetDepositId: 251,
        originMovementCandidate: 1,
      },
      pilotAllowlistStatus: {
        derivativeCodeAllowed: false,
        depositAllowed: true,
        originMovementAllowed: false,
        readyForRealStockWrite: false,
        executionAllowed: false,
      },
      blockers: [
        'CAME_STOCK_MOVEMENT_REAL_DISABLED',
        'CAME_STOCK_MOVEMENT_DERIVATIVE_CODE_NOT_ALLOWED',
        'MAGAZORD_STOCK_MOVEMENT_ORIGIN_NOT_ALLOWED_BY_CONFIG',
      ],
      warnings: [],
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    executeStockMovementRealControlled: jest.fn().mockResolvedValue({
      executionBlocked: true,
      blockers: ['CAME_STOCK_MOVEMENT_REAL_DISABLED'],
      payloadPreview: {
        produto: 'CAME-SKU-001',
        deposito: 251,
        quantidade: 1,
        tipo: 1,
        tipoOperacao: 1,
        origemMovimento: 1,
      },
      requestPreview: {
        method: 'POST',
        providerPath: '/v1/estoque',
        wouldSendBody: true,
      },
      idempotencyPreview: {
        key: 'CAME_STOCK_MOVEMENT:account:16654503584:CAME-SKU-001:251:1:1:1',
        wouldUseForRealExecution: true,
        existingExecutionFound: false,
        executionAlreadyPerformed: false,
      },
      antiAccidentalWrite: {
        providerWritesPerformed: false,
        writesPerformed: false,
        blockedBeforeProviderCall: true,
        realEnabled: false,
      },
      requiredFutureAction: {
        setEnv: ['CAME_STOCK_MOVEMENT_REAL_ENABLED=true'],
        keepAllowlists: [
          'CAME_STOCK_MOVEMENT_ALLOWED_DERIVATIVE_CODES includes CAME-SKU-001',
          'CAME_STOCK_MOVEMENT_ALLOWED_DEPOSIT_IDS includes 251',
          'CAME_STOCK_MOVEMENT_ALLOWED_ORIGIN_MOVEMENTS includes 1',
        ],
        confirmationPhrase: 'I_UNDERSTAND_THIS_MOVES_REAL_MAGAZORD_STOCK_FOR_CAME_251',
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    getStockMovementVerification: jest.fn().mockReturnValue({
      blingProductId: '16654503584',
      verificationMethod: 'MANUAL_PANEL_REQUIRED',
      automaticReadPathAvailable: false,
      suggestedPanelChecks: ['Conferir deposito 251.'],
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    getProductRealAllowlistStatus: jest.fn().mockReturnValue({
      cameProductRealEnabled: false,
      allowedBlingProductIds: [],
      allowedDerivativeCodes: [],
      allowedCategoryIds: [],
      allowedBrandIds: [],
      targetPilot: {
        blingProductId: '16654503584',
        derivativeCode: 'vestido-gatinho-fluflu-cinza-04',
        categoryId: '18',
        brandId: '154',
      },
      pilotAllowlistStatus: {
        blingProductAllowed: false,
        derivativeCodeAllowed: false,
        categoryAllowed: false,
        brandAllowed: false,
        readyForRealProductWrite: false,
        executionAllowed: false,
      },
      blockers: ['CAME_PRODUCT_REAL_DISABLED'],
      warnings: [],
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    getRequirementsStatus: jest.fn().mockReturnValue({
      targetPilot: {
        blingProductId: '16654503584',
        parentProductCode: 'vgatinho-fluflu',
        derivativeProductCode: 'vgatinho-fluflu-04',
        categoryId: 18,
        brandId: 154,
        sizeValue: '04',
        colorValue: 'Cinza',
        originFiscalCandidate: 0,
      },
      configured: {
        storeId: null,
        sizeDerivationId: null,
        colorDerivationId: null,
        sizeDerivationItemId: null,
        colorDerivationItemId: null,
      },
      requirements: [{ id: 'CAME_MAGAZORD_STORE_ID', status: 'MISSING', passed: false }],
      readyForParentProductDryRun: false,
      readyForProductDerivativeDryRun: false,
      readyForAnyRealWrite: false,
      blockers: ['CAME_MAGAZORD_STORE_ID_NOT_CONFIRMED'],
      warnings: [],
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    cameCatalogPlan: jest.fn().mockResolvedValue({
      selectedBlingProduct: {
        id: '16654503584',
        sku: 'vestido-gatinho fluflu cinza-04',
        nome: 'Vestido Infantil Blogueira Gatinhos Verão Confortável Bonito',
      },
      parentProductPayloadPreview: {
        codigo: 'vgatinho-fluflu',
        nome: 'Vestido Infantil Blogueira Gatinhos Verão Confortável Bonito',
        marca: 154,
        tipo: 1,
        origemFiscal: 0,
        categorias: [18],
        derivacoes: [11, 12],
        produtoLoja: [{ loja: 7 }],
        ativo: true,
      },
      productDerivativePayloadPreview: {
        endpoint: '/api/v2/site/produto/vgatinho-fluflu/derivacao',
        codigo: 'vgatinho-fluflu-04',
        nome: 'Vestido Infantil Blogueira Gatinhos Verão Confortável Bonito - Cinza - 04',
        ativo: true,
        derivacoes: [
          { derivacao: 11, derivacaoItemId: 104, valor: '04' },
          { derivacao: 12, derivacaoItemId: 205, valor: 'Cinza' },
        ],
        lojas: [7],
      },
      codeDiagnostics: {
        originalSku: 'vestido-gatinho fluflu cinza-04',
        previousDerivativeCode: 'vestido-gatinho-fluflu-cinza-04',
        parentProductCodeCandidate: 'vgatinho-fluflu',
        derivativeProductCodeCandidate: 'vgatinho-fluflu-04',
        safeForRealPayload: true,
      },
      blockers: ['CAME_PARENT_PRODUCT_REAL_DISABLED', 'CAME_PRODUCT_DERIVATIVE_REAL_DISABLED'],
      warnings: ['CAME_CATALOG_PARENT_DERIVATIVE_PLAN_DRY_RUN_ONLY'],
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    productRealContractPreview: jest.fn().mockResolvedValue({
      contractStatus: 'DEPRECATED_OLD_PRODUCT_PAYLOAD_INVALID',
      deprecation: {
        replacementEndpoint: '/admin/came-catalog/bling-products/:blingProductId/came-catalog-plan',
        blocker: 'CAME_PRODUCT_OLD_PAYLOAD_CONTRACT_INVALID',
      },
      parentProductPayloadPreview: {
        codigo: 'vgatinho-fluflu',
        marca: 154,
        categorias: [18],
        produtoLoja: [{ loja: 7 }],
      },
      productDerivativePayloadPreview: {
        endpoint: '/api/v2/site/produto/vgatinho-fluflu/derivacao',
        codigo: 'vgatinho-fluflu-04',
        lojas: [7],
      },
      providerContractPreview: {
        method: 'POST',
        providerPath: '/produtos',
        payloadPreview: {
          codigo: 'vgatinho-fluflu',
          nome: 'Vestido Infantil Blogueira Gatinhos Verão Confortável Bonito',
          marca: 154,
          categorias: [18],
          produtoLoja: [{ loja: 7 }],
          ativo: true,
        },
        bodyTopLevelKeys: ['codigo', 'nome', 'marca', 'categorias', 'produtoLoja', 'ativo'],
        bodyByteLength: 100,
      },
      blockers: ['CAME_PRODUCT_OLD_PAYLOAD_CONTRACT_INVALID'],
      warnings: ['USE_CAME_CATALOG_PLAN_FOR_PARENT_AND_DERIVATIVE_FLOW'],
      antiAccidentalWrite: {
        providerWritesPerformed: false,
        writesPerformed: false,
        realEndpointAvailable: false,
        realExecutionImplemented: false,
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    executeProductRealControlled: jest.fn().mockResolvedValue({
      executionBlocked: true,
      blockers: ['CAME_PRODUCT_CREATE_FLOW_REQUIRES_PARENT_AND_DERIVATIVE_PLAN'],
      idempotencyPreview: {
        key: 'CAME_PRODUCT_CREATE:account:16654503584:vestido-gatinho-fluflu-cinza-04:18:154',
        legacyFlowKey: true,
        safeToExecuteOnceInFuture: false,
      },
      antiAccidentalWrite: {
        providerWritesPerformed: false,
        writesPerformed: false,
        blockedBeforeProviderCall: true,
        realEnabled: false,
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    executeParentProductRealControlled: jest.fn().mockResolvedValue({
      executionBlocked: true,
      blockers: ['CAME_PARENT_PRODUCT_REAL_DISABLED'],
      payloadPreview: { codigo: 'vgatinho-fluflu', marca: 154, categorias: [18] },
      idempotencyPreview: {
        key: 'CAME_PARENT_PRODUCT_CREATE:account:16654503584:vgatinho-fluflu:154:18:1',
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    executeProductDerivativeRealControlled: jest.fn().mockResolvedValue({
      executionBlocked: true,
      blockers: ['CAME_PRODUCT_DERIVATIVE_REAL_DISABLED'],
      payloadPreview: {
        endpoint: '/api/v2/site/produto/vgatinho-fluflu/derivacao',
        codigo: 'vgatinho-fluflu-04',
      },
      idempotencyPreview: {
        key: 'CAME_PRODUCT_DERIVATIVE_CREATE:account:16654503584:vgatinho-fluflu:vgatinho-fluflu-04:7',
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    getProductDerivativeReadiness: jest.fn().mockResolvedValue({
      blingProductId: '16654503584',
      parentProductCode: 'vgatinho-fluflu',
      derivativeProductCode: 'vgatinho-fluflu-04',
      parentVerification: {
        found: true,
        providerPath: '/api/v2/site/produto/vgatinho-fluflu',
        statusCode: 200,
      },
      derivativeVerification: {
        found: false,
        providerPath: '/api/v2/site/produto/vgatinho-fluflu/derivacao/vgatinho-fluflu-04',
        statusCode: 404,
      },
      payloadPreview: {
        endpoint: '/api/v2/site/produto/vgatinho-fluflu/derivacao',
        codigo: 'vgatinho-fluflu-04',
        derivacoes: [
          { derivacao: 2, derivacaoItemId: 21, valor: '4' },
          { derivacao: 1, derivacaoItemId: 158, valor: 'Cinza' },
        ],
        lojas: [1],
      },
      requestPreview: {
        method: 'POST',
        providerPath: '/api/v2/site/produto/vgatinho-fluflu/derivacao',
        retryEnabled: false,
      },
      idempotencyPreview: {
        key: 'CAME_PRODUCT_DERIVATIVE_CREATE:account:16654503584:vgatinho-fluflu:vgatinho-fluflu-04:1',
      },
      blockers: [],
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    getParentProductVerification: jest.fn().mockResolvedValue({
      blingProductId: '16654503584',
      parentProductCode: 'vgatinho-fluflu',
      verificationMethod: 'PROVIDER_READ_ONLY',
      found: false,
      providerPath: '/api/v2/site/produto/vgatinho-fluflu',
      statusCode: 404,
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    getProductDerivativeVerification: jest.fn().mockResolvedValue({
      blingProductId: '16654503584',
      parentProductCode: 'vgatinho-fluflu',
      derivativeProductCode: 'vgatinho-fluflu-04',
      verificationMethod: 'PROVIDER_READ_ONLY',
      found: false,
      providerPath: '/api/v2/site/produto/vgatinho-fluflu/derivacao/vgatinho-fluflu-04',
      statusCode: 404,
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    getPostDerivativeReadiness: jest.fn().mockResolvedValue({
      blingProductId: '16654503584',
      parentProduct: { code: 'vgatinho-fluflu', found: true },
      productDerivative: { code: 'vgatinho-fluflu-04', found: true },
      priceReadiness: {
        blockers: ['CAME_PRICE_TABLE_NOT_CONFIRMED'],
        writesPerformed: false,
        providerWritesPerformed: false,
      },
      stockReadiness: {
        blockers: ['CAME_STOCK_PREVIOUS_UNCERTAIN_ATTEMPT_REQUIRES_DIAGNOSTIC'],
        writesPerformed: false,
        providerWritesPerformed: false,
      },
      blockers: [
        'PRICE:CAME_PRICE_TABLE_NOT_CONFIRMED',
        'STOCK:CAME_STOCK_PREVIOUS_UNCERTAIN_ATTEMPT_REQUIRES_DIAGNOSTIC',
      ],
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    getFinalPilotReport: jest.fn().mockResolvedValue({
      reportType: 'CAME_FINAL_PILOT_REPORT',
      parentProduct: {
        code: 'vgatinho-fluflu',
        verification: { found: true, providerPath: '/api/v2/site/produto/vgatinho-fluflu' },
        idempotencySummary: { status: 'COMPLETED' },
        syncLogSummary: { status: 'SUCCESS' },
      },
      productDerivative: {
        code: 'vgatinho-fluflu-04',
        verification: {
          found: true,
          providerPath: '/api/v2/site/produto/vgatinho-fluflu/derivacao/vgatinho-fluflu-04',
        },
        idempotencySummary: { status: 'COMPLETED' },
        syncLogSummary: { status: 'SUCCESS' },
      },
      price: {
        idempotencySummary: { status: 'COMPLETED' },
        syncLogSummary: { status: 'SUCCESS' },
      },
      stock: {
        idempotencySummary: { status: 'COMPLETED' },
        syncLogSummary: { status: 'SUCCESS' },
      },
      legacyUncertainStockAttempt: {
        preservedStatus: 'FAILED',
        localResolution: {
          resolutionStatus: 'LEGACY_CODE_NOT_BLOCKING_CURRENT_DERIVATIVE',
        },
      },
      guardStatus: {
        stockExecute: {
          executionBlocked: true,
          blockers: ['CAME_STOCK_MOVEMENT_REAL_DISABLED', 'CAME_STOCK_MOVEMENT_ALREADY_EXECUTED'],
        },
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    getCameLifecycleStatus: jest.fn().mockResolvedValue({
      statusType: 'CAME_LIFECYCLE_STATUS',
      blingProductId: '16654503584',
      parentProduct: {
        code: 'vgatinho-fluflu',
        status: 'COMPLETED',
        found: true,
        idempotencyStatus: 'COMPLETED',
        syncLogStatus: 'SUCCESS',
      },
      productDerivative: {
        code: 'vgatinho-fluflu-04',
        status: 'COMPLETED',
        found: true,
        idempotencyStatus: 'COMPLETED',
        syncLogStatus: 'SUCCESS',
      },
      price: {
        productCode: 'vgatinho-fluflu-04',
        status: 'COMPLETED',
        tabelaPreco: 1,
        observedPrice: 26.05,
        idempotencyStatus: 'COMPLETED',
        syncLogStatus: 'SUCCESS',
      },
      stock: {
        productCode: 'vgatinho-fluflu-04',
        status: 'COMPLETED',
        depositId: 251,
        quantidadeFisica: 1,
        quantidadeDisponivelVenda: 1,
        movementId: 42445270,
        idempotencyStatus: 'COMPLETED',
        syncLogStatus: 'SUCCESS',
      },
      image: {
        target: 'DERIVATIVE',
        status: 'COMPLETED',
        found: true,
        linked: true,
        midiaId: 476351,
        idempotencyStatus: 'COMPLETED',
        syncLogStatus: 'SUCCESS',
      },
      flags: {
        cameParentProductRealEnabled: false,
        cameProductDerivativeRealEnabled: false,
        camePriceRealEnabled: false,
        cameStockMovementRealEnabled: false,
        cameImageRealEnabled: false,
        cameProductRealEnabled: false,
      },
      blockers: [],
      warnings: ['CAME_STOCK_PREVIOUS_UNCERTAIN_ATTEMPT_RESOLVED_AS_LEGACY_CODE'],
      overallStatus: 'COMPLETED_WITH_WARNINGS',
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    getCameCandidateReadiness: jest.fn().mockResolvedValue({
      readinessType: 'CAME_CANDIDATE_READINESS',
      blingProductId: '999999999',
      sourceBlingAccountId: 'dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66',
      candidateStatus: 'BLOCKED_BY_MAPPING',
      blingProduct: {
        id: '999999999',
        nome: 'Segundo Produto CAME Teste',
        sku: 'segundo-produto-came-04',
        price: 39.9,
        stock: 2,
        images: { rawCount: 0, candidates: [] },
      },
      camePlanPreview: {
        sourceSku: 'segundo-produto-came-04',
        normalizedSlug: 'segundo-produto-came-04',
        proposedParentProductCode: 'segundo-produto-came',
        proposedDerivativeProductCode: 'segundo-produto-came-04',
        brandId: null,
        categoryId: null,
        derivationIds: [],
        derivationItemIds: [],
        missingRequiredFields: ['CAME_CANDIDATE_CATEGORY_MAPPING_REQUIRES_OPERATOR_CONFIRMATION'],
      },
      steps: {
        parentProduct: {
          executionBlocked: true,
          writesPerformed: false,
          providerWritesPerformed: false,
        },
      },
      blockers: ['CAME_CANDIDATE_MAPPING_NOT_GENERALIZED'],
      warnings: ['CAME_CANDIDATE_READINESS_READ_ONLY'],
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    validateCameCandidateMapping: jest.fn().mockResolvedValue({
      validationType: 'CAME_CANDIDATE_MAPPING_VALIDATE',
      blingProductId: '999999999',
      sourceBlingAccountId: 'dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66',
      camePlanPreview: {
        mappingStatus: 'VALIDATED_LOCAL',
        proposedParentProductCode: 'segundo-produto-came',
        proposedDerivativeProductCode: 'segundo-produto-came-04',
      },
      idempotencyPreview: {
        parentProduct:
          'CAME_PARENT_PRODUCT_CREATE:dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:999999999:segundo-produto-came:154:18:1',
        productDerivative:
          'CAME_PRODUCT_DERIVATIVE_CREATE:dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:999999999:segundo-produto-came:segundo-produto-came-04:1',
        reusesPilotKeys: false,
      },
      blockers: [],
      warnings: ['CAME_CANDIDATE_MAPPING_LOCAL_ONLY_NO_PROVIDER_WRITE'],
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    confirmCameCandidateMappingLocal: jest.fn().mockResolvedValue({
      confirmationType: 'CAME_CANDIDATE_MAPPING_CONFIRM_LOCAL',
      blingProductId: '999999999',
      mappingId: 'mapping-local-1',
      mappingStatus: 'CONFIRMED_LOCAL',
      blockers: [],
      warnings: ['CAME_CANDIDATE_MAPPING_LOCAL_ONLY_NO_PROVIDER_WRITE'],
      writesPerformed: true,
      providerWritesPerformed: false,
    }),
    getCameImageReadiness: jest.fn().mockResolvedValue({
      readinessType: 'CAME_IMAGE_READINESS',
      blingProductId: '16654503584',
      openApiContract: {
        confirmed: true,
        mediaUploadProviderPath: '/api/v2/site/midia/upload',
        derivativeMediaProviderPath:
          '/api/v2/site/produto/vgatinho-fluflu/derivacao/vgatinho-fluflu-04/midia',
      },
      target: { recommendedScope: 'DERIVATIVE', selectedScope: 'DERIVATIVE' },
      imagePlan: { selectedImages: [], ignoredImages: [] },
      requestPreview: {
        upload: { method: 'POST', providerPath: '/api/v2/site/midia/upload' },
        relation: {
          method: 'POST',
          providerPath: '/api/v2/site/produto/vgatinho-fluflu/derivacao/vgatinho-fluflu-04/midia',
        },
      },
      blockers: ['CAME_IMAGE_NO_SOURCE_IMAGES_FOUND'],
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    getCameImageSourceDiagnostic: jest.fn().mockResolvedValue({
      diagnosticType: 'CAME_IMAGE_SOURCE_DIAGNOSTIC',
      blingProductId: '16654503584',
      extractedRawImageCount: 1,
      imageRelatedKeys: ['imagens'],
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    getCameImageVerification: jest.fn().mockResolvedValue({
      verificationType: 'CAME_IMAGE_VERIFICATION',
      blingProductId: '16654503584',
      found: true,
      linked: true,
      providerPath: '/api/v2/site/produto/vgatinho-fluflu/derivacao/vgatinho-fluflu-04/midia',
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    executeCameImageRealControlled: jest.fn().mockResolvedValue({
      executionBlocked: true,
      blockers: ['CAME_IMAGE_REAL_DISABLED'],
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    getCamePriceReadiness: jest.fn().mockResolvedValue({
      blingProductId: '16654503584',
      parentProductCode: 'vgatinho-fluflu',
      derivativeProductCode: 'vgatinho-fluflu-04',
      targetPriceCandidate: 26.05,
      payloadPreview: [{ produto: 'vgatinho-fluflu-04', tabelaPreco: null, precoVenda: 26.05 }],
      requestPreview: {
        method: 'POST',
        providerPath: '/api/v1/preco',
        retryEnabled: false,
      },
      blockers: ['CAME_PRICE_TABLE_NOT_CONFIRMED'],
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    getCamePriceTablesDiagnostic: jest.fn().mockResolvedValue({
      blingProductId: '16654503584',
      derivativeProductCode: 'vgatinho-fluflu-04',
      documentedEndpoints: {
        priceTables: { method: 'GET', providerPath: '/api/v2/site/tabelaPreco' },
        priceTableItems: { method: 'GET', providerPath: '/api/v2/site/tabelaPrecoItem' },
      },
      candidates: [{ id: 1, name: 'Principal', active: true }],
      recommendedPriceTableCandidate: { id: 1, name: 'Principal', active: true },
      blockers: [],
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    executeCamePriceRealControlled: jest.fn().mockResolvedValue({
      executionBlocked: true,
      blockers: ['CAME_PRICE_REAL_DISABLED'],
      derivativeProductCode: 'vgatinho-fluflu-04',
      payloadPreview: [{ produto: 'vgatinho-fluflu-04', tabelaPreco: 1, precoVenda: 26.05 }],
      requestPreview: {
        method: 'POST',
        providerPath: '/api/v1/preco',
        retryEnabled: false,
      },
      antiAccidentalWrite: {
        providerWritesPerformed: false,
        writesPerformed: false,
        blockedBeforeProviderCall: true,
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    getCameStockReadiness: jest.fn().mockResolvedValue({
      blingProductId: '16654503584',
      parentProductCode: 'vgatinho-fluflu',
      derivativeProductCode: 'vgatinho-fluflu-04',
      payloadPreview: {
        produto: 'vgatinho-fluflu-04',
        deposito: 251,
        quantidade: 1,
        tipo: 1,
        tipoOperacao: 1,
        origemMovimento: 1,
      },
      requestPreview: {
        method: 'POST',
        providerPath: '/api/v1/estoque',
        retryEnabled: false,
      },
      blockers: [
        'MAGAZORD_STOCK_MOVEMENT_ORIGIN_NOT_CONFIRMED',
        'CAME_STOCK_PREVIOUS_UNCERTAIN_ATTEMPT_REQUIRES_DIAGNOSTIC',
      ],
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    getCameStockUncertainAttemptReport: jest.fn().mockResolvedValue({
      blingProductId: '16654503584',
      attemptFound: true,
      retryBlocked: true,
      reason: 'CAME_STOCK_PREVIOUS_UNCERTAIN_ATTEMPT_REQUIRES_DIAGNOSTIC',
      safeToRetry: false,
      providerWritesPerformed: false,
      writesPerformed: false,
    }),
    getCameStockLegacyUncertainAttemptAudit: jest.fn().mockResolvedValue({
      blingProductId: '16654503584',
      oldDerivativeCode: 'vestido-gatinho-fluflu-cinza-04',
      currentDerivativeCode: 'vgatinho-fluflu-04',
      evidence: {
        oldCodeStockTotal: 0,
        oldCodeMovementTotal: 0,
        currentCodeStockTotal: 0,
        currentCodeMovementTotal: 0,
      },
      canResolveLocally: true,
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    resolveCameStockLegacyUncertainAttemptLocally: jest.fn().mockResolvedValue({
      executionBlocked: false,
      blockers: [],
      idempotencyStatus: 'FAILED',
      localResolution: {
        resolutionStatus: 'LEGACY_CODE_NOT_BLOCKING_CURRENT_DERIVATIVE',
      },
      writesPerformed: true,
      providerWritesPerformed: false,
    }),
    executeCameCurrentStockMovementRealControlled: jest.fn().mockResolvedValue({
      executionBlocked: true,
      blockers: ['CAME_STOCK_MOVEMENT_REAL_DISABLED', 'CAME_STOCK_MOVEMENT_ALREADY_EXECUTED'],
      warnings: ['CAME_STOCK_EXECUTE_BLOCKED_BY_LOCAL_GUARDS_BEFORE_PROVIDER_READS'],
      diagnostics: {
        providerReadsSkipped: true,
        reason: 'BLOCKED_BY_FLAG_OR_LOCAL_IDEMPOTENCY',
      },
      payloadPreview: {
        produto: 'vgatinho-fluflu-04',
        deposito: 251,
        quantidade: 1,
        tipo: 1,
        tipoOperacao: 1,
        origemMovimento: 1,
      },
      requestPreview: {
        method: 'POST',
        providerPath: '/api/v1/estoque',
        retryEnabled: false,
      },
      idempotencyPreview: {
        key: 'CAME_STOCK_MOVEMENT:dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:16654503584:vgatinho-fluflu-04:251:1:1:1',
      },
      antiAccidentalWrite: {
        providerWritesPerformed: false,
        writesPerformed: false,
        blockedBeforeProviderCall: true,
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    getProductVerification: jest.fn().mockReturnValue({
      blingProductId: '16654503584',
      verificationMethod: 'MANUAL_PANEL_REQUIRED',
      automaticReadPathAvailable: false,
      suggestedPanelChecks: [
        'Procurar produto/derivacao vestido-gatinho-fluflu-cinza-04 no painel Magazord.',
        'SKU original com espacos nao e o codigo real esperado.',
        'Conferir categoria 18 / Vestidos.',
      ],
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    getProductUncertainAttemptReport: jest.fn().mockReturnValue({
      blingProductId: '16654503584',
      attemptFound: true,
      retryBlocked: true,
      reason: 'CAME_PRODUCT_PREVIOUS_UNCERTAIN_RESULT_REQUIRES_MANUAL_VERIFICATION',
      safeToRetry: false,
      idempotencyKey:
        'CAME_PRODUCT_CREATE:account:16654503584:vestido-gatinho-fluflu-cinza-04:18:154',
      idempotencyStatus: 'FAILED',
      manualVerificationRequired: true,
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    lookupProductProviderByCode: jest.fn().mockReturnValue({
      blingProductId: '16654503584',
      codigo: 'vestido-gatinho-fluflu-cinza-04',
      readPathAvailable: true,
      providerPath: '/produtos?codigo=vestido-gatinho-fluflu-cinza-04',
      method: 'GET',
      found: false,
      statusCode: 404,
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    repairUncertainStockMovementIdempotency: jest.fn().mockResolvedValue({
      repaired: true,
      action: 'CREATED_OR_UPDATED_UNCERTAIN_IDEMPOTENCY',
      idempotencyKey: 'CAME_STOCK_MOVEMENT:account:16654503584:CAME-SKU-001:251:1:1:1',
      syncLogId: 'sync-log-uncertain',
      writesPerformed: true,
      providerWritesPerformed: false,
    }),
    getMappingReadiness: jest.fn().mockResolvedValue({
      productId: 'bling-prod-1',
      sku: 'CAME-SKU-001',
      categoryMappingDiagnostics: {
        existingCategoryMappingFound: false,
        blockers: ['CATEGORY_MAPPING_MISSING'],
      },
      brandMappingDiagnostics: {
        existingBrandMappingFound: false,
        blockers: ['BRAND_MAPPING_MISSING'],
      },
      existingProductMapping: null,
      existingVariationMapping: null,
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    getMappingPlan: jest.fn().mockResolvedValue({
      blingProductId: 'bling-prod-1',
      sku: 'CAME-SKU-001',
      sourceCategory: { id: '9649575' },
      sourceBrand: { emptyBrand: true },
      existingCategoryMapping: null,
      existingBrandMapping: null,
      blockers: ['CATEGORY_MAPPING_MISSING', 'BRAND_MAPPING_MISSING'],
      warnings: ['BRAND_SOURCE_MISSING'],
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    previewCategoryMapping: jest.fn().mockReturnValue({
      sourceBlingCategoryId: '9649575',
      targetMagazordCategoryId: undefined,
      blockers: ['TARGET_MAGAZORD_CATEGORY_ID_REQUIRED'],
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    createLocalCategoryMapping: jest.fn().mockImplementation((input) => {
      if (!input.confirmationPhrase) {
        throw new Error('CAME category mapping confirmation required');
      }
      return {
        action: 'UPSERTED_LOCAL_CATEGORY_MAPPING',
        writesPerformed: true,
        providerWritesPerformed: false,
      };
    }),
    previewBrandMapping: jest.fn().mockReturnValue({
      emptyBrand: true,
      brandPolicy: 'USE_OPERATOR_SELECTED_MAGAZORD_BRAND',
      blockers: ['TARGET_MAGAZORD_BRAND_ID_REQUIRED'],
      warnings: ['BRAND_SOURCE_MISSING'],
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    createLocalBrandMapping: jest.fn().mockImplementation((input) => {
      if (!input.confirmationPhrase) {
        throw new Error('CAME brand mapping confirmation required');
      }
      return {
        action: 'UPSERTED_LOCAL_BRAND_MAPPING',
        writesPerformed: true,
        providerWritesPerformed: false,
      };
    }),
    prepareStockMovement: jest.fn(),
  };
  const stockMovementPrep = {
    prepare: jest.fn().mockReturnValue({
      accountId: 'dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66',
      targetDepositId: 251,
      payloadPreview: { produto: 'CAME-SKU-001', deposito: 251 },
      requestPreview: {
        method: 'POST',
        providerPath: '/v1/estoque',
        wouldSendBody: true,
      },
      readiness: {
        readyForRealMagazordStockWrite: false,
        blockers: ['MAGAZORD_STOCK_MOVEMENT_ORIGIN_NOT_CONFIRMED'],
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
  };
  const magazordCatalogSearch = {
    searchCategories: jest.fn().mockResolvedValue({
      accountId: 'dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66',
      query: 'vestido',
      categories: [{ id: 'cat-1', name: 'Vestido Infantil' }],
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    searchBrands: jest.fn().mockResolvedValue({
      accountId: 'dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66',
      query: 'came',
      brands: [{ id: 'brand-1', name: 'CAME KIDS' }],
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    searchStores: jest.fn().mockResolvedValue({
      accountId: 'dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66',
      query: 'came',
      documentation: { id: 'STORE_LIST', providerPath: '/api/v2/site/loja' },
      candidates: [{ id: '7', name: 'CAME KIDS', confidence: 'HIGH' }],
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    searchDerivations: jest.fn().mockResolvedValue({
      accountId: 'dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66',
      query: 'tamanho',
      documentation: { id: 'DERIVATION_LIST', providerPath: '/api/v2/site/derivacao' },
      candidates: [{ id: '11', name: 'Tamanho', confidence: 'HIGH' }],
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    searchDerivationItems: jest.fn().mockResolvedValue({
      accountId: 'dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66',
      derivationId: '11',
      query: '04',
      documentation: {
        id: 'DERIVATION_ITEM_LIST',
        providerPath: '/api/v2/site/derivacao/{id}/item',
      },
      candidates: [{ id: '104', value: '04', confidence: 'HIGH' }],
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    getDocumentedCatalogEndpointMap: jest.fn().mockReturnValue({
      source: 'https://docs.api.magazord.com.br/',
      status: 'DOCUMENTED_ENDPOINTS_ONLY',
      endpoints: {
        stores: { method: 'GET', providerPath: '/api/v2/site/loja' },
        derivations: { method: 'GET', providerPath: '/api/v2/site/derivacao' },
        derivationItems: { method: 'GET', providerPath: '/api/v2/site/derivacao/{id}/item' },
      },
      deprecatedGenericPaths: ['/lojas', '/derivacoes'],
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    probeCategoryBrandPaths: jest.fn().mockResolvedValue({
      probeResults: [],
      conclusion: {
        categories: 'NO_CATEGORY_READ_PATH_FOUND',
        brands: 'NO_BRAND_READ_PATH_FOUND',
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [CameCatalogAdminController],
      providers: [
        { provide: CameCatalogPrepService, useValue: cameCatalog },
        { provide: CameStockMovementPrepService, useValue: stockMovementPrep },
        { provide: CameMagazordCatalogSearchService, useValue: magazordCatalogSearch },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    setupApplication(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns CAME catalog status with real writes blocked', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/came-catalog/status')
      .expect(200);

    expect(response.body.data).toMatchObject({
      accountSlug: 'loja-real-oauth',
      targetDepositId: '251',
      magazordWriteEnabled: false,
      productSyncRealEnabled: false,
      writesPerformed: false,
    });
  });

  it('lists product candidates without provider writes', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/came-catalog/bling-products/candidates?limit=5')
      .expect(200);

    expect(response.body.data).toMatchObject({
      sourceBlingAccountSlug: 'loja-real-oauth',
      limit: 5,
      writesPerformed: false,
    });
    expect(cameCatalog.listCandidates).toHaveBeenCalledWith(5);
  });

  it('prepares one product payload as read-only dry-run', async () => {
    const response = await request(app.getHttpServer())
      .post('/admin/came-catalog/bling-products/bling-prod-1/prepare-magazord-payload')
      .send({})
      .expect(201);

    expect(response.body.data).toMatchObject({
      blingProductId: 'bling-prod-1',
      targetDepositId: '251',
      readyForRealMagazordWrite: false,
      writesPerformed: false,
      depositWritePathCandidate: 'STOCK_MOVEMENT',
      likelyWritePath: 'STOCK_MOVEMENT',
    });
    expect(response.body.data.depositPathProbeSummary.recommended).toBe(true);
    expect(response.body.data.blockers).toContain('MAGAZORD_DEPOSIT_MAPPING_NOT_CONFIRMED');
  });

  it('prepares stock movement payload as dry-run only', async () => {
    const response = await request(app.getHttpServer())
      .post('/admin/came-catalog/stock-movement/prepare')
      .send({
        magazordDerivativeCode: 'CAME-SKU-001',
        quantity: 1,
        targetDepositId: 251,
        tipo: 1,
        tipoOperacao: 1,
        origemMovimento: null,
      })
      .expect(201);

    expect(response.body.data).toMatchObject({
      targetDepositId: 251,
      requestPreview: {
        method: 'POST',
        providerPath: '/v1/estoque',
        wouldSendBody: true,
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(stockMovementPrep.prepare).toHaveBeenCalledWith(
      expect.objectContaining({
        magazordDerivativeCode: 'CAME-SKU-001',
        targetDepositId: 251,
      }),
    );
  });

  it('prepares a full pilot package without provider writes', async () => {
    const response = await request(app.getHttpServer())
      .post('/admin/came-catalog/bling-products/bling-prod-1/prepare-full-pilot-package')
      .send({
        targetDepositId: 251,
        quantityForStockDryRun: 1,
        tipo: 1,
        tipoOperacao: 0,
        origemMovimento: null,
        includeImages: false,
        includePrice: true,
        includeStockMovement: true,
      })
      .expect(201);

    expect(response.body.data).toMatchObject({
      sourceBlingAccountSlug: 'loja-real-oauth',
      targetDepositId: 251,
      stockMovementPreview: {
        providerPath: '/v1/estoque',
        requestPreview: {
          method: 'POST',
          providerPath: '/v1/estoque',
          wouldSendBody: true,
        },
      },
      skuSanitization: {
        normalizedSku: 'CAME-SKU-001',
      },
      stockPolicy: {
        willNeverUseNegativeStockForMagazord: true,
      },
      productPayloadValidation: {
        valid: false,
      },
      canonicalMappingDiagnostics: {
        attempted: true,
      },
      categoryMappingDiagnostics: {
        existingCategoryMappingFound: false,
      },
      brandMappingDiagnostics: {
        existingBrandMappingFound: false,
      },
      readiness: {
        readyForRealMagazordProductWrite: false,
        readyForRealMagazordStockWrite: false,
        executionAllowed: false,
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(JSON.stringify(response.body.data.readiness.warnings)).not.toContain('"Error"');
    expect(JSON.stringify(response.body.data.productPayloadValidation.errors)).not.toContain(
      'BLING_PRODUCT_CANONICAL_MAPPING_FAILED',
    );
    expect(response.body.data.canonicalMappingDiagnostics).toMatchObject({
      attempted: true,
    });
    expect(response.body.data.operatorActionChecklist).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'CONFIRM_DERIVATIVE_CODE' }),
        expect.objectContaining({ id: 'PREPARE_CATEGORY_MAPPING' }),
        expect.objectContaining({ id: 'PREPARE_BRAND_MAPPING' }),
      ]),
    );
    expect(cameCatalog.prepareFullPilotPackage).toHaveBeenCalledWith(
      'bling-prod-1',
      expect.objectContaining({
        targetDepositId: 251,
        includeStockMovement: true,
      }),
    );
  });

  it('runs final preflight without provider writes', async () => {
    const response = await request(app.getHttpServer())
      .post('/admin/came-catalog/bling-products/bling-prod-1/final-preflight')
      .send({
        targetDepositId: 251,
        confirmedDerivativeCode: 'CAME-SKU-001',
        confirmedInitialStockQuantity: 1,
        tipo: 1,
        tipoOperacao: 1,
        origemMovimento: 1,
        confirmDerivativeCode: true,
        confirmInitialStockQuantity: true,
        confirmDepositStockMovementHypothesis: true,
        includeImages: false,
        includePrice: true,
        includeStockMovement: true,
      })
      .expect(201);

    expect(response.body.data).toMatchObject({
      finalPreflight: {
        stage: 'READY_FOR_FUTURE_REAL_CONTROLLED_PROMPT',
        readyForRealProductWrite: false,
        readyForRealStockWrite: false,
        executionAllowed: false,
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(cameCatalog.finalPreflight).toHaveBeenCalledWith(
      'bling-prod-1',
      expect.objectContaining({
        confirmedDerivativeCode: 'CAME-SKU-001',
        confirmedInitialStockQuantity: 1,
        confirmDerivativeCode: true,
      }),
    );
  });

  it('returns stock movement real contract preview without provider writes', async () => {
    const response = await request(app.getHttpServer())
      .post('/admin/came-catalog/bling-products/bling-prod-1/stock-movement-real-contract-preview')
      .send({
        targetDepositId: 251,
        confirmedDerivativeCode: 'CAME-SKU-001',
        confirmedInitialStockQuantity: 1,
        tipo: 1,
        tipoOperacao: 1,
        origemMovimento: 1,
        confirmDerivativeCode: true,
        confirmInitialStockQuantity: true,
        confirmStockMovementOrigin: true,
        confirmDepositStockMovementHypothesis: true,
      })
      .expect(201);

    expect(response.body.data).toMatchObject({
      providerPath: '/v1/estoque',
      method: 'POST',
      antiAccidentalWrite: {
        providerWritesPerformed: false,
        writesPerformed: false,
        realExecutionImplemented: false,
      },
      requiredConfirmationPhrase: 'I_UNDERSTAND_THIS_MOVES_REAL_MAGAZORD_STOCK_FOR_CAME_251',
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(cameCatalog.stockMovementRealContractPreview).toHaveBeenCalledWith(
      'bling-prod-1',
      expect.objectContaining({
        origemMovimento: 1,
        confirmStockMovementOrigin: true,
      }),
    );
  });

  it('returns stock movement allowlist status without provider writes', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/came-catalog/stock-movement/allowlist-status')
      .expect(200);

    expect(response.body.data).toMatchObject({
      cameStockMovementRealEnabled: false,
      targetPilot: {
        blingProductId: '16654503584',
        derivativeCode: 'vestido-gatinho-fluflu-cinza-04',
        targetDepositId: 251,
        originMovementCandidate: 1,
      },
      pilotAllowlistStatus: {
        derivativeCodeAllowed: false,
        depositAllowed: true,
        originMovementAllowed: false,
        readyForRealStockWrite: false,
        executionAllowed: false,
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(cameCatalog.getStockMovementAllowlistStatus).toHaveBeenCalled();
  });

  it('returns blocked real controlled stock movement without provider writes', async () => {
    const response = await request(app.getHttpServer())
      .post('/admin/came-catalog/bling-products/16654503584/stock-movement/execute-real-controlled')
      .send({
        targetDepositId: 251,
        confirmedDerivativeCode: 'CAME-SKU-001',
        confirmedInitialStockQuantity: 1,
        tipo: 1,
        tipoOperacao: 1,
        origemMovimento: 1,
        confirmDerivativeCode: true,
        confirmInitialStockQuantity: true,
        confirmStockMovementOrigin: true,
        confirmDepositStockMovementHypothesis: true,
        confirmationPhrase: 'I_UNDERSTAND_THIS_MOVES_REAL_MAGAZORD_STOCK_FOR_CAME_251',
      })
      .expect(201);

    expect(response.body.data).toMatchObject({
      executionBlocked: true,
      blockers: ['CAME_STOCK_MOVEMENT_REAL_DISABLED'],
      payloadPreview: {
        produto: 'CAME-SKU-001',
        deposito: 251,
        quantidade: 1,
        tipo: 1,
        tipoOperacao: 1,
        origemMovimento: 1,
      },
      antiAccidentalWrite: {
        providerWritesPerformed: false,
        writesPerformed: false,
        blockedBeforeProviderCall: true,
        realEnabled: false,
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(response.body.data.idempotencyPreview.key).toContain('CAME_STOCK_MOVEMENT:');
    expect(response.body.data.requiredFutureAction.confirmationPhrase).toBe(
      'I_UNDERSTAND_THIS_MOVES_REAL_MAGAZORD_STOCK_FOR_CAME_251',
    );
    expect(cameCatalog.executeStockMovementRealControlled).toHaveBeenCalledWith(
      '16654503584',
      expect.objectContaining({
        tipoOperacao: 1,
        origemMovimento: 1,
        confirmationPhrase: 'I_UNDERSTAND_THIS_MOVES_REAL_MAGAZORD_STOCK_FOR_CAME_251',
      }),
    );
  });

  it('returns manual stock movement verification instructions without provider writes', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/came-catalog/bling-products/16654503584/stock-movement/verification')
      .expect(200);

    expect(response.body.data).toMatchObject({
      blingProductId: '16654503584',
      verificationMethod: 'MANUAL_PANEL_REQUIRED',
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(cameCatalog.getStockMovementVerification).toHaveBeenCalledWith('16654503584');
  });

  it('returns product real allowlist status without provider writes', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/came-catalog/product-real/allowlist-status')
      .expect(200);

    expect(response.body.data).toMatchObject({
      cameProductRealEnabled: false,
      targetPilot: {
        blingProductId: '16654503584',
        derivativeCode: 'vestido-gatinho-fluflu-cinza-04',
        categoryId: '18',
        brandId: '154',
      },
      pilotAllowlistStatus: {
        readyForRealProductWrite: false,
        executionAllowed: false,
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(cameCatalog.getProductRealAllowlistStatus).toHaveBeenCalled();
  });

  it('returns product real allowlist status enabled when service config is true', async () => {
    cameCatalog.getProductRealAllowlistStatus.mockReturnValueOnce({
      cameProductRealEnabled: true,
      allowedBlingProductIds: ['16654503584'],
      allowedDerivativeCodes: ['vestido-gatinho-fluflu-cinza-04'],
      allowedCategoryIds: ['18'],
      allowedBrandIds: ['154'],
      targetPilot: {
        blingProductId: '16654503584',
        derivativeCode: 'vestido-gatinho-fluflu-cinza-04',
        categoryId: '18',
        brandId: '154',
      },
      pilotAllowlistStatus: {
        blingProductAllowed: true,
        derivativeCodeAllowed: true,
        categoryAllowed: true,
        brandAllowed: true,
        readyForRealProductWrite: false,
        executionAllowed: false,
      },
      blockers: [],
      warnings: [],
      writesPerformed: false,
      providerWritesPerformed: false,
    });

    const response = await request(app.getHttpServer())
      .get('/admin/came-catalog/product-real/allowlist-status')
      .expect(200);

    expect(response.body.data).toMatchObject({
      cameProductRealEnabled: true,
      pilotAllowlistStatus: {
        blingProductAllowed: true,
        derivativeCodeAllowed: true,
        categoryAllowed: true,
        brandAllowed: true,
        readyForRealProductWrite: false,
        executionAllowed: false,
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    });
  });

  it('returns CAME catalog requirements status without provider writes', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/came-catalog/requirements-status')
      .expect(200);

    expect(response.body.data).toMatchObject({
      targetPilot: {
        blingProductId: '16654503584',
        parentProductCode: 'vgatinho-fluflu',
        derivativeProductCode: 'vgatinho-fluflu-04',
      },
      configured: {
        storeId: null,
      },
      readyForAnyRealWrite: false,
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(cameCatalog.getRequirementsStatus).toHaveBeenCalled();
  });

  it('returns CAME catalog plan without provider writes', async () => {
    const response = await request(app.getHttpServer())
      .post('/admin/came-catalog/bling-products/16654503584/came-catalog-plan')
      .send({
        confirmedParentProductCode: 'vgatinho-fluflu',
        confirmedDerivativeProductCode: 'vgatinho-fluflu-04',
        confirmCodes: true,
        confirmedStoreId: 7,
        confirmStore: true,
        confirmedOriginFiscal: 0,
        confirmOriginFiscal: true,
        confirmedType: 1,
        confirmedCategoryId: 18,
        confirmedBrandId: 154,
        confirmedSizeDerivationId: 11,
        confirmedColorDerivationId: 12,
        confirmedSizeDerivationItemId: 104,
        confirmedColorDerivationItemId: 205,
        confirmDerivations: true,
      })
      .expect(201);

    expect(response.body.data).toMatchObject({
      parentProductPayloadPreview: {
        codigo: 'vgatinho-fluflu',
        marca: 154,
        categorias: [18],
        produtoLoja: [{ loja: 7 }],
      },
      productDerivativePayloadPreview: {
        endpoint: '/api/v2/site/produto/vgatinho-fluflu/derivacao',
        codigo: 'vgatinho-fluflu-04',
        derivacoes: [
          { derivacao: 11, derivacaoItemId: 104, valor: '04' },
          { derivacao: 12, derivacaoItemId: 205, valor: 'Cinza' },
        ],
        lojas: [7],
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(cameCatalog.cameCatalogPlan).toHaveBeenCalledWith(
      '16654503584',
      expect.objectContaining({
        confirmedParentProductCode: 'vgatinho-fluflu',
        confirmedDerivativeProductCode: 'vgatinho-fluflu-04',
        confirmOriginFiscal: true,
        confirmedSizeDerivationId: 11,
      }),
    );
  });

  it('searches Magazord stores with GET read-only semantics', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/came-catalog/magazord/stores/search?query=came&limit=20')
      .expect(200);

    expect(response.body.data).toMatchObject({
      query: 'came',
      documentation: { providerPath: '/api/v2/site/loja' },
      candidates: [{ id: '7', name: 'CAME KIDS' }],
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(magazordCatalogSearch.searchStores).toHaveBeenCalledWith(
      'dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66',
      'came',
      20,
    );
  });

  it('returns documented Magazord catalog endpoints without provider writes', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/came-catalog/magazord/documented-endpoints')
      .expect(200);

    expect(response.body.data).toMatchObject({
      source: 'https://docs.api.magazord.com.br/',
      status: 'DOCUMENTED_ENDPOINTS_ONLY',
      endpoints: {
        stores: { method: 'GET', providerPath: '/api/v2/site/loja' },
        derivations: { method: 'GET', providerPath: '/api/v2/site/derivacao' },
      },
      deprecatedGenericPaths: ['/lojas', '/derivacoes'],
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(magazordCatalogSearch.getDocumentedCatalogEndpointMap).toHaveBeenCalled();
  });

  it('searches Magazord derivations with GET read-only semantics', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/came-catalog/magazord/derivations/search?query=tamanho&limit=20')
      .expect(200);

    expect(response.body.data).toMatchObject({
      query: 'tamanho',
      documentation: { providerPath: '/api/v2/site/derivacao' },
      candidates: [{ id: '11', name: 'Tamanho' }],
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(magazordCatalogSearch.searchDerivations).toHaveBeenCalledWith(
      'dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66',
      'tamanho',
      20,
    );
  });

  it('searches Magazord derivation items with GET read-only semantics', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/came-catalog/magazord/derivations/11/items/search?query=04&limit=20')
      .expect(200);

    expect(response.body.data).toMatchObject({
      derivationId: '11',
      query: '04',
      documentation: { providerPath: '/api/v2/site/derivacao/{id}/item' },
      candidates: [{ id: '104', value: '04' }],
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(magazordCatalogSearch.searchDerivationItems).toHaveBeenCalledWith(
      'dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66',
      '11',
      '04',
      20,
    );
  });

  it('returns deprecated product real contract preview without provider writes', async () => {
    const response = await request(app.getHttpServer())
      .post('/admin/came-catalog/bling-products/16654503584/product-real-contract-preview')
      .send({
        confirmedDerivativeCode: 'vestido-gatinho-fluflu-cinza-04',
        confirmDerivativeCode: true,
        confirmCategoryMapping: true,
        confirmBrandMapping: true,
        includeImages: false,
        includePrice: true,
      })
      .expect(201);

    expect(response.body.data).toMatchObject({
      contractStatus: 'DEPRECATED_OLD_PRODUCT_PAYLOAD_INVALID',
      blockers: ['CAME_PRODUCT_OLD_PAYLOAD_CONTRACT_INVALID'],
      providerContractPreview: {
        method: 'POST',
        providerPath: '/produtos',
        payloadPreview: {
          codigo: 'vgatinho-fluflu',
          marca: 154,
          categorias: [18],
        },
      },
      antiAccidentalWrite: {
        providerWritesPerformed: false,
        writesPerformed: false,
        realExecutionImplemented: false,
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(cameCatalog.productRealContractPreview).toHaveBeenCalledWith(
      '16654503584',
      expect.objectContaining({
        confirmedDerivativeCode: 'vestido-gatinho-fluflu-cinza-04',
        confirmCategoryMapping: true,
      }),
    );
  });

  it('returns blocked product real controlled execution without provider writes', async () => {
    const response = await request(app.getHttpServer())
      .post('/admin/came-catalog/bling-products/16654503584/product/execute-real-controlled')
      .send({
        confirmedDerivativeCode: 'vestido-gatinho-fluflu-cinza-04',
        confirmDerivativeCode: true,
        confirmCategoryMapping: true,
        confirmBrandMapping: true,
        includeImages: false,
        includePrice: true,
        confirmationPhrase: 'I_UNDERSTAND_THIS_CREATES_REAL_MAGAZORD_PRODUCT_FOR_CAME_251',
      })
      .expect(201);

    expect(response.body.data).toMatchObject({
      executionBlocked: true,
      blockers: ['CAME_PRODUCT_CREATE_FLOW_REQUIRES_PARENT_AND_DERIVATIVE_PLAN'],
      antiAccidentalWrite: {
        providerWritesPerformed: false,
        writesPerformed: false,
        blockedBeforeProviderCall: true,
        realEnabled: false,
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(response.body.data.idempotencyPreview.key).toContain('CAME_PRODUCT_CREATE:');
    expect(cameCatalog.executeProductRealControlled).toHaveBeenCalledWith(
      '16654503584',
      expect.objectContaining({
        confirmationPhrase: 'I_UNDERSTAND_THIS_CREATES_REAL_MAGAZORD_PRODUCT_FOR_CAME_251',
      }),
    );
  });

  it('returns blocked parent and derivative execution previews without provider writes', async () => {
    const parent = await request(app.getHttpServer())
      .post('/admin/came-catalog/bling-products/16654503584/parent-product/execute-real-controlled')
      .send({
        confirmedParentProductCode: 'vgatinho-fluflu',
        confirmedDerivativeProductCode: 'vgatinho-fluflu-04',
        confirmCodes: true,
        confirmedStoreId: 7,
        confirmedOriginFiscal: 0,
      })
      .expect(201);
    const derivative = await request(app.getHttpServer())
      .post(
        '/admin/came-catalog/bling-products/16654503584/product-derivative/execute-real-controlled',
      )
      .send({
        confirmedParentProductCode: 'vgatinho-fluflu',
        confirmedDerivativeProductCode: 'vgatinho-fluflu-04',
        confirmCodes: true,
        confirmedStoreId: 7,
        confirmedOriginFiscal: 0,
      })
      .expect(201);

    expect(parent.body.data).toMatchObject({
      executionBlocked: true,
      blockers: ['CAME_PARENT_PRODUCT_REAL_DISABLED'],
      payloadPreview: { codigo: 'vgatinho-fluflu' },
      providerWritesPerformed: false,
    });
    expect(derivative.body.data).toMatchObject({
      executionBlocked: true,
      blockers: ['CAME_PRODUCT_DERIVATIVE_REAL_DISABLED'],
      payloadPreview: {
        endpoint: '/api/v2/site/produto/vgatinho-fluflu/derivacao',
        codigo: 'vgatinho-fluflu-04',
      },
      providerWritesPerformed: false,
    });
  });

  it('returns manual product verification instructions without provider writes', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/came-catalog/bling-products/16654503584/product/verification')
      .expect(200);

    expect(response.body.data).toMatchObject({
      blingProductId: '16654503584',
      verificationMethod: 'MANUAL_PANEL_REQUIRED',
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(cameCatalog.getProductVerification).toHaveBeenCalledWith('16654503584');
  });

  it('returns parent product verification via read-only route', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/came-catalog/bling-products/16654503584/parent-product/verification')
      .expect(200);

    expect(response.body.data).toMatchObject({
      blingProductId: '16654503584',
      parentProductCode: 'vgatinho-fluflu',
      providerPath: '/api/v2/site/produto/vgatinho-fluflu',
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(cameCatalog.getParentProductVerification).toHaveBeenCalledWith('16654503584');
  });

  it('returns product derivative readiness without provider writes', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/came-catalog/bling-products/16654503584/product-derivative/readiness')
      .expect(200);

    expect(response.body.data).toMatchObject({
      parentProductCode: 'vgatinho-fluflu',
      derivativeProductCode: 'vgatinho-fluflu-04',
      payloadPreview: {
        codigo: 'vgatinho-fluflu-04',
        derivacoes: [
          { derivacao: 2, derivacaoItemId: 21, valor: '4' },
          { derivacao: 1, derivacaoItemId: 158, valor: 'Cinza' },
        ],
        lojas: [1],
      },
      requestPreview: {
        method: 'POST',
        providerPath: '/api/v2/site/produto/vgatinho-fluflu/derivacao',
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(cameCatalog.getProductDerivativeReadiness).toHaveBeenCalledWith('16654503584');
  });

  it('returns product derivative verification via read-only route', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/came-catalog/bling-products/16654503584/product-derivative/verification')
      .expect(200);

    expect(response.body.data).toMatchObject({
      parentProductCode: 'vgatinho-fluflu',
      derivativeProductCode: 'vgatinho-fluflu-04',
      verificationMethod: 'PROVIDER_READ_ONLY',
      found: false,
      providerPath: '/api/v2/site/produto/vgatinho-fluflu/derivacao/vgatinho-fluflu-04',
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(cameCatalog.getProductDerivativeVerification).toHaveBeenCalledWith('16654503584');
  });

  it('returns post-derivative readiness without provider writes', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/came-catalog/bling-products/16654503584/post-derivative-readiness')
      .expect(200);

    expect(response.body.data).toMatchObject({
      parentProduct: { found: true },
      productDerivative: { found: true },
      priceReadiness: { writesPerformed: false, providerWritesPerformed: false },
      stockReadiness: { writesPerformed: false, providerWritesPerformed: false },
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(cameCatalog.getPostDerivativeReadiness).toHaveBeenCalledWith('16654503584');
  });

  it('returns final pilot report as read-only evidence', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/came-catalog/bling-products/16654503584/final-pilot-report')
      .expect(200);

    expect(response.body.data).toMatchObject({
      reportType: 'CAME_FINAL_PILOT_REPORT',
      parentProduct: {
        idempotencySummary: { status: 'COMPLETED' },
      },
      productDerivative: {
        idempotencySummary: { status: 'COMPLETED' },
      },
      price: {
        idempotencySummary: { status: 'COMPLETED' },
      },
      stock: {
        idempotencySummary: { status: 'COMPLETED' },
      },
      legacyUncertainStockAttempt: {
        preservedStatus: 'FAILED',
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(cameCatalog.getFinalPilotReport).toHaveBeenCalledWith('16654503584');
  });

  it('returns CAME lifecycle status as a read-only dashboard aggregate', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/came-catalog/bling-products/16654503584/lifecycle-status')
      .expect(200);

    expect(response.body.data).toMatchObject({
      statusType: 'CAME_LIFECYCLE_STATUS',
      overallStatus: 'COMPLETED_WITH_WARNINGS',
      parentProduct: { status: 'COMPLETED', idempotencyStatus: 'COMPLETED' },
      productDerivative: { status: 'COMPLETED', idempotencyStatus: 'COMPLETED' },
      price: { status: 'COMPLETED', idempotencyStatus: 'COMPLETED' },
      stock: { status: 'COMPLETED', idempotencyStatus: 'COMPLETED' },
      image: { status: 'COMPLETED', idempotencyStatus: 'COMPLETED' },
      flags: {
        cameParentProductRealEnabled: false,
        cameProductDerivativeRealEnabled: false,
        camePriceRealEnabled: false,
        cameStockMovementRealEnabled: false,
        cameImageRealEnabled: false,
        cameProductRealEnabled: false,
      },
      blockers: [],
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(response.body.data.warnings).toContain(
      'CAME_STOCK_PREVIOUS_UNCERTAIN_ATTEMPT_RESOLVED_AS_LEGACY_CODE',
    );
    expect(cameCatalog.getCameLifecycleStatus).toHaveBeenCalledWith('16654503584');
  });

  it('returns CAME candidate readiness for a non-pilot product without provider writes', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/came-catalog/bling-products/999999999/candidate-readiness')
      .expect(200);

    expect(response.body.data).toMatchObject({
      readinessType: 'CAME_CANDIDATE_READINESS',
      blingProductId: '999999999',
      candidateStatus: 'BLOCKED_BY_MAPPING',
      camePlanPreview: {
        proposedDerivativeProductCode: 'segundo-produto-came-04',
      },
      blockers: ['CAME_CANDIDATE_MAPPING_NOT_GENERALIZED'],
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(cameCatalog.getCameCandidateReadiness).toHaveBeenCalledWith('999999999');
    expect(cameCatalog.getCameCandidateReadiness).not.toHaveBeenCalledWith('16654503584');
  });

  it('validates a local CAME candidate mapping without provider writes', async () => {
    const body = {
      confirmedParentProductCode: 'segundo-produto-came',
      confirmedDerivativeProductCode: 'segundo-produto-came-04',
      confirmCodes: true,
      confirmedName: 'Segundo Produto CAME Teste',
      confirmedBrandId: 154,
      confirmedCategoryId: 18,
      confirmedStoreId: 1,
      confirmedType: 1,
      confirmedOriginFiscal: 0,
      confirmedSizeDerivationId: 2,
      confirmedColorDerivationId: 1,
      confirmedSizeDerivationItemId: 21,
      confirmedColorDerivationItemId: 158,
      confirmedSizeValue: '4',
      confirmedColorValue: 'Cinza',
      confirmedPriceTableId: 1,
      confirmedPrice: 39.9,
      confirmedStockDepositId: 251,
      confirmedStockQuantity: 1,
      confirmedStockType: 1,
      confirmedStockOperationType: 1,
      confirmedStockOriginMovement: 1,
      confirmedImageTarget: 'DERIVATIVE',
      confirmationPhrase: 'I_UNDERSTAND_THIS_ONLY_VALIDATES_CAME_MAPPING',
    };

    const response = await request(app.getHttpServer())
      .post('/admin/came-catalog/bling-products/999999999/candidate-mapping/validate')
      .send(body)
      .expect(201);

    expect(response.body.data).toMatchObject({
      validationType: 'CAME_CANDIDATE_MAPPING_VALIDATE',
      blingProductId: '999999999',
      camePlanPreview: {
        mappingStatus: 'VALIDATED_LOCAL',
        proposedDerivativeProductCode: 'segundo-produto-came-04',
      },
      blockers: [],
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(response.body.data.idempotencyPreview.reusesPilotKeys).toBe(false);
    expect(cameCatalog.validateCameCandidateMapping).toHaveBeenCalledWith('999999999', body);
  });

  it('confirms a local CAME candidate mapping with local write only', async () => {
    const body = {
      confirmedParentProductCode: 'segundo-produto-came',
      confirmedDerivativeProductCode: 'segundo-produto-came-04',
      confirmCodes: true,
      confirmedName: 'Segundo Produto CAME Teste',
      confirmedBrandId: 154,
      confirmedCategoryId: 18,
      confirmedStoreId: 1,
      confirmedType: 1,
      confirmedOriginFiscal: 0,
      confirmedSizeDerivationId: 2,
      confirmedColorDerivationId: 1,
      confirmedSizeDerivationItemId: 21,
      confirmedColorDerivationItemId: 158,
      confirmedSizeValue: '4',
      confirmedColorValue: 'Cinza',
      confirmedPriceTableId: 1,
      confirmedPrice: 39.9,
      confirmedStockDepositId: 251,
      confirmedStockQuantity: 1,
      confirmedStockType: 1,
      confirmedStockOperationType: 1,
      confirmedStockOriginMovement: 1,
      confirmedImageTarget: 'DERIVATIVE',
      confirmationPhrase:
        'I_UNDERSTAND_THIS_ONLY_SAVES_LOCAL_MAPPING_AND_DOES_NOT_CREATE_MAGAZORD_PRODUCTS',
    };

    const response = await request(app.getHttpServer())
      .post('/admin/came-catalog/bling-products/999999999/candidate-mapping/confirm-local')
      .send(body)
      .expect(201);

    expect(response.body.data).toMatchObject({
      confirmationType: 'CAME_CANDIDATE_MAPPING_CONFIRM_LOCAL',
      blingProductId: '999999999',
      mappingStatus: 'CONFIRMED_LOCAL',
      writesPerformed: true,
      providerWritesPerformed: false,
    });
    expect(cameCatalog.confirmCameCandidateMappingLocal).toHaveBeenCalledWith('999999999', body);
  });

  it('returns CAME image readiness without provider writes', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/came-catalog/bling-products/16654503584/image/readiness')
      .expect(200);

    expect(response.body.data).toMatchObject({
      readinessType: 'CAME_IMAGE_READINESS',
      openApiContract: {
        confirmed: true,
        mediaUploadProviderPath: '/api/v2/site/midia/upload',
      },
      requestPreview: {
        upload: { method: 'POST', providerPath: '/api/v2/site/midia/upload' },
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(cameCatalog.getCameImageReadiness).toHaveBeenCalledWith('16654503584');
  });

  it('returns CAME image source diagnostic without provider writes', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/came-catalog/bling-products/16654503584/image/source-diagnostic')
      .expect(200);

    expect(response.body.data).toMatchObject({
      diagnosticType: 'CAME_IMAGE_SOURCE_DIAGNOSTIC',
      extractedRawImageCount: 1,
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(cameCatalog.getCameImageSourceDiagnostic).toHaveBeenCalledWith('16654503584');
  });

  it('returns CAME image verification without provider writes', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/came-catalog/bling-products/16654503584/image/verification')
      .expect(200);

    expect(response.body.data).toMatchObject({
      verificationType: 'CAME_IMAGE_VERIFICATION',
      found: true,
      linked: true,
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(cameCatalog.getCameImageVerification).toHaveBeenCalledWith('16654503584');
  });

  it('returns CAME image preflight without provider writes', async () => {
    const body = {
      confirmedTargetScope: 'DERIVATIVE',
      confirmTargetScope: true,
      confirmedDerivativeProductCode: 'vgatinho-fluflu-04',
      maxImages: 1,
    };

    const response = await request(app.getHttpServer())
      .post('/admin/came-catalog/bling-products/16654503584/image/preflight')
      .send(body)
      .expect(201);

    expect(response.body.data).toMatchObject({
      readinessType: 'CAME_IMAGE_READINESS',
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(cameCatalog.getCameImageReadiness).toHaveBeenCalledWith('16654503584', body);
  });

  it('blocks CAME image execute without provider writes when service blocks', async () => {
    const body = {
      confirmedDerivativeProductCode: 'vgatinho-fluflu-04',
      confirmDerivativeProductCode: true,
      confirmationPhrase: 'I_UNDERSTAND_THIS_UPLOADS_AND_LINKS_REAL_CAME_IMAGE',
    };

    const response = await request(app.getHttpServer())
      .post('/admin/came-catalog/bling-products/16654503584/image/execute-real-controlled')
      .send(body)
      .expect(201);

    expect(response.body.data).toMatchObject({
      executionBlocked: true,
      blockers: ['CAME_IMAGE_REAL_DISABLED'],
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(cameCatalog.executeCameImageRealControlled).toHaveBeenCalledWith('16654503584', body);
  });

  it('returns CAME price readiness without provider writes', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/came-catalog/bling-products/16654503584/price/readiness')
      .expect(200);

    expect(response.body.data).toMatchObject({
      derivativeProductCode: 'vgatinho-fluflu-04',
      requestPreview: {
        method: 'POST',
        providerPath: '/api/v1/preco',
      },
      blockers: ['CAME_PRICE_TABLE_NOT_CONFIRMED'],
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(cameCatalog.getCamePriceReadiness).toHaveBeenCalledWith('16654503584');
  });

  it('returns CAME price tables diagnostic without provider writes', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/came-catalog/bling-products/16654503584/price/tables-diagnostic')
      .expect(200);

    expect(response.body.data).toMatchObject({
      derivativeProductCode: 'vgatinho-fluflu-04',
      documentedEndpoints: {
        priceTables: { providerPath: '/api/v2/site/tabelaPreco' },
        priceTableItems: { providerPath: '/api/v2/site/tabelaPrecoItem' },
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(cameCatalog.getCamePriceTablesDiagnostic).toHaveBeenCalledWith('16654503584');
  });

  it('returns CAME price preflight without provider writes', async () => {
    const body = {
      confirmedDerivativeProductCode: 'vgatinho-fluflu-04',
      confirmedPriceTableId: 1,
      confirmPriceTable: true,
      confirmedPrice: 26.05,
      confirmPrice: true,
    };

    const response = await request(app.getHttpServer())
      .post('/admin/came-catalog/bling-products/16654503584/price/preflight')
      .send(body)
      .expect(201);

    expect(response.body.data).toMatchObject({
      derivativeProductCode: 'vgatinho-fluflu-04',
      requestPreview: {
        method: 'POST',
        providerPath: '/api/v1/preco',
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(cameCatalog.getCamePriceReadiness).toHaveBeenCalledWith('16654503584', body);
  });

  it('returns CAME price execute-real-controlled blocked without provider writes', async () => {
    const body = {
      confirmedDerivativeProductCode: 'vgatinho-fluflu-04',
      confirmedPriceTableId: 1,
      confirmPriceTable: true,
      confirmedPrice: 26.05,
      confirmPrice: true,
      confirmationPhrase: 'I_UNDERSTAND_THIS_UPDATES_REAL_CAME_PRICE',
    };

    const response = await request(app.getHttpServer())
      .post('/admin/came-catalog/bling-products/16654503584/price/execute-real-controlled')
      .send(body)
      .expect(201);

    expect(response.body.data).toMatchObject({
      executionBlocked: true,
      blockers: ['CAME_PRICE_REAL_DISABLED'],
      requestPreview: {
        method: 'POST',
        providerPath: '/api/v1/preco',
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(cameCatalog.executeCamePriceRealControlled).toHaveBeenCalledWith('16654503584', body);
  });

  it('returns CAME stock readiness without provider writes', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/came-catalog/bling-products/16654503584/stock/readiness')
      .expect(200);

    expect(response.body.data).toMatchObject({
      derivativeProductCode: 'vgatinho-fluflu-04',
      payloadPreview: {
        produto: 'vgatinho-fluflu-04',
        deposito: 251,
      },
      requestPreview: {
        method: 'POST',
        providerPath: '/api/v1/estoque',
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(cameCatalog.getCameStockReadiness).toHaveBeenCalledWith('16654503584');
  });

  it('returns CAME stock preflight without provider writes', async () => {
    const body = {
      confirmedDerivativeProductCode: 'vgatinho-fluflu-04',
      confirmDerivativeProductCode: true,
      confirmedDepositId: 251,
      confirmDeposit: true,
      confirmedQuantity: 1,
      confirmQuantity: true,
      confirmedStockType: 1,
      confirmedOperationType: 1,
      confirmedOriginMovement: 1,
      confirmOriginMovement: true,
    };

    const response = await request(app.getHttpServer())
      .post('/admin/came-catalog/bling-products/16654503584/stock/preflight')
      .send(body)
      .expect(201);

    expect(response.body.data).toMatchObject({
      requestPreview: {
        method: 'POST',
        providerPath: '/api/v1/estoque',
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(cameCatalog.getCameStockReadiness).toHaveBeenCalledWith('16654503584', body);
  });

  it('blocks current CAME stock execute-real-controlled by flag without provider writes', async () => {
    const body = {
      confirmedDerivativeProductCode: 'vgatinho-fluflu-04',
      confirmDerivativeProductCode: true,
      confirmedDepositId: 251,
      confirmDeposit: true,
      confirmedQuantity: 1,
      confirmQuantity: true,
      confirmedOriginMovement: 1,
      confirmOriginMovement: true,
    };

    const response = await request(app.getHttpServer())
      .post('/admin/came-catalog/bling-products/16654503584/stock/execute-real-controlled')
      .send(body)
      .expect(201);

    expect(response.body.data).toMatchObject({
      executionBlocked: true,
      blockers: ['CAME_STOCK_MOVEMENT_REAL_DISABLED', 'CAME_STOCK_MOVEMENT_ALREADY_EXECUTED'],
      warnings: ['CAME_STOCK_EXECUTE_BLOCKED_BY_LOCAL_GUARDS_BEFORE_PROVIDER_READS'],
      diagnostics: {
        providerReadsSkipped: true,
        reason: 'BLOCKED_BY_FLAG_OR_LOCAL_IDEMPOTENCY',
      },
      requestPreview: {
        method: 'POST',
        providerPath: '/api/v1/estoque',
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(cameCatalog.executeCameCurrentStockMovementRealControlled).toHaveBeenCalledWith(
      '16654503584',
      body,
    );
  });

  it('returns CAME stock uncertain attempt report without provider writes', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/came-catalog/bling-products/16654503584/stock/uncertain-attempt-report')
      .expect(200);

    expect(response.body.data).toMatchObject({
      attemptFound: true,
      retryBlocked: true,
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(cameCatalog.getCameStockUncertainAttemptReport).toHaveBeenCalledWith('16654503584');
  });

  it('returns CAME stock legacy audit without provider writes', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/came-catalog/bling-products/16654503584/stock/legacy-uncertain-attempt-audit')
      .expect(200);

    expect(response.body.data).toMatchObject({
      oldDerivativeCode: 'vestido-gatinho-fluflu-cinza-04',
      currentDerivativeCode: 'vgatinho-fluflu-04',
      evidence: {
        oldCodeStockTotal: 0,
        currentCodeStockTotal: 0,
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(cameCatalog.getCameStockLegacyUncertainAttemptAudit).toHaveBeenCalledWith('16654503584');
  });

  it('resolves CAME legacy stock attempt locally without provider writes', async () => {
    const body = {
      confirmedLegacyDerivativeCode: 'vestido-gatinho-fluflu-cinza-04',
      confirmedCurrentDerivativeCode: 'vgatinho-fluflu-04',
      confirmedDepositId: 251,
      confirmNoStockForLegacyCode: true,
      confirmNoMovementsForLegacyCode: true,
      confirmNoStockForCurrentCode: true,
      confirmNoMovementsForCurrentCode: true,
      confirmationPhrase: 'I_UNDERSTAND_THIS_ONLY_RESOLVES_LOCAL_LEGACY_STOCK_ATTEMPT',
    };

    const response = await request(app.getHttpServer())
      .post(
        '/admin/came-catalog/bling-products/16654503584/stock/legacy-uncertain-attempt/resolve-local',
      )
      .send(body)
      .expect(201);

    expect(response.body.data).toMatchObject({
      executionBlocked: false,
      idempotencyStatus: 'FAILED',
      writesPerformed: true,
      providerWritesPerformed: false,
    });
    expect(cameCatalog.resolveCameStockLegacyUncertainAttemptLocally).toHaveBeenCalledWith(
      '16654503584',
      body,
    );
  });

  it('returns product uncertain attempt report without provider writes', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/came-catalog/bling-products/16654503584/product/uncertain-attempt-report')
      .expect(200);

    expect(response.body.data).toMatchObject({
      attemptFound: true,
      retryBlocked: true,
      safeToRetry: false,
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(cameCatalog.getProductUncertainAttemptReport).toHaveBeenCalledWith('16654503584');
  });

  it('looks up product provider by code through read-only GET mock', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/came-catalog/bling-products/16654503584/product/provider-lookup')
      .expect(200);

    expect(response.body.data).toMatchObject({
      codigo: 'vestido-gatinho-fluflu-cinza-04',
      method: 'GET',
      found: false,
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(cameCatalog.lookupProductProviderByCode).toHaveBeenCalledWith('16654503584');
  });

  it('repairs uncertain stock movement idempotency locally without provider writes', async () => {
    const response = await request(app.getHttpServer())
      .post('/admin/came-catalog/stock-movement/repair-uncertain-idempotency')
      .send({
        idempotencyKey: 'CAME_STOCK_MOVEMENT:account:16654503584:CAME-SKU-001:251:1:1:1',
        confirmationPhrase:
          'I_UNDERSTAND_THIS_ONLY_REPAIRS_LOCAL_IDEMPOTENCY_FOR_UNCERTAIN_CAME_STOCK_MOVEMENT',
      })
      .expect(201);

    expect(response.body.data).toMatchObject({
      repaired: true,
      writesPerformed: true,
      providerWritesPerformed: false,
    });
    expect(cameCatalog.repairUncertainStockMovementIdempotency).toHaveBeenCalledWith(
      expect.objectContaining({
        confirmationPhrase:
          'I_UNDERSTAND_THIS_ONLY_REPAIRS_LOCAL_IDEMPOTENCY_FOR_UNCERTAIN_CAME_STOCK_MOVEMENT',
      }),
    );
  });

  it('returns mapping readiness without provider writes', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/came-catalog/bling-products/bling-prod-1/mapping-readiness')
      .expect(200);

    expect(response.body.data).toMatchObject({
      productId: 'bling-prod-1',
      sku: 'CAME-SKU-001',
      categoryMappingDiagnostics: {
        blockers: ['CATEGORY_MAPPING_MISSING'],
      },
      brandMappingDiagnostics: {
        blockers: ['BRAND_MAPPING_MISSING'],
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    });
  });

  it('returns CAME mapping plan as read-only', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/came-catalog/bling-products/bling-prod-1/mapping-plan')
      .expect(200);

    expect(response.body.data).toMatchObject({
      blingProductId: 'bling-prod-1',
      sourceCategory: { id: '9649575' },
      sourceBrand: { emptyBrand: true },
      writesPerformed: false,
      providerWritesPerformed: false,
    });
  });

  it('searches Magazord categories and brands as read-only', async () => {
    const categories = await request(app.getHttpServer())
      .get('/admin/came-catalog/magazord/categories/search?query=vestido&limit=20')
      .expect(200);
    const brands = await request(app.getHttpServer())
      .get('/admin/came-catalog/magazord/brands/search?query=came&limit=20')
      .expect(200);

    expect(categories.body.data).toMatchObject({
      query: 'vestido',
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(brands.body.data).toMatchObject({
      query: 'came',
      writesPerformed: false,
      providerWritesPerformed: false,
    });
  });

  it('probes Magazord category/brand paths as read-only', async () => {
    const response = await request(app.getHttpServer())
      .get(
        '/admin/came-catalog/magazord/category-brand-path-probe?categoryQuery=vestido&brandQuery=came',
      )
      .expect(200);

    expect(response.body.data).toMatchObject({
      conclusion: {
        categories: 'NO_CATEGORY_READ_PATH_FOUND',
        brands: 'NO_BRAND_READ_PATH_FOUND',
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    });
  });

  it('requires confirmation for local CAME category and brand mappings', async () => {
    await request(app.getHttpServer())
      .post('/admin/came-catalog/category-mappings/create-local')
      .send({
        sourceBlingCategoryId: '9649575',
        targetMagazordCategoryId: 'mag-cat',
        targetMagazordCategoryName: 'Vestidos',
      })
      .expect(500);

    await request(app.getHttpServer())
      .post('/admin/came-catalog/brand-mappings/create-local')
      .send({
        targetMagazordBrandId: 'mag-brand',
        targetMagazordBrandName: 'CAME KIDS',
      })
      .expect(500);
  });

  it('previews CAME mapping creation without provider writes', async () => {
    const response = await request(app.getHttpServer())
      .post('/admin/came-catalog/brand-mappings/preview')
      .send({
        sourceBlingBrandId: '',
        sourceBlingBrandName: '',
        brandPolicy: 'USE_OPERATOR_SELECTED_MAGAZORD_BRAND',
      })
      .expect(201);

    expect(response.body.data).toMatchObject({
      emptyBrand: true,
      writesPerformed: false,
      providerWritesPerformed: false,
    });
  });
});
