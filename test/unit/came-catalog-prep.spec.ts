import { CameCatalogPrepService } from '../../src/domain/products/came-catalog-prep.service';
import { ApplicationError } from '../../src/common/errors/application-error';

describe('CameCatalogPrepService', () => {
  it('returns CAME catalog status without writes and with real write blocked', async () => {
    const service = makeService();

    const status = await service.getStatus();

    expect(status).toMatchObject({
      accountSlug: 'loja-real-oauth',
      targetDepositId: '251',
      blingOAuthReady: true,
      magazordWriteEnabled: false,
      productSyncRealEnabled: false,
      writesPerformed: false,
    });
    expect(status.blockers).toContain('MAGAZORD_DEPOSIT_MAPPING_NOT_CONFIRMED');
    expect(status.flags.cameCatalogAllowMagazordWrite).toBe(false);
  });

  it('lists only a small candidate set from Bling read API', async () => {
    const products = {
      listProducts: jest
        .fn()
        .mockResolvedValue([rawProduct('1'), rawProduct('2'), rawProduct('3')]),
      getProductById: jest.fn(),
    };
    const service = makeService({ products });

    const result = await service.listCandidates(2);

    expect(products.listProducts).toHaveBeenCalledWith('dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66', {
      limit: 2,
      page: 1,
    });
    expect(result).toMatchObject({
      sourceBlingAccountSlug: 'loja-real-oauth',
      limit: 2,
      count: 3,
      writesPerformed: false,
    });
    expect(result.candidates).toHaveLength(2);
  });

  it('prepares a Magazord payload preview with deposit 251 and blocks real write', async () => {
    const service = makeService();

    const result = await service.prepareMagazordPayload('bling-prod-1');

    expect(result).toMatchObject({
      sourceBlingAccountSlug: 'loja-real-oauth',
      blingProductId: 'bling-prod-1',
      sku: 'CAME-SKU-001',
      targetDepositId: '251',
      readyForRealMagazordWrite: false,
      writesPerformed: false,
    });
    expect(result.magazordPayloadPreview).toMatchObject({
      codigo: 'CAME-SKU-001',
      nome: 'Tenis CAME Kids',
      categoriaId: 'mag-cat-1',
    });
    expect(result.blockers).toContain('MAGAZORD_DEPOSIT_MAPPING_NOT_CONFIRMED');
    expect(result.blockers).toContain('MAGAZORD_PRODUCT_DEPOSIT_FIELD_UNKNOWN');
    expect(result.pavaniReferenceEvidence).toMatchObject({
      reference: 'PAVANI_186_READ_ONLY_REFERENCE',
      expectedDepositId: '186',
    });
    expect(result.pavaniProductReferenceEvidence).toMatchObject({
      productId: '58381',
      confidence: 'FOUND_IN_ORDER_ONLY',
    });
    expect(result.productDepositMappingHypothesis).toMatchObject({
      likelyWritePath: 'UNKNOWN',
      confidence: 'FOUND_IN_ORDER_ONLY',
    });
    expect(result.depositWritePathCandidate).toBe('STOCK_MOVEMENT');
    expect(result.likelyWritePath).toBe('STOCK_MOVEMENT');
    expect(result.confidence).toBe('DOCS_SUPPORT_STOCK_DEPOSIT_FIELD');
    expect(result.stockMovementPreview).toMatchObject({
      targetDepositId: '251',
      requiresDerivativeCode: true,
      derivativeCodeSource: 'fromBlingSku',
      stockMovementPayloadPreview: {
        produto: 'CAME-SKU-001',
        deposito: 251,
      },
      requestPreview: {
        method: 'POST',
        providerPath: '/v1/estoque',
        wouldSendBody: true,
      },
      readyForRealMagazordStockWrite: false,
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(result.stockMovementPreview.blockers).toContain(
      'MAGAZORD_STOCK_MOVEMENT_ORIGIN_NOT_CONFIRMED',
    );
    expect(result.depositDiscoveryDiagnostics).toMatchObject({
      confidence: 'FOUND_IN_ORDER_ONLY',
    });
    expect(result.depositPathProbeSummary).toMatchObject({
      recommended: true,
      nextDiagnosticEndpoint:
        '/admin/magazord/catalog/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/deposit-path-probe',
    });
    expect(result.productReadDiagnostics).toMatchObject({
      attempted: true,
      found: false,
      errorCode: 'MAGAZORD_PRODUCT_NOT_FOUND',
    });
    expect(result.stockReadDiagnostics).toMatchObject({
      attempted: true,
      found: false,
      errorCode: 'MAGAZORD_STOCK_NOT_FOUND',
    });
    expect(result.nextRecommendedAction).toContain('confirmar');
    expect(result.discoveredDepositFieldCandidates).toEqual([
      expect.objectContaining({
        path: 'data.arrayPedidoRastreio[0].pedidoItem[0].deposito',
      }),
    ]);
    expect(result.providerContractChecks).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'DEPOSIT_251_MAPPING_CONFIRMED', passed: false }),
        expect.objectContaining({ id: 'MAGAZORD_REAL_WRITE_DISABLED', passed: true }),
      ]),
    );
  });

  it('does not call Magazord write while preparing payload', async () => {
    const products = {
      listProducts: jest.fn(),
      getProductById: jest.fn().mockResolvedValue(rawProduct('bling-prod-1')),
    };
    const service = makeService({ products });

    await service.prepareMagazordPayload('bling-prod-1');

    expect(products.getProductById).toHaveBeenCalledTimes(1);
    expect(products.listProducts).not.toHaveBeenCalled();
  });

  it('returns a dry-run response when Pavani Magazord diagnostics fail with 404', async () => {
    const service = makeService({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(rawProduct('16654503584')),
      },
      depositDiscovery: {
        getPavaniReferenceSummary: jest.fn().mockResolvedValue({
          reference: 'PAVANI_186_READ_ONLY_REFERENCE',
          expectedDepositId: '186',
          discoveredDepositFieldCandidates: [],
          writesPerformed: false,
        }),
        debugFirstMappedPavaniProduct: jest.fn().mockRejectedValue(
          Object.assign(new Error('Magazord product not found'), {
            code: 'MAGAZORD_PRODUCT_NOT_FOUND',
            statusCode: 404,
          }),
        ),
      },
      stockMovementPrep: echoStockMovementPrep(),
    });

    const result = await service.prepareMagazordPayload('16654503584');

    expect(result).toMatchObject({
      sourceBlingAccountSlug: 'loja-real-oauth',
      blingProductId: '16654503584',
      readyForRealMagazordWrite: false,
      writesPerformed: false,
      depositPathProbeSummary: {
        status: 'NO_READ_PATH_FOUND',
        recommended: true,
      },
      depositDiscoveryDiagnostics: {
        confidence: 'FOUND_IN_ORDER_ONLY',
      },
    });
    expect(result.blockers).toEqual(
      expect.arrayContaining([
        'MAGAZORD_DEPOSIT_MAPPING_NOT_CONFIRMED',
        'MAGAZORD_PRODUCT_DEPOSIT_FIELD_UNKNOWN',
      ]),
    );
    expect(result.productReadDiagnostics).toMatchObject({
      attempted: true,
      found: false,
      statusCode: 404,
      errorCode: 'MAGAZORD_PRODUCT_NOT_FOUND',
    });
  });

  it('keeps dry-run successful for a real-like CAME product when Magazord diagnostics are 404', async () => {
    const service = makeService({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue({
          id: '16654503584',
          codigo: 'vestido-gatinho fluflu cinza-04',
          nome: 'Vestido Gatinho Fluflu Cinza 04',
          descricao: 'Produto CAME piloto',
          preco: 89.9,
          situacao: 'ATIVO',
          formato: 'S',
          estoque: { saldoFisicoTotal: -1 },
        }),
      },
      depositDiscovery: {
        getPavaniReferenceSummary: jest.fn().mockResolvedValue({
          reference: 'PAVANI_186_READ_ONLY_REFERENCE',
          expectedDepositId: '186',
          discoveredDepositFieldCandidates: [],
          writesPerformed: false,
        }),
        debugFirstMappedPavaniProduct: jest.fn().mockRejectedValue(
          Object.assign(new Error('Magazord product not found'), {
            code: 'MAGAZORD_PRODUCT_NOT_FOUND',
            statusCode: 404,
          }),
        ),
      },
      stockMovementPrep: echoStockMovementPrep(),
    });

    const result = await service.prepareFullPilotPackage('16654503584', {
      targetDepositId: 251,
      quantityForStockDryRun: 1,
      tipo: 1,
      tipoOperacao: 0,
      origemMovimento: null,
      includeImages: false,
      includePrice: true,
      includeStockMovement: true,
    });

    expect(result).toMatchObject({
      sourceBlingAccountSlug: 'loja-real-oauth',
      selectedBlingProduct: {
        id: '16654503584',
        sku: 'vestido-gatinho fluflu cinza-04',
        variations: [],
        stock: -1,
      },
      productPayloadPreview: expect.any(Object),
      variationPayloadPreview: [],
      pricePayloadPreview: expect.any(Object),
      stockMovementPreview: {
        providerPath: '/v1/estoque',
        payloadPreview: {
          produto: 'vestido-gatinho-fluflu-cinza-04',
          deposito: 251,
          quantidade: 1,
        },
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(result.readiness.blockers).toEqual(
      expect.arrayContaining([
        'MAGAZORD_DEPOSIT_MAPPING_NOT_CONFIRMED',
        'MAGAZORD_PRODUCT_DEPOSIT_FIELD_UNKNOWN',
        'MAGAZORD_DERIVATIVE_CODE_NOT_CONFIRMED',
        'MAGAZORD_STOCK_MOVEMENT_ORIGIN_NOT_CONFIRMED',
      ]),
    );
    expect(JSON.stringify(result)).toContain('NO_READ_PATH_FOUND');
    expect(result.skuSanitization).toMatchObject({
      originalSku: 'vestido-gatinho fluflu cinza-04',
      normalizedSku: 'vestido-gatinho-fluflu-cinza-04',
      derivativeCodeCandidate: 'vestido-gatinho-fluflu-cinza-04',
      requiresOperatorConfirmation: true,
    });
    expect(result.stockPolicy).toMatchObject({
      blingStockRaw: -1,
      quantityForStockDryRun: 1,
      willNeverUseNegativeStockForMagazord: true,
      requiresOperatorQuantityConfirmation: true,
    });
    expect(result.readiness.warnings).not.toContain('Error');
    expect(result.productPayloadValidation).toMatchObject({
      valid: true,
      errors: [],
      warnings: expect.arrayContaining([
        expect.objectContaining({
          field: '$product',
          code: 'BLING_PRODUCT_CANONICAL_MAPPING_USED_SAFE_FALLBACK',
          severity: 'WARNING',
        }),
        expect.objectContaining({
          field: 'estoque',
          code: 'BLING_PRODUCT_STOCK_NEGATIVE_REQUIRES_POLICY',
          severity: 'WARNING',
        }),
      ]),
    });
    expect(result.readiness.blockers).not.toContain('PRODUCT_PAYLOAD_INVALID');
    expect(result.canonicalMappingDiagnostics).toMatchObject({
      attempted: true,
      usedFallback: true,
      fallbackReason: 'BLING_STOCK_NEGATIVE_SEPARATED_TO_STOCK_POLICY',
      recoverable: true,
      missingFields: [],
      invalidFields: expect.arrayContaining([
        expect.objectContaining({
          field: 'estoque',
          code: 'BLING_PRODUCT_STOCK_NEGATIVE_REQUIRES_POLICY',
          severity: 'WARNING',
        }),
      ]),
    });
    expect(result.categoryMappingDiagnostics).toMatchObject({
      existingCategoryMappingFound: true,
      targetMagazordCategoryId: 'mag-cat-1',
    });
    expect(result.brandMappingDiagnostics).toMatchObject({
      existingBrandMappingFound: true,
      targetMagazordBrandId: 'mag-brand-1',
    });
    expect(result.operatorActionChecklist).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'CONFIRM_DERIVATIVE_CODE' }),
        expect.objectContaining({ id: 'PREPARE_CATEGORY_MAPPING' }),
        expect.objectContaining({ id: 'PREPARE_BRAND_MAPPING' }),
      ]),
    );
    expect(result.pilotProductReadiness).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'PRODUCT_PAYLOAD_MINIMUM_FIELDS_READY',
          passed: true,
        }),
        expect.objectContaining({
          id: 'PRODUCT_PAYLOAD_WARNINGS_ONLY',
          passed: true,
        }),
        expect.objectContaining({
          id: 'CANONICAL_MAPPING_DIAGNOSTIC_AVAILABLE',
          passed: true,
        }),
        expect.objectContaining({
          id: 'MAGAZORD_STOCK_QUANTITY_OPERATOR_CONFIRMED',
          passed: false,
        }),
        expect.objectContaining({
          id: 'REAL_PRODUCT_WRITE_DISABLED',
          passed: false,
        }),
      ]),
    );
  });

  it('prepares a full pilot package with product, price and stock movement previews only', async () => {
    const stockMovementPrep = {
      prepare: jest.fn().mockReturnValue({
        payloadPreview: {
          produto: 'CAME-SKU-001',
          deposito: 251,
          quantidade: 1,
          tipo: 1,
          tipoOperacao: 0,
          origemMovimento: null,
          dataHoraMovimento: '2026-05-26T12:00:00.000Z',
        },
        requestPreview: {
          method: 'POST',
          providerPath: '/v1/estoque',
          wouldSendBody: true,
          bodyTopLevelKeys: ['produto', 'deposito'],
          bodyByteLength: 120,
        },
        readiness: {
          readyForDryRun: false,
          readyForRealMagazordStockWrite: false,
          blockers: [
            'MAGAZORD_STOCK_MOVEMENT_ORIGIN_NOT_CONFIRMED',
            'CAME_STOCK_MOVEMENT_REAL_DISABLED',
          ],
          warnings: ['MAGAZORD_STOCK_MOVEMENT_DRY_RUN_ONLY'],
        },
      }),
    };
    const service = makeService({ stockMovementPrep });

    const result = await service.prepareFullPilotPackage('bling-prod-1', {
      targetDepositId: 251,
      quantityForStockDryRun: 1,
      tipo: 1,
      tipoOperacao: 0,
      origemMovimento: null,
      includeImages: false,
      includePrice: true,
      includeStockMovement: true,
    });

    expect(result).toMatchObject({
      sourceBlingAccountSlug: 'loja-real-oauth',
      targetDepositId: 251,
      selectedBlingProduct: {
        id: 'bling-prod-1',
        sku: 'CAME-SKU-001',
        nome: 'Tenis CAME Kids',
      },
      productPayloadPreview: {
        codigo: 'CAME-SKU-001',
      },
      pricePayloadPreview: {
        sku: 'CAME-SKU-001',
        preco: 99.9,
      },
      stockMovementPreview: {
        providerPath: '/v1/estoque',
        payloadPreview: {
          produto: 'CAME-SKU-001',
          deposito: 251,
        },
      },
      mappingPreview: {
        derivativeCodeCandidate: 'CAME-SKU-001',
        derivativeCodeSource: 'BLING_VARIATION_SKU',
        wouldCreateProductMapping: true,
        wouldCreateVariationMapping: true,
      },
      skuSanitization: {
        originalSku: 'CAME-SKU-001',
        normalizedSku: 'CAME-SKU-001',
        derivativeCodeCandidate: 'CAME-SKU-001',
        requiresOperatorConfirmation: true,
      },
      stockPolicy: {
        blingStockRaw: 5,
        quantityForStockDryRun: 1,
        willNeverUseNegativeStockForMagazord: true,
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(result.readiness.readyForRealMagazordProductWrite).toBe(false);
    expect(result.readiness.readyForRealMagazordStockWrite).toBe(false);
    expect(result.readiness.executionAllowed).toBe(false);
    expect(result.readiness.blockers).toContain('MAGAZORD_DERIVATIVE_CODE_NOT_CONFIRMED');
    expect(result.readiness.blockers).toContain(
      'MAGAZORD_DERIVATIVE_CODE_REQUIRES_OPERATOR_CONFIRMATION',
    );
    expect(result.readiness.blockers).toContain('CAME_PRODUCT_REAL_WRITE_DISABLED');
    expect(result.readiness.blockers).toContain('CAME_STOCK_MOVEMENT_REAL_DISABLED');
    expect(result.productPayloadValidation).toMatchObject({
      valid: true,
      warnings: expect.arrayContaining([
        expect.objectContaining({
          field: 'descricaoCurta',
          code: 'PRODUCT_DESCRIPTION_EMPTY',
        }),
      ]),
    });
    expect(result.categoryMappingDiagnostics).toMatchObject({
      sourceCategoryIdFromBling: 'bling-cat-1',
      sourceCategoryNameFromBling: 'Calcados infantis',
      existingCategoryMappingFound: true,
      targetMagazordCategoryId: 'mag-cat-1',
    });
    expect(result.brandMappingDiagnostics).toMatchObject({
      sourceBrandIdFromBling: 'bling-brand-1',
      sourceBrandNameFromBling: 'CAME KIDS',
      existingBrandMappingFound: true,
      targetMagazordBrandId: 'mag-brand-1',
    });
    expect(result.operatorActionChecklist).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'CONFIRM_DERIVATIVE_CODE' }),
        expect.objectContaining({ id: 'PREPARE_CATEGORY_MAPPING', status: 'DONE' }),
        expect.objectContaining({ id: 'PREPARE_BRAND_MAPPING', status: 'DONE' }),
      ]),
    );
    expect(stockMovementPrep.prepare).toHaveBeenCalledWith(
      expect.objectContaining({
        magazordDerivativeCode: 'CAME-SKU-001',
        targetDepositId: 251,
        tipoOperacao: 0,
      }),
    );
  });

  it('explains missing category and brand mappings without generic Error warnings', async () => {
    const service = makeService({
      catalogResolver: {
        resolveCategoryForProduct: jest.fn().mockResolvedValue({
          resolved: false,
          missingReason: 'CATEGORY_MAPPING_NOT_FOUND',
          warnings: ['Category mapping must be prepared before product sync'],
        }),
        resolveBrandForProduct: jest.fn().mockResolvedValue({
          resolved: false,
          missingReason: 'BRAND_MAPPING_NOT_FOUND',
          warnings: ['Brand mapping should be prepared before product sync'],
        }),
      },
    });

    const result = await service.prepareFullPilotPackage('bling-prod-1', {
      targetDepositId: 251,
      quantityForStockDryRun: 1,
      tipo: 1,
      tipoOperacao: 0,
      origemMovimento: null,
    });

    expect(result.readiness.warnings).not.toContain('Error');
    expect(result.productPayloadValidation).toMatchObject({
      valid: false,
      errors: expect.arrayContaining([
        expect.objectContaining({ field: 'categoriaId', code: 'CATEGORY_MAPPING_MISSING' }),
        expect.objectContaining({ field: 'marcaId', code: 'BRAND_MAPPING_MISSING' }),
      ]),
    });
    expect(result.categoryMappingDiagnostics).toMatchObject({
      existingCategoryMappingFound: false,
      blockers: ['CATEGORY_MAPPING_MISSING'],
      nextRecommendedAction: expect.stringContaining('mapping local de categoria'),
    });
    expect(result.brandMappingDiagnostics).toMatchObject({
      existingBrandMappingFound: false,
      blockers: ['BRAND_MAPPING_MISSING'],
      nextRecommendedAction: expect.stringContaining('mapping local de marca'),
    });
    expect(result.readiness.blockers).toEqual(
      expect.arrayContaining(['CATEGORY_MAPPING_MISSING', 'BRAND_MAPPING_MISSING']),
    );
  });

  it('builds a CAME mapping plan without creating mappings', async () => {
    const service = makeService({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue({
          id: '16654503584',
          codigo: 'vestido-gatinho fluflu cinza-04',
          nome: 'Vestido Infantil Blogueira Gatinhos Verao Confortavel Bonito',
          preco: 26.05,
          situacao: 'ATIVO',
          formato: 'S',
          categoria: { id: '9649575' },
          marca: '',
          estoque: { saldoFisicoTotal: -1 },
        }),
      },
      catalogResolver: {
        resolveCategoryForProduct: jest.fn().mockResolvedValue({
          resolved: false,
          missingReason: 'CATEGORY_MAPPING_NOT_FOUND',
          warnings: [],
        }),
        resolveBrandForProduct: jest.fn().mockResolvedValue({
          resolved: false,
          missingReason: 'BRAND_MAPPING_NOT_FOUND',
          warnings: [],
        }),
      },
    });

    const result = await service.getMappingPlan('16654503584');

    expect(result).toMatchObject({
      blingProductId: '16654503584',
      sku: 'vestido-gatinho fluflu cinza-04',
      sourceCategory: { id: '9649575' },
      sourceBrand: { emptyBrand: true },
      proposedCategoryMapping: { sourceBlingCategoryId: '9649575' },
      proposedBrandPolicy: {
        brandPolicyOptions: expect.arrayContaining(['USE_OPERATOR_SELECTED_MAGAZORD_BRAND']),
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(result.warnings).toContain('BRAND_SOURCE_MISSING');
  });

  it('requires confirmation and target id for local CAME category mapping', async () => {
    const service = makeService();

    expect(() =>
      service.previewCategoryMapping({
        sourceBlingCategoryId: '9649575',
        sourceBlingCategoryName: 'Vestidos',
      }),
    ).not.toThrow();

    await expect(
      service.createLocalCategoryMapping({
        sourceBlingCategoryId: '9649575',
        sourceBlingCategoryName: 'Vestidos',
        targetMagazordCategoryId: 'mag-cat-vestidos',
        targetMagazordCategoryName: 'Vestidos infantis',
      }),
    ).rejects.toThrow('CAME category mapping confirmation required');
  });

  it('creates local CAME category and brand mappings with provider writes disabled', async () => {
    const service = makeService();

    const category = await service.createLocalCategoryMapping({
      sourceBlingCategoryId: '9649575',
      sourceBlingCategoryName: 'Vestidos',
      targetMagazordCategoryId: 'mag-cat-vestidos',
      targetMagazordCategoryName: 'Vestidos infantis',
      confirmationPhrase: 'I_UNDERSTAND_THIS_ONLY_CREATES_LOCAL_CAME_CATEGORY_MAPPING',
    });
    const brand = await service.createLocalBrandMapping({
      sourceBlingBrandId: '',
      sourceBlingBrandName: '',
      brandPolicy: 'USE_OPERATOR_SELECTED_MAGAZORD_BRAND',
      targetMagazordBrandId: 'mag-brand-came',
      targetMagazordBrandName: 'CAME KIDS',
      confirmationPhrase: 'I_UNDERSTAND_THIS_ONLY_CREATES_LOCAL_CAME_BRAND_MAPPING',
    });

    expect(category).toMatchObject({
      writesPerformed: true,
      providerWritesPerformed: false,
      mapping: {
        blingCategoryId: '9649575',
        magazordCategoryId: 'mag-cat-vestidos',
      },
    });
    expect(brand).toMatchObject({
      writesPerformed: true,
      providerWritesPerformed: false,
      mapping: {
        blingBrandId: 'CAME_EMPTY_BRAND_OPERATOR_SELECTED',
        magazordBrandId: 'mag-brand-came',
      },
    });
  });

  it('recognizes existing local category and empty-brand mappings in the pilot package', async () => {
    const service = makeService({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue({
          id: '16654503584',
          codigo: 'vestido-gatinho fluflu cinza-04',
          nome: 'Vestido Infantil Blogueira Gatinhos Verao Confortavel Bonito',
          descricao: 'Produto CAME piloto',
          preco: 26.05,
          situacao: 'ATIVO',
          formato: 'S',
          categoria: { id: '9649575' },
          marca: '',
          estoque: { saldoFisicoTotal: -1 },
        }),
      },
      catalogResolver: {
        resolveCategoryForProduct: jest.fn().mockResolvedValue({
          resolved: true,
          mapping: {
            id: 'category-mapping-1',
            name: 'Vestidos',
            path: 'Vestidos',
            blingCategoryId: '9649575',
            magazordCategoryId: 'mag-cat-vestidos',
            syncStatus: 'PENDING',
          },
          warnings: [],
        }),
        resolveBrandForProduct: jest.fn().mockResolvedValue({
          resolved: false,
          missingReason: 'BRAND_MAPPING_NOT_FOUND',
          warnings: [],
        }),
      },
      brandMapping: {
        findByBlingBrandId: jest.fn().mockResolvedValue({
          id: 'brand-mapping-1',
          blingBrandId: 'CAME_EMPTY_BRAND_OPERATOR_SELECTED',
          magazordBrandId: 'mag-brand-came',
          name: 'CAME KIDS',
          syncStatus: 'PENDING',
        }),
        upsertManualMapping: jest.fn(),
      },
    });

    const result = await service.prepareFullPilotPackage('16654503584', {
      targetDepositId: 251,
      quantityForStockDryRun: 1,
      tipo: 1,
      tipoOperacao: 0,
      origemMovimento: null,
    });

    expect(result.categoryMappingDiagnostics.existingCategoryMappingFound).toBe(true);
    expect(result.brandMappingDiagnostics.existingBrandMappingFound).toBe(true);
    expect(result.productPayloadValidation.errors).toEqual(
      expect.not.arrayContaining([
        expect.objectContaining({ code: 'CATEGORY_MAPPING_MISSING' }),
        expect.objectContaining({ code: 'BRAND_MAPPING_MISSING' }),
        expect.objectContaining({ code: 'BLING_PRODUCT_CANONICAL_MAPPING_FAILED' }),
      ]),
    );
    expect(result.productPayloadPreview).toMatchObject({
      categoriaId: 'mag-cat-vestidos',
      marcaId: 'mag-brand-came',
    });
    expect(result.readiness.readyForRealMagazordProductWrite).toBe(false);
  });

  it('keeps fallback blocking when Bling SKU is missing', async () => {
    const service = makeService({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue({
          id: '16654503584',
          codigo: '',
          nome: 'Vestido Infantil Blogueira Gatinhos Verao Confortavel Bonito',
          descricao: 'Produto CAME piloto',
          preco: 26.05,
          situacao: 'ATIVO',
          formato: 'S',
          categoria: { id: '9649575' },
          marca: '',
          estoque: { saldoFisicoTotal: 1 },
        }),
      },
    });

    const result = await service.prepareFullPilotPackage('16654503584', {
      targetDepositId: 251,
      quantityForStockDryRun: 1,
      tipo: 1,
      tipoOperacao: 0,
      origemMovimento: null,
    });

    expect(result.productPayloadValidation).toMatchObject({
      valid: false,
      errors: expect.arrayContaining([
        expect.objectContaining({
          field: 'codigo',
          code: 'BLING_PRODUCT_SKU_MISSING',
          severity: 'BLOCKER',
        }),
      ]),
    });
    expect(result.readiness.blockers).toContain('PRODUCT_PAYLOAD_INVALID');
    expect(result.canonicalMappingDiagnostics).toMatchObject({
      usedFallback: true,
      recoverable: false,
      missingFields: expect.arrayContaining(['codigo']),
    });
  });

  it('keeps fallback blocking when Bling name is missing', async () => {
    const service = makeService({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue({
          id: '16654503584',
          codigo: 'CAME-SKU-001',
          nome: '',
          descricao: 'Produto CAME piloto',
          preco: 26.05,
          situacao: 'ATIVO',
          formato: 'S',
          categoria: { id: '9649575' },
          marca: '',
          estoque: { saldoFisicoTotal: 1 },
        }),
      },
    });

    const result = await service.prepareFullPilotPackage('16654503584', {
      targetDepositId: 251,
      quantityForStockDryRun: 1,
      tipo: 1,
      tipoOperacao: 0,
      origemMovimento: null,
    });

    expect(result.productPayloadValidation.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          field: 'nome',
          code: 'BLING_PRODUCT_NAME_MISSING',
          severity: 'BLOCKER',
        }),
      ]),
    );
    expect(result.readiness.blockers).toContain('PRODUCT_PAYLOAD_INVALID');
  });

  it('keeps fallback blocking when Bling price is invalid', async () => {
    const service = makeService({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue({
          id: '16654503584',
          codigo: 'CAME-SKU-001',
          nome: 'Vestido Infantil Blogueira Gatinhos Verao Confortavel Bonito',
          descricao: 'Produto CAME piloto',
          preco: -26.05,
          situacao: 'ATIVO',
          formato: 'S',
          categoria: { id: '9649575' },
          marca: '',
          estoque: { saldoFisicoTotal: 1 },
        }),
      },
    });

    const result = await service.prepareFullPilotPackage('16654503584', {
      targetDepositId: 251,
      quantityForStockDryRun: 1,
      tipo: 1,
      tipoOperacao: 0,
      origemMovimento: null,
    });

    expect(result.productPayloadValidation.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          field: 'preco',
          code: 'BLING_PRODUCT_PRICE_INVALID',
          severity: 'BLOCKER',
        }),
      ]),
    );
    expect(result.readiness.blockers).toContain('PRODUCT_PAYLOAD_INVALID');
  });

  it('keeps final preflight blocked when operator confirmations are missing', async () => {
    const service = makeService();

    const result = await service.finalPreflight('bling-prod-1', {
      targetDepositId: 251,
      confirmedDerivativeCode: 'CAME-SKU-001',
      confirmedInitialStockQuantity: 1,
      tipo: 1,
      tipoOperacao: 1,
      origemMovimento: null,
      includeImages: false,
      includePrice: true,
      includeStockMovement: true,
    });

    expect(result.finalPreflight).toMatchObject({
      stage: 'DRY_RUN_READY',
      readyForRealProductWrite: false,
      readyForRealStockWrite: false,
      readyForFutureControlledExecution: false,
      executionAllowed: false,
    });
    expect(result.finalPreflight.blockers).toEqual(
      expect.arrayContaining([
        'MAGAZORD_DERIVATIVE_CODE_REQUIRES_OPERATOR_CONFIRMATION',
        'CAME_STOCK_QUANTITY_REQUIRES_OPERATOR_CONFIRMATION',
        'MAGAZORD_STOCK_MOVEMENT_ORIGIN_NOT_CONFIRMED',
      ]),
    );
    expect(result.finalPreflight.confirmations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'CONFIRM_DERIVATIVE_CODE', status: 'PENDING' }),
        expect.objectContaining({ id: 'CONFIRM_INITIAL_STOCK_QUANTITY', status: 'PENDING' }),
      ]),
    );
    expect(result.writesPerformed).toBe(false);
    expect(result.providerWritesPerformed).toBe(false);
  });

  it('marks final preflight ready for a future controlled prompt when local confirmations are done', async () => {
    const service = makeService({
      config: { cameStockMovementAllowedOriginMovements: ['1'] },
      stockMovementPrep: echoStockMovementPrep(),
    });

    const result = await service.finalPreflight('bling-prod-1', {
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
      includeImages: false,
      includePrice: true,
      includeStockMovement: true,
    });

    expect(result.stockMovementPreview?.payloadPreview).toMatchObject({
      produto: 'CAME-SKU-001',
      quantidade: 1,
      origemMovimento: 1,
    });
    expect(result.finalPreflight).toMatchObject({
      stage: 'READY_FOR_FUTURE_REAL_CONTROLLED_PROMPT',
      readyForRealProductWrite: false,
      readyForRealStockWrite: false,
      readyForFutureControlledExecution: true,
      executionAllowed: false,
    });
    expect(result.finalPreflight.blockers).not.toContain('MAGAZORD_DERIVATIVE_CODE_NOT_CONFIRMED');
    expect(result.finalPreflight.blockers).not.toContain(
      'MAGAZORD_DERIVATIVE_CODE_REQUIRES_OPERATOR_CONFIRMATION',
    );
    expect(result.finalPreflight.blockers).not.toContain(
      'CAME_STOCK_QUANTITY_REQUIRES_OPERATOR_CONFIRMATION',
    );
    expect(result.finalPreflight.blockers).not.toContain(
      'MAGAZORD_STOCK_MOVEMENT_ORIGIN_NOT_CONFIRMED',
    );
    expect(result.finalPreflight.warnings).toEqual(
      expect.arrayContaining([
        'MAGAZORD_STOCK_MOVEMENT_ORIGIN_REQUIRES_PROVIDER_CONFIRMATION',
        'MAGAZORD_DEPOSIT_MAPPING_CONFIRMED_BY_OPERATOR_PENDING_REAL_VALIDATION',
      ]),
    );
    expect(result.originMovementDiagnostics).toMatchObject({
      provided: true,
      value: 1,
      source: 'OPERATOR_PROVIDED',
      allowedByConfig: true,
    });
  });

  it('keeps final preflight blocked when origemMovimento is operator provided but not allowlisted', async () => {
    const service = makeService({ stockMovementPrep: echoStockMovementPrep() });

    const result = await service.finalPreflight('bling-prod-1', {
      targetDepositId: 251,
      confirmedDerivativeCode: 'CAME-SKU-001',
      confirmedInitialStockQuantity: 1,
      tipo: 1,
      tipoOperacao: 0,
      origemMovimento: 7,
      confirmDerivativeCode: true,
      confirmInitialStockQuantity: true,
      confirmStockMovementOrigin: true,
      confirmDepositStockMovementHypothesis: true,
    });

    expect(result.finalPreflight.stage).toBe('DRY_RUN_READY');
    expect(result.finalPreflight.blockers).toContain(
      'MAGAZORD_STOCK_MOVEMENT_ORIGIN_NOT_ALLOWED_BY_CONFIG',
    );
    expect(result.finalPreflight.warnings).toContain(
      'MAGAZORD_STOCK_MOVEMENT_ORIGIN_OPERATOR_PROVIDED_BUT_NOT_CONFIRMED',
    );
    expect(result.originMovementDiagnostics).toMatchObject({
      provided: true,
      allowedByConfig: false,
      knownAllowedValues: [],
    });
  });

  it('reports CAME stock movement allowlist status with safe defaults', () => {
    const service = makeService();

    const result = service.getStockMovementAllowlistStatus();

    expect(result).toMatchObject({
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
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(result.blockers).toEqual(
      expect.arrayContaining([
        'CAME_STOCK_MOVEMENT_DERIVATIVE_CODE_NOT_ALLOWED',
        'MAGAZORD_STOCK_MOVEMENT_ORIGIN_NOT_ALLOWED_BY_CONFIG',
        'CAME_STOCK_MOVEMENT_REAL_DISABLED',
      ]),
    );
  });

  it('reports pilot derivative and origemMovimento as allowlisted when configured locally', () => {
    const service = makeService({
      config: {
        cameStockMovementAllowedDerivativeCodes: ['vestido-gatinho-fluflu-cinza-04'],
        cameStockMovementAllowedDepositIds: ['251'],
        cameStockMovementAllowedOriginMovements: ['1'],
      },
    });

    const result = service.getStockMovementAllowlistStatus();

    expect(result.pilotAllowlistStatus).toMatchObject({
      derivativeCodeAllowed: true,
      depositAllowed: true,
      originMovementAllowed: true,
      readyForRealStockWrite: false,
      executionAllowed: false,
    });
    expect(result.warnings).toContain(
      'MAGAZORD_STOCK_MOVEMENT_ORIGIN_ALLOWED_BY_LOCAL_CONFIG_BUT_REQUIRES_PROVIDER_CONFIRMATION',
    );
  });

  it('keeps final preflight blocked for invalid derivative code and invalid stock quantity', async () => {
    const service = makeService({ stockMovementPrep: echoStockMovementPrep() });

    const result = await service.finalPreflight('bling-prod-1', {
      targetDepositId: 251,
      confirmedDerivativeCode: 'DIFFERENT-SKU',
      confirmedInitialStockQuantity: 0,
      tipo: 1,
      tipoOperacao: 0,
      origemMovimento: 1,
      confirmDerivativeCode: true,
      confirmInitialStockQuantity: true,
      confirmDepositStockMovementHypothesis: true,
    });

    expect(result.finalPreflight.stage).toBe('DRY_RUN_READY');
    expect(result.finalPreflight.blockers).toEqual(
      expect.arrayContaining([
        'MAGAZORD_DERIVATIVE_CODE_NOT_CONFIRMED',
        'CAME_STOCK_QUANTITY_INVALID',
      ]),
    );
    expect(result.finalPreflight.warnings).toContain('MAGAZORD_DERIVATIVE_CODE_OPERATOR_OVERRIDE');
    expect(result.stockPolicy.quantityForStockDryRun).toBe(1);
  });

  it('builds stock movement real contract preview without provider writes', async () => {
    const service = makeService({
      config: {
        cameStockMovementAllowedDerivativeCodes: ['CAME-SKU-001'],
        cameStockMovementAllowedDepositIds: ['251'],
        cameStockMovementAllowedOriginMovements: ['1'],
      },
      stockMovementPrep: echoStockMovementPrep(),
    });

    const result = await service.stockMovementRealContractPreview('bling-prod-1', {
      targetDepositId: 251,
      confirmedDerivativeCode: 'CAME-SKU-001',
      confirmedInitialStockQuantity: 1,
      tipo: 1,
      tipoOperacao: 0,
      origemMovimento: 1,
      confirmDerivativeCode: true,
      confirmInitialStockQuantity: true,
      confirmStockMovementOrigin: true,
      confirmDepositStockMovementHypothesis: true,
    });

    expect(result).toMatchObject({
      providerPath: '/v1/estoque',
      method: 'POST',
      payloadPreview: {
        produto: 'CAME-SKU-001',
        deposito: 251,
        quantidade: 1,
        origemMovimento: 1,
      },
      antiAccidentalWrite: {
        providerWritesPerformed: false,
        writesPerformed: false,
        realExecutionImplemented: false,
      },
      requiredConfirmationPhrase: 'I_UNDERSTAND_THIS_MOVES_REAL_MAGAZORD_STOCK_FOR_CAME_251',
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(result.requiredFutureFlags.allowedOriginMovements).toMatchObject({
      env: 'CAME_STOCK_MOVEMENT_ALLOWED_ORIGIN_MOVEMENTS',
      mustInclude: '1',
      configuredValues: ['1'],
    });
    expect(result.blockers).toContain('CAME_STOCK_MOVEMENT_REAL_DISABLED');
    expect(result.blockers).not.toContain('CAME_STOCK_MOVEMENT_DERIVATIVE_CODE_NOT_ALLOWED');
    expect(result.blockers).not.toContain('MAGAZORD_STOCK_MOVEMENT_ORIGIN_NOT_ALLOWED_BY_CONFIG');
    expect(result.warnings).toContain(
      'MAGAZORD_STOCK_MOVEMENT_ORIGIN_ALLOWED_BY_LOCAL_CONFIG_BUT_REQUIRES_PROVIDER_CONFIRMATION',
    );
  });

  it('blocks real controlled stock movement when real flag is disabled before provider writes', async () => {
    const stockMovementPrep = echoStockMovementPrep();
    const magazordStocks = { moveStock: jest.fn() };
    const service = makeService({
      config: {
        cameStockMovementAllowedDerivativeCodes: ['CAME-SKU-001'],
        cameStockMovementAllowedDepositIds: ['251'],
        cameStockMovementAllowedOriginMovements: ['1'],
      },
      stockMovementPrep,
      magazordStocks,
    });

    const result = await service.executeStockMovementRealControlled('16654503584', {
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
    });

    expect(result).toMatchObject({
      executionBlocked: true,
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
    expect(result.blockers).toContain('CAME_STOCK_MOVEMENT_REAL_DISABLED');
    expect(result.blockers).not.toContain('CAME_STOCK_MOVEMENT_DERIVATIVE_CODE_NOT_ALLOWED');
    expect(result.blockers).not.toContain('MAGAZORD_STOCK_MOVEMENT_ORIGIN_NOT_ALLOWED_BY_CONFIG');
    expect(result.idempotencyPreview).toMatchObject({
      key: 'CAME_STOCK_MOVEMENT:dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:16654503584:CAME-SKU-001:251:1:1:1',
      wouldUseForRealExecution: true,
      existingExecutionFound: false,
      executionAlreadyPerformed: false,
    });
    expect(stockMovementPrep.prepare).toHaveBeenCalled();
    expect(magazordStocks.moveStock).not.toHaveBeenCalled();
  });

  it('executes real controlled stock movement exactly once when all guards pass', async () => {
    const magazordStocks = { moveStock: jest.fn().mockResolvedValue({ status: 'OK' }) };
    const service = makeService({
      config: {
        cameStockMovementRealEnabled: true,
        cameStockMovementAllowedDerivativeCodes: ['CAME-SKU-001'],
        cameStockMovementAllowedDepositIds: ['251'],
        cameStockMovementAllowedOriginMovements: ['1'],
      },
      stockMovementPrep: echoStockMovementPrep(),
      magazordStocks,
    });

    const result = await service.executeStockMovementRealControlled('16654503584', {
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
    });

    expect(magazordStocks.moveStock).toHaveBeenCalledTimes(1);
    expect(magazordStocks.moveStock).toHaveBeenCalledWith(
      'dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66',
      expect.objectContaining({
        produto: 'CAME-SKU-001',
        deposito: 251,
        quantidade: 1,
        tipo: 1,
        tipoOperacao: 1,
        origemMovimento: 1,
      }),
      'CAME_STOCK_MOVEMENT:dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:16654503584:CAME-SKU-001:251:1:1:1',
    );
    expect(result).toMatchObject({
      executionBlocked: false,
      blockers: [],
      providerWritesPerformed: true,
      writesPerformed: true,
    });
  });

  it('blocks repeated real controlled stock movement by local idempotency', async () => {
    const magazordStocks = { moveStock: jest.fn() };
    const service = makeService({
      config: {
        cameStockMovementRealEnabled: true,
        cameStockMovementAllowedDerivativeCodes: ['CAME-SKU-001'],
        cameStockMovementAllowedDepositIds: ['251'],
        cameStockMovementAllowedOriginMovements: ['1'],
      },
      stockMovementPrep: echoStockMovementPrep(),
      magazordStocks,
      existingStockMovementExecution: { id: 'previous-log' },
    });

    const result = await service.executeStockMovementRealControlled('16654503584', {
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
    });

    expect(result.blockers).toContain('CAME_STOCK_MOVEMENT_ALREADY_EXECUTED');
    expect(result.idempotencyPreview.existingExecutionFound).toBe(true);
    expect(magazordStocks.moveStock).not.toHaveBeenCalled();
  });

  it('returns sanitized provider validation errors after a single POST attempt', async () => {
    const magazordStocks = {
      moveStock: jest
        .fn()
        .mockRejectedValue(
          new ApplicationError(
            'MAGAZORD_STOCK_MOVEMENT_PROVIDER_VALIDATION_ERROR',
            'provider rejected',
          ),
        ),
    };
    const service = makeService({
      config: {
        cameStockMovementRealEnabled: true,
        cameStockMovementAllowedDerivativeCodes: ['CAME-SKU-001'],
        cameStockMovementAllowedDepositIds: ['251'],
        cameStockMovementAllowedOriginMovements: ['1'],
      },
      stockMovementPrep: echoStockMovementPrep(),
      magazordStocks,
    });

    const result = await service.executeStockMovementRealControlled('16654503584', {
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
    });

    expect(magazordStocks.moveStock).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({
      blockers: ['MAGAZORD_STOCK_MOVEMENT_PROVIDER_VALIDATION_ERROR'],
      providerWritesPerformed: true,
      writesPerformed: true,
    });
  });

  it('returns uncertain result for retryable provider failures without a second POST attempt', async () => {
    const magazordStocks = {
      moveStock: jest
        .fn()
        .mockRejectedValue(new ApplicationError('MAGAZORD_STOCK_RETRYABLE_ERROR', 'timeout')),
    };
    const service = makeService({
      config: {
        cameStockMovementRealEnabled: true,
        cameStockMovementAllowedDerivativeCodes: ['CAME-SKU-001'],
        cameStockMovementAllowedDepositIds: ['251'],
        cameStockMovementAllowedOriginMovements: ['1'],
      },
      stockMovementPrep: echoStockMovementPrep(),
      magazordStocks,
    });

    const result = await service.executeStockMovementRealControlled('16654503584', {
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
    });

    expect(magazordStocks.moveStock).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({
      blockers: ['MAGAZORD_STOCK_MOVEMENT_PROVIDER_UNCERTAIN_RESULT'],
      providerError: {
        retryable: true,
      },
      providerWritesPerformed: true,
      writesPerformed: true,
    });
  });

  it('persists uncertain provider result into blocking local idempotency', async () => {
    const magazordStocks = {
      moveStock: jest
        .fn()
        .mockRejectedValue(new ApplicationError('MAGAZORD_STOCK_RETRYABLE_ERROR', 'timeout')),
    };
    const { service, database } = makeServiceWithMocks({
      config: {
        cameStockMovementRealEnabled: true,
        cameStockMovementAllowedDerivativeCodes: ['CAME-SKU-001'],
        cameStockMovementAllowedDepositIds: ['251'],
        cameStockMovementAllowedOriginMovements: ['1'],
      },
      stockMovementPrep: echoStockMovementPrep(),
      magazordStocks,
    });

    await service.executeStockMovementRealControlled('16654503584', {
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
    });

    expect(database.idempotencyKey.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          scope: 'CAME_STOCK_MOVEMENT',
          status: 'FAILED',
          metadata: expect.objectContaining({
            uncertainResult: true,
            providerWritesPerformed: true,
            manualVerificationRequired: true,
            providerErrorCode: 'MAGAZORD_STOCK_MOVEMENT_PROVIDER_UNCERTAIN_RESULT',
          }),
        }),
      }),
    );
  });

  it('blocks repeated stock movement by uncertain IdempotencyKey before provider writes', async () => {
    const magazordStocks = { moveStock: jest.fn() };
    const service = makeService({
      config: {
        cameStockMovementRealEnabled: true,
        cameStockMovementAllowedDerivativeCodes: ['CAME-SKU-001'],
        cameStockMovementAllowedDepositIds: ['251'],
        cameStockMovementAllowedOriginMovements: ['1'],
      },
      stockMovementPrep: echoStockMovementPrep(),
      magazordStocks,
      existingIdempotencyKey: {
        status: 'FAILED',
        metadata: { uncertainResult: true, manualVerificationRequired: true },
      },
    });

    const result = await service.executeStockMovementRealControlled('16654503584', {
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
    });

    expect(result.blockers).toContain(
      'CAME_STOCK_MOVEMENT_PREVIOUS_UNCERTAIN_RESULT_REQUIRES_MANUAL_VERIFICATION',
    );
    expect(result.antiAccidentalWrite.providerWritesPerformed).toBe(false);
    expect(magazordStocks.moveStock).not.toHaveBeenCalled();
  });

  it('blocks repeated stock movement by uncertain SyncLog fallback before provider writes', async () => {
    const magazordStocks = { moveStock: jest.fn() };
    const service = makeService({
      config: {
        cameStockMovementRealEnabled: true,
        cameStockMovementAllowedDerivativeCodes: ['CAME-SKU-001'],
        cameStockMovementAllowedDepositIds: ['251'],
        cameStockMovementAllowedOriginMovements: ['1'],
      },
      stockMovementPrep: echoStockMovementPrep(),
      magazordStocks,
      existingUncertainSyncLog: {
        id: 'sync-log-uncertain',
        status: 'ERROR',
        errorCode: 'MAGAZORD_STOCK_MOVEMENT_PROVIDER_UNCERTAIN_RESULT',
        retryable: true,
        createdAt: new Date('2026-05-27T11:26:07.771Z'),
      },
    });

    const result = await service.executeStockMovementRealControlled('16654503584', {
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
    });

    expect(result.blockers).toContain(
      'CAME_STOCK_MOVEMENT_PREVIOUS_UNCERTAIN_RESULT_REQUIRES_MANUAL_VERIFICATION',
    );
    expect(result.previousAttemptSummary).toMatchObject({
      syncLogId: 'sync-log-uncertain',
      errorCode: 'MAGAZORD_STOCK_MOVEMENT_PROVIDER_UNCERTAIN_RESULT',
      manualVerificationRequired: true,
    });
    expect(magazordStocks.moveStock).not.toHaveBeenCalled();
  });

  it('repairs uncertain local idempotency from an existing SyncLog', async () => {
    const { service, database } = makeServiceWithMocks({
      existingUncertainSyncLog: {
        id: 'sync-log-uncertain',
        status: 'ERROR',
        errorCode: 'MAGAZORD_STOCK_MOVEMENT_PROVIDER_UNCERTAIN_RESULT',
        requestPayload: {
          produto: 'CAME-SKU-001',
          deposito: 251,
          quantidade: 1,
          tipo: 1,
          tipoOperacao: 1,
          origemMovimento: 1,
        },
      },
    });

    const result = await service.repairUncertainStockMovementIdempotency({
      idempotencyKey:
        'CAME_STOCK_MOVEMENT:dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:16654503584:CAME-SKU-001:251:1:1:1',
      confirmationPhrase:
        'I_UNDERSTAND_THIS_ONLY_REPAIRS_LOCAL_IDEMPOTENCY_FOR_UNCERTAIN_CAME_STOCK_MOVEMENT',
    });

    expect(result).toMatchObject({
      repaired: true,
      providerWritesPerformed: false,
      writesPerformed: true,
    });
    expect(database.idempotencyKey.upsert).toHaveBeenCalled();
  });

  it('does not repair idempotency when no uncertain SyncLog exists', async () => {
    const { service, database } = makeServiceWithMocks();

    const result = await service.repairUncertainStockMovementIdempotency({
      idempotencyKey:
        'CAME_STOCK_MOVEMENT:dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:16654503584:CAME-SKU-001:251:1:1:1',
      confirmationPhrase:
        'I_UNDERSTAND_THIS_ONLY_REPAIRS_LOCAL_IDEMPOTENCY_FOR_UNCERTAIN_CAME_STOCK_MOVEMENT',
    });

    expect(result.action).toBe('SKIPPED_NO_UNCERTAIN_SYNC_LOG');
    expect(database.idempotencyKey.upsert).not.toHaveBeenCalled();
  });

  it('returns manual panel verification with previous uncertain attempt summary', async () => {
    const service = makeService({
      existingUncertainSyncLog: {
        id: 'sync-log-uncertain',
        status: 'ERROR',
        errorCode: 'MAGAZORD_STOCK_MOVEMENT_PROVIDER_UNCERTAIN_RESULT',
      },
    });

    const result = await service.getStockMovementVerification('16654503584');

    expect(result).toMatchObject({
      previousUncertainAttemptFound: true,
      syncLogId: 'sync-log-uncertain',
      manualVerificationRequired: true,
    });
  });

  it('returns manual panel verification when stock read path is not reliable', async () => {
    const service = makeService();

    const result = await service.getStockMovementVerification('16654503584');

    expect(result).toMatchObject({
      blingProductId: '16654503584',
      verificationMethod: 'MANUAL_PANEL_REQUIRED',
      automaticReadPathAvailable: false,
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(result.suggestedPanelChecks).toContain('Conferir deposito 251.');
  });

  it('reports confirmation phrase blockers for real controlled stock movement', async () => {
    const service = makeService({
      config: {
        cameStockMovementAllowedDerivativeCodes: ['CAME-SKU-001'],
        cameStockMovementAllowedDepositIds: ['251'],
        cameStockMovementAllowedOriginMovements: ['1'],
      },
      stockMovementPrep: echoStockMovementPrep(),
    });

    const missing = await service.executeStockMovementRealControlled('16654503584', {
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
    });
    const invalid = await service.executeStockMovementRealControlled('16654503584', {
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
      confirmationPhrase: 'WRONG',
    });

    expect(missing.blockers).toContain('CONFIRMATION_PHRASE_REQUIRED');
    expect(invalid.blockers).toContain('CONFIRMATION_PHRASE_INVALID');
    expect(missing.providerWritesPerformed).toBe(false);
    expect(invalid.providerWritesPerformed).toBe(false);
  });

  it('keeps guard blockers for invalid controlled stock movement input', async () => {
    const service = makeService({ stockMovementPrep: echoStockMovementPrep() });

    const result = await service.executeStockMovementRealControlled('other-product', {
      targetDepositId: 999,
      confirmedDerivativeCode: 'OTHER',
      confirmedInitialStockQuantity: 1,
      tipo: 1,
      tipoOperacao: 0,
      origemMovimento: 8,
      confirmDerivativeCode: true,
      confirmInitialStockQuantity: true,
      confirmStockMovementOrigin: true,
      confirmDepositStockMovementHypothesis: true,
      confirmationPhrase: 'I_UNDERSTAND_THIS_MOVES_REAL_MAGAZORD_STOCK_FOR_CAME_251',
    });

    expect(result.blockers).toEqual(
      expect.arrayContaining([
        'CAME_STOCK_MOVEMENT_BLING_PRODUCT_NOT_ALLOWED',
        'CAME_STOCK_MOVEMENT_DERIVATIVE_CODE_NOT_ALLOWED',
        'CAME_STOCK_MOVEMENT_DEPOSIT_NOT_ALLOWED',
        'MAGAZORD_STOCK_MOVEMENT_ORIGIN_NOT_ALLOWED_BY_CONFIG',
        'MAGAZORD_DERIVATIVE_CODE_NOT_CONFIRMED',
        'MAGAZORD_STOCK_OPERATION_TYPE_MUST_BE_ENTRY_FOR_CAME_INITIAL_LOAD',
        'MAGAZORD_STOCK_MOVEMENT_ORIGIN_MUST_BE_ENTRY_ADJUSTMENT_FOR_CAME_INITIAL_LOAD',
        'FINAL_PREFLIGHT_NOT_READY_FOR_CONTROLLED_EXECUTION',
      ]),
    );
    expect(result.providerWritesPerformed).toBe(false);
  });

  it('returns product real allowlist status blocked by defaults', () => {
    const service = makeService();

    const result = service.getProductRealAllowlistStatus();

    expect(result).toMatchObject({
      cameProductRealEnabled: false,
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
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(result.blockers).toEqual(
      expect.arrayContaining([
        'CAME_PRODUCT_REAL_DISABLED',
        'CAME_PRODUCT_BLING_PRODUCT_NOT_ALLOWED',
        'CAME_PRODUCT_DERIVATIVE_CODE_NOT_ALLOWED',
        'CAME_PRODUCT_CATEGORY_NOT_ALLOWED',
        'CAME_PRODUCT_BRAND_NOT_ALLOWED',
      ]),
    );
  });

  it('returns product real allowlist status enabled when product env config is true', () => {
    const service = makeService({
      config: {
        cameProductRealEnabled: true,
        cameProductAllowedBlingProductIds: ['16654503584'],
        cameProductAllowedDerivativeCodes: ['vestido-gatinho-fluflu-cinza-04'],
        cameProductAllowedCategoryIds: ['18'],
        cameProductAllowedBrandIds: ['154'],
        cameStockMovementRealEnabled: false,
      },
    });

    const result = service.getProductRealAllowlistStatus();

    expect(result.cameProductRealEnabled).toBe(true);
    expect(result.pilotAllowlistStatus).toMatchObject({
      blingProductAllowed: true,
      derivativeCodeAllowed: true,
      categoryAllowed: true,
      brandAllowed: true,
      readyForRealProductWrite: false,
      executionAllowed: false,
    });
    expect(result.blockers).not.toContain('CAME_PRODUCT_REAL_DISABLED');
    expect(result.blockers).not.toContain('CAME_STOCK_MOVEMENT_REAL_DISABLED');
    expect(result.providerWritesPerformed).toBe(false);
  });

  it('returns new CAME catalog plan with parent and derivative payloads', async () => {
    const service = makeService({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: {
        cameMagazordStoreId: '7',
        cameMagazordSizeDerivationId: '11',
        cameMagazordColorDerivationId: '12',
        cameMagazordSizeDerivationItemId: '104',
        cameMagazordColorDerivationItemId: '205',
      },
    });

    const result = await service.cameCatalogPlan('16654503584', {
      confirmedParentProductCode: 'vgatinho-fluflu',
      confirmedDerivativeProductCode: 'vgatinho-fluflu-04',
      confirmCodes: true,
      confirmedStoreId: 7,
      confirmedOriginFiscal: 0,
      confirmedType: 1,
      confirmedCategoryId: 18,
      confirmedBrandId: 154,
      confirmedSizeValue: '04',
      confirmedColorValue: 'Cinza',
      includeImages: false,
      includePrice: true,
    });

    expect(result.selectedBlingProduct.sku).toBe('vestido-gatinho fluflu cinza-04');
    expect(result.codeDiagnostics).toMatchObject({
      originalSku: 'vestido-gatinho fluflu cinza-04',
      previousDerivativeCode: 'vestido-gatinho-fluflu-cinza-04',
      parentProductCodeCandidate: 'vgatinho-fluflu',
      derivativeProductCodeCandidate: 'vgatinho-fluflu-04',
      safeForRealPayload: true,
    });
    expect(result.parentProductPayloadPreview).toMatchObject({
      codigo: 'vgatinho-fluflu',
      marca: 154,
      tipo: 1,
      origemFiscal: 0,
      categorias: [18],
      derivacoes: [11, 12],
      produtoLoja: [{ loja: 7 }],
    });
    expect(result.parentProductPayloadPreview).not.toHaveProperty('marcaId');
    expect(result.parentProductPayloadPreview).not.toHaveProperty('categoriaId');
    expect(result.productDerivativePayloadPreview).toMatchObject({
      endpoint: '/api/v2/site/produto/vgatinho-fluflu/derivacao',
      codigo: 'vgatinho-fluflu-04',
      lojas: [7],
    });
    expect(result.productDerivativePayloadPreview.derivacoes).toEqual([
      { derivacao: 11, derivacaoItemId: 104, valor: '04' },
      { derivacao: 12, derivacaoItemId: 205, valor: 'Cinza' },
    ]);
    expect(result.writesPerformed).toBe(false);
    expect(result.providerWritesPerformed).toBe(false);
  });

  it('keeps CAME catalog plan blocked when store and derivation ids are missing', async () => {
    const service = makeService({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
    });

    const result = await service.cameCatalogPlan('16654503584');

    expect(result.codeDiagnostics.parentProductCodeCandidate.length).toBeLessThanOrEqual(25);
    expect(result.codeDiagnostics.derivativeProductCodeCandidate.length).toBeLessThanOrEqual(25);
    expect(result.blockers).toEqual(
      expect.arrayContaining([
        'CAME_MAGAZORD_STORE_ID_NOT_CONFIRMED',
        'MAGAZORD_SIZE_DERIVATION_ID_NOT_CONFIRMED',
        'MAGAZORD_COLOR_DERIVATION_ID_NOT_CONFIRMED',
        'CAME_CATALOG_CODES_REQUIRE_OPERATOR_CONFIRMATION',
      ]),
    );
    expect(result.parentProductPayloadPreview.produtoLoja).toEqual([]);
    expect(result.productDerivativePayloadPreview.lojas).toEqual([]);
    expect(result.providerWritesPerformed).toBe(false);
  });

  it('returns requirements status with missing IDs when envs are empty', () => {
    const service = makeService();

    const result = service.getRequirementsStatus();

    expect(result).toMatchObject({
      targetPilot: {
        blingProductId: '16654503584',
        parentProductCode: 'vgatinho-fluflu',
        derivativeProductCode: 'vgatinho-fluflu-04',
        originFiscalCandidate: 0,
      },
      configured: {
        storeId: null,
        sizeDerivationId: null,
        colorDerivationId: null,
        sizeDerivationItemId: null,
        colorDerivationItemId: null,
      },
      readyForParentProductDryRun: false,
      readyForProductDerivativeDryRun: false,
      readyForAnyRealWrite: false,
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(result.blockers).toEqual(
      expect.arrayContaining([
        'CAME_MAGAZORD_STORE_ID_NOT_CONFIRMED',
        'MAGAZORD_PRODUCT_ORIGEM_FISCAL_NOT_CONFIRMED',
        'MAGAZORD_SIZE_DERIVATION_ID_NOT_CONFIRMED',
        'MAGAZORD_COLOR_DERIVATION_ID_NOT_CONFIRMED',
        'MAGAZORD_SIZE_DERIVATION_ITEM_NOT_CONFIRMED',
        'MAGAZORD_COLOR_DERIVATION_ITEM_NOT_CONFIRMED',
      ]),
    );
  });

  it('returns requirements status with configured IDs when envs are filled', () => {
    const service = makeService({
      config: {
        cameMagazordStoreId: '7',
        cameMagazordSizeDerivationId: '11',
        cameMagazordColorDerivationId: '12',
        cameMagazordSizeDerivationItemId: '104',
        cameMagazordColorDerivationItemId: '205',
      },
    });

    const result = service.getRequirementsStatus();

    expect(result.configured).toMatchObject({
      storeId: '7',
      sizeDerivationId: '11',
      colorDerivationId: '12',
      sizeDerivationItemId: '104',
      colorDerivationItemId: '205',
    });
    expect(result.readyForParentProductDryRun).toBe(true);
    expect(result.readyForProductDerivativeDryRun).toBe(true);
    expect(result.blockers).toEqual(['MAGAZORD_PRODUCT_ORIGEM_FISCAL_NOT_CONFIRMED']);
  });

  it('uses confirmed body IDs and origin fiscal confirmation in CAME catalog plan', async () => {
    const service = makeService({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: {
        cameMagazordStoreId: '',
        cameMagazordSizeDerivationId: '',
        cameMagazordColorDerivationId: '',
        cameMagazordSizeDerivationItemId: '',
        cameMagazordColorDerivationItemId: '',
      },
    });

    const result = await service.cameCatalogPlan('16654503584', {
      confirmedParentProductCode: 'vgatinho-fluflu',
      confirmedDerivativeProductCode: 'vgatinho-fluflu-04',
      confirmCodes: true,
      confirmedStoreId: 7,
      confirmStore: true,
      confirmedOriginFiscal: 0,
      confirmOriginFiscal: true,
      confirmedSizeDerivationId: 11,
      confirmedColorDerivationId: 12,
      confirmedSizeDerivationItemId: 104,
      confirmedColorDerivationItemId: 205,
      confirmDerivations: true,
    });

    expect(result.parentProductPayloadPreview).toMatchObject({
      derivacoes: [11, 12],
      produtoLoja: [{ loja: 7 }],
      origemFiscal: 0,
    });
    expect(result.productDerivativePayloadPreview).toMatchObject({
      derivacoes: [
        { derivacao: 11, derivacaoItemId: 104, valor: '04' },
        { derivacao: 12, derivacaoItemId: 205, valor: 'Cinza' },
      ],
      lojas: [7],
    });
    expect(result.originFiscalDiagnostics).toMatchObject({
      source: 'OPERATOR_CONFIRMED',
      confirmed: true,
    });
    expect(result.blockers).not.toContain('MAGAZORD_PRODUCT_ORIGEM_FISCAL_NOT_CONFIRMED');
    expect(result.blockers).not.toContain('CAME_MAGAZORD_STORE_ID_NOT_CONFIRMED');
  });

  it('marks old product contract preview as deprecated and invalid', async () => {
    const service = makeService({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
    });

    const result = await service.productRealContractPreview('16654503584', {
      confirmedDerivativeCode: 'vgatinho-fluflu-04',
      confirmDerivativeCode: true,
      includeImages: false,
      includePrice: true,
    });

    expect(result.contractStatus).toBe('DEPRECATED_OLD_PRODUCT_PAYLOAD_INVALID');
    expect(result.blockers).toContain('CAME_PRODUCT_OLD_PAYLOAD_CONTRACT_INVALID');
    expect(result.providerContractPreview.payloadPreview).toHaveProperty('marca');
    expect(result.providerContractPreview.payloadPreview).toHaveProperty('categorias');
    expect(result.providerContractPreview.payloadPreview).not.toHaveProperty('marcaId');
    expect(result.providerContractPreview.payloadPreview).not.toHaveProperty('categoriaId');
    expect(result.providerWritesPerformed).toBe(false);
  });

  it('blocks the old product real controlled endpoint before provider writes', async () => {
    const { service, database } = makeServiceWithMocks({
      config: {
        cameProductAllowedBlingProductIds: ['16654503584'],
        cameProductAllowedDerivativeCodes: ['CAME-SKU-001'],
        cameProductAllowedCategoryIds: ['mag-cat-1'],
        cameProductAllowedBrandIds: ['mag-brand-1'],
      },
    });

    const result = await service.executeProductRealControlled('16654503584', {
      confirmedDerivativeCode: 'CAME-SKU-001',
      confirmDerivativeCode: true,
      confirmCategoryMapping: true,
      confirmBrandMapping: true,
      includeImages: false,
      includePrice: true,
      confirmationPhrase: 'I_UNDERSTAND_THIS_CREATES_REAL_MAGAZORD_PRODUCT_FOR_CAME_251',
    });

    expect(result.executionBlocked).toBe(true);
    expect(result.blockers).toContain(
      'CAME_PRODUCT_CREATE_FLOW_REQUIRES_PARENT_AND_DERIVATIVE_PLAN',
    );
    expect(result.antiAccidentalWrite).toMatchObject({
      providerWritesPerformed: false,
      writesPerformed: false,
      blockedBeforeProviderCall: true,
      realEnabled: false,
    });
    expect(result.idempotencyPreview.legacyFlowKey).toBe(true);
    expect(database.syncLog.create).not.toHaveBeenCalled();
  });

  it('blocks new parent and derivative controlled endpoints by default', async () => {
    const service = makeService({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: {
        cameMagazordStoreId: '7',
        cameMagazordSizeDerivationId: '11',
        cameMagazordColorDerivationId: '12',
        cameMagazordSizeDerivationItemId: '104',
        cameMagazordColorDerivationItemId: '205',
      },
    });

    const input = {
      confirmedParentProductCode: 'vgatinho-fluflu',
      confirmedDerivativeProductCode: 'vgatinho-fluflu-04',
      confirmCodes: true,
      confirmedStoreId: 7,
      confirmedOriginFiscal: 0,
      confirmedType: 1,
      confirmedCategoryId: 18,
      confirmedBrandId: 154,
      includeImages: false,
      includePrice: true,
    };

    const parent = await service.executeParentProductRealControlled('16654503584', input);
    const derivative = await service.executeProductDerivativeRealControlled('16654503584', input);

    expect(parent).toMatchObject({
      executionBlocked: true,
      blockers: expect.arrayContaining(['CAME_PARENT_PRODUCT_REAL_DISABLED']),
      payloadPreview: { codigo: 'vgatinho-fluflu' },
      idempotencyPreview: {
        key: 'CAME_PARENT_PRODUCT_CREATE:dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:16654503584:vgatinho-fluflu:154:18:7',
      },
      providerWritesPerformed: false,
    });
    expect(derivative).toMatchObject({
      executionBlocked: true,
      blockers: expect.arrayContaining(['CAME_PRODUCT_DERIVATIVE_REAL_DISABLED']),
      payloadPreview: { codigo: 'vgatinho-fluflu-04' },
      idempotencyPreview: {
        key: 'CAME_PRODUCT_DERIVATIVE_CREATE:dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:16654503584:vgatinho-fluflu:vgatinho-fluflu-04:7',
      },
      providerWritesPerformed: false,
    });
  });

  it('prepares parent product real execution with /api/v2/site/produto but blocks when real flag is false', async () => {
    const magazordProducts = {
      createSimpleProduct: jest.fn(),
      createParentProduct: jest.fn(),
      findParentProductByCode: jest.fn().mockResolvedValue({
        found: false,
        providerPath: '/api/v2/site/produto/vgatinho-fluflu',
        statusCode: 404,
      }),
    };
    const service = makeService({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: {
        cameParentProductAllowedCodes: ['vgatinho-fluflu'],
        cameMagazordStoreId: '1',
        cameMagazordSizeDerivationId: '2',
        cameMagazordColorDerivationId: '1',
        cameMagazordSizeDerivationItemId: '21',
        cameMagazordColorDerivationItemId: '158',
      },
      magazordProducts,
    });

    const result = await service.executeParentProductRealControlled(
      '16654503584',
      parentPilotInput(),
    );

    expect(result).toMatchObject({
      executionBlocked: true,
      blockers: expect.arrayContaining(['CAME_PARENT_PRODUCT_REAL_DISABLED']),
      payloadPreview: {
        codigo: 'vgatinho-fluflu',
        marca: 154,
        categorias: [18],
        derivacoes: [2, 1],
        produtoLoja: [{ loja: 1 }],
      },
      requestPreview: {
        method: 'POST',
        providerPath: '/api/v2/site/produto',
        retryEnabled: false,
      },
      providerWritesPerformed: false,
    });
    expect(result.requestPreview.providerPath).not.toBe('/produtos');
    expect(magazordProducts.createParentProduct).not.toHaveBeenCalled();
  });

  it('prepares product derivative readiness without provider writes', async () => {
    const magazordProducts = {
      createSimpleProduct: jest.fn(),
      createParentProduct: jest.fn(),
      findParentProductByCode: jest.fn().mockResolvedValue({
        found: true,
        providerPath: '/api/v2/site/produto/vgatinho-fluflu',
        statusCode: 200,
        response: { codigo: 'vgatinho-fluflu' },
      }),
      findProductDerivativeByCode: jest.fn().mockResolvedValue({
        found: false,
        providerPath: '/api/v2/site/produto/vgatinho-fluflu/derivacao/vgatinho-fluflu-04',
        statusCode: 404,
      }),
    };
    const service = makeService({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: {
        cameProductDerivativeAllowedCodes: ['vgatinho-fluflu-04'],
        cameMagazordStoreId: '1',
        cameMagazordSizeDerivationId: '2',
        cameMagazordColorDerivationId: '1',
        cameMagazordSizeDerivationItemId: '21',
        cameMagazordColorDerivationItemId: '158',
      },
      magazordProducts,
    });

    const result = await service.getProductDerivativeReadiness('16654503584', parentPilotInput());

    expect(result.blockers).toEqual([]);
    expect(result.requestPreview).toMatchObject({
      method: 'POST',
      providerPath: '/api/v2/site/produto/vgatinho-fluflu/derivacao',
      retryEnabled: false,
    });
    expect(result.payloadPreview).toMatchObject({
      codigo: 'vgatinho-fluflu-04',
      derivacoes: [
        { derivacao: 2, derivacaoItemId: 21, valor: '4' },
        { derivacao: 1, derivacaoItemId: 158, valor: 'Cinza' },
      ],
      lojas: [1],
    });
    expect(result.idempotencyPreview.key).toBe(
      'CAME_PRODUCT_DERIVATIVE_CREATE:dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:16654503584:vgatinho-fluflu:vgatinho-fluflu-04:1',
    );
    expect(result.writesPerformed).toBe(false);
    expect(result.providerWritesPerformed).toBe(false);
    expect(magazordProducts.createParentProduct).not.toHaveBeenCalled();
  });

  it('blocks product derivative execute only by derivative real flag when parent exists', async () => {
    const magazordProducts = {
      createSimpleProduct: jest.fn(),
      createParentProduct: jest.fn(),
      findParentProductByCode: jest.fn().mockResolvedValue({
        found: true,
        providerPath: '/api/v2/site/produto/vgatinho-fluflu',
        statusCode: 200,
      }),
      findProductDerivativeByCode: jest.fn().mockResolvedValue({
        found: false,
        providerPath: '/api/v2/site/produto/vgatinho-fluflu/derivacao/vgatinho-fluflu-04',
        statusCode: 404,
      }),
    };
    const service = makeService({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: {
        cameParentProductRealEnabled: false,
        cameProductDerivativeRealEnabled: false,
        cameProductDerivativeAllowedCodes: ['vgatinho-fluflu-04'],
        cameMagazordStoreId: '1',
        cameMagazordSizeDerivationId: '2',
        cameMagazordColorDerivationId: '1',
        cameMagazordSizeDerivationItemId: '21',
        cameMagazordColorDerivationItemId: '158',
      },
      magazordProducts,
    });

    const result = await service.executeProductDerivativeRealControlled(
      '16654503584',
      derivativePilotInput(),
    );

    expect(result.blockers).toEqual(['CAME_PRODUCT_DERIVATIVE_REAL_DISABLED']);
    expect(result.blockers).not.toContain('CAME_PARENT_PRODUCT_REAL_DISABLED');
    expect(result.providerWritesPerformed).toBe(false);
    expect(magazordProducts.createParentProduct).not.toHaveBeenCalled();
  });

  it('allows mapped candidate derivative execute guards to use the confirmed local mapping', async () => {
    const secondProductInput = {
      confirmedParentProductCode: 'vgatinho-fluflu',
      confirmedDerivativeProductCode: 'vgatinho-fluflu-03',
      confirmCodes: true,
      confirmedStoreId: 1,
      confirmStore: true,
      confirmedOriginFiscal: 0,
      confirmOriginFiscal: true,
      confirmedType: 1,
      confirmedCategoryId: 18,
      confirmedBrandId: 154,
      confirmedSizeDerivationId: 2,
      confirmedColorDerivationId: 1,
      confirmedSizeDerivationItemId: 10,
      confirmedColorDerivationItemId: 158,
      confirmedSizeValue: '3',
      confirmedColorValue: 'Cinza',
      confirmDerivations: true,
      includeImages: false,
      includePrice: false,
      includeStock: false,
      confirmationPhrase: 'I_UNDERSTAND_THIS_CREATES_REAL_CAME_PRODUCT_DERIVATIVE',
    };
    const magazordProducts = {
      createSimpleProduct: jest.fn(),
      createParentProduct: jest.fn(),
      findParentProductByCode: jest.fn().mockResolvedValue({
        found: true,
        providerPath: '/api/v2/site/produto/vgatinho-fluflu',
        statusCode: 200,
      }),
      findProductDerivativeByCode: jest.fn().mockResolvedValue({
        found: false,
        providerPath: '/api/v2/site/produto/vgatinho-fluflu/derivacao/vgatinho-fluflu-03',
        statusCode: 404,
      }),
      createProductDerivative: jest.fn(),
    };
    const service = makeService({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(
          realLikeCameProduct({
            id: '16655152854',
            codigo: 'vestido-gatinho fluflu cinza-03',
          }),
        ),
      },
      catalogResolver: camePilotCatalogResolver(),
      existingCandidateMapping: {
        id: 'mapping-local-1',
        status: 'COMPLETED',
        metadata: {
          mappingStatus: 'CONFIRMED_LOCAL',
          mapping: {
            parentProductCode: 'vgatinho-fluflu',
            derivativeProductCode: 'vgatinho-fluflu-03',
          },
        },
      },
      config: {
        cameProductDerivativeRealEnabled: false,
        cameProductDerivativeAllowedCodes: ['vgatinho-fluflu-03'],
        cameMagazordStoreId: '1',
        cameMagazordSizeDerivationId: '2',
        cameMagazordColorDerivationId: '1',
        cameMagazordSizeDerivationItemId: '10',
        cameMagazordColorDerivationItemId: '158',
      },
      magazordProducts,
    });

    const result = await service.executeProductDerivativeRealControlled(
      '16655152854',
      secondProductInput,
    );

    expect(result.blockers).toEqual(['CAME_PRODUCT_DERIVATIVE_REAL_DISABLED']);
    expect(result.blockers).not.toContain(
      'CAME_PRODUCT_DERIVATIVE_MAPPING_NOT_CONFIRMED_FOR_REAL_EXECUTION',
    );
    expect(result.idempotencyPreview.key).toBe(
      'CAME_PRODUCT_DERIVATIVE_CREATE:dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:16655152854:vgatinho-fluflu:vgatinho-fluflu-03:1',
    );
    expect(result.payloadPreview).toMatchObject({
      codigo: 'vgatinho-fluflu-03',
      derivacoes: [
        { derivacao: 2, derivacaoItemId: 10, valor: '3' },
        { derivacao: 1, derivacaoItemId: 158, valor: 'Cinza' },
      ],
    });
    expect(JSON.stringify(result)).not.toContain('16654503584');
    expect(JSON.stringify(result)).not.toContain('vgatinho-fluflu-04');
    expect(result.providerWritesPerformed).toBe(false);
    expect(magazordProducts.createProductDerivative).not.toHaveBeenCalled();
  });

  it('blocks product derivative execute when parent is not found', async () => {
    const service = makeService({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: {
        cameProductDerivativeAllowedCodes: ['vgatinho-fluflu-04'],
        cameMagazordStoreId: '1',
        cameMagazordSizeDerivationId: '2',
        cameMagazordColorDerivationId: '1',
        cameMagazordSizeDerivationItemId: '21',
        cameMagazordColorDerivationItemId: '158',
      },
    });

    const result = await service.executeProductDerivativeRealControlled(
      '16654503584',
      derivativePilotInput(),
    );

    expect(result.blockers).toContain('CAME_PARENT_PRODUCT_NOT_FOUND_FOR_DERIVATIVE_CREATE');
    expect(result.blockers).not.toContain('CAME_PARENT_PRODUCT_REAL_DISABLED');
    expect(result.providerWritesPerformed).toBe(false);
  });

  it('blocks product derivative execute when derivative already exists', async () => {
    const service = makeService({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: {
        cameProductDerivativeAllowedCodes: ['vgatinho-fluflu-04'],
        cameMagazordStoreId: '1',
        cameMagazordSizeDerivationId: '2',
        cameMagazordColorDerivationId: '1',
        cameMagazordSizeDerivationItemId: '21',
        cameMagazordColorDerivationItemId: '158',
      },
      magazordProducts: {
        createSimpleProduct: jest.fn(),
        createParentProduct: jest.fn(),
        findParentProductByCode: jest.fn().mockResolvedValue({
          found: true,
          providerPath: '/api/v2/site/produto/vgatinho-fluflu',
          statusCode: 200,
        }),
        findProductDerivativeByCode: jest.fn().mockResolvedValue({
          found: true,
          providerPath: '/api/v2/site/produto/vgatinho-fluflu/derivacao/vgatinho-fluflu-04',
          statusCode: 200,
          response: { codigo: 'vgatinho-fluflu-04' },
        }),
      },
    });

    const result = await service.executeProductDerivativeRealControlled(
      '16654503584',
      derivativePilotInput(),
    );

    expect(result.blockers).toContain('CAME_PRODUCT_DERIVATIVE_ALREADY_EXISTS');
    expect(result.providerWritesPerformed).toBe(false);
  });

  it('reports post-derivative readiness without writes', async () => {
    const service = makeService({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: {
        cameProductDerivativeAllowedCodes: ['vgatinho-fluflu-04'],
        camePriceAllowedDerivativeCodes: ['vgatinho-fluflu-04'],
        cameMagazordStoreId: '1',
        cameMagazordSizeDerivationId: '2',
        cameMagazordColorDerivationId: '1',
        cameMagazordSizeDerivationItemId: '21',
        cameMagazordColorDerivationItemId: '158',
      },
      magazordProducts: {
        createSimpleProduct: jest.fn(),
        createParentProduct: jest.fn(),
        findParentProductByCode: jest.fn().mockResolvedValue({
          found: true,
          providerPath: '/api/v2/site/produto/vgatinho-fluflu',
          statusCode: 200,
        }),
        findProductDerivativeByCode: jest.fn().mockResolvedValue({
          found: true,
          providerPath: '/api/v2/site/produto/vgatinho-fluflu/derivacao/vgatinho-fluflu-04',
          statusCode: 200,
        }),
      },
    });

    const result = await service.getPostDerivativeReadiness('16654503584');

    expect(result.parentProduct.found).toBe(true);
    expect(result.productDerivative.found).toBe(true);
    expect(result.priceReadiness.writesPerformed).toBe(false);
    expect(result.stockReadiness.providerWritesPerformed).toBe(false);
    expect(result.writesPerformed).toBe(false);
  });

  it('builds CAME price readiness and blocks without tabelaPreco', async () => {
    const magazordPrices = { listPrices: jest.fn() };
    const service = makeService({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: {
        camePriceAllowedDerivativeCodes: ['vgatinho-fluflu-04'],
        cameMagazordStoreId: '1',
        cameMagazordSizeDerivationId: '2',
        cameMagazordColorDerivationId: '1',
        cameMagazordSizeDerivationItemId: '21',
        cameMagazordColorDerivationItemId: '158',
      },
      magazordProducts: {
        createSimpleProduct: jest.fn(),
        createParentProduct: jest.fn(),
        findParentProductByCode: jest.fn().mockResolvedValue({
          found: true,
          providerPath: '/api/v2/site/produto/vgatinho-fluflu',
          statusCode: 200,
        }),
        findProductDerivativeByCode: jest.fn().mockResolvedValue({
          found: true,
          providerPath: '/api/v2/site/produto/vgatinho-fluflu/derivacao/vgatinho-fluflu-04',
          statusCode: 200,
        }),
      },
      magazordPrices,
    });

    const result = await service.getCamePriceReadiness('16654503584');

    expect(result.blockers).toContain('CAME_PRICE_TABLE_NOT_CONFIRMED');
    expect(result.requestPreview.providerPath).toBe('/api/v1/preco');
    expect(result.payloadPreview[0]).toMatchObject({
      produto: 'vgatinho-fluflu-04',
      precoVenda: 26.05,
    });
    expect(result.writesPerformed).toBe(false);
    expect(result.providerWritesPerformed).toBe(false);
    expect(magazordPrices.listPrices).not.toHaveBeenCalled();
  });

  it('reports CAME price table diagnostic without writes', async () => {
    const magazordPrices = {
      listPrices: jest.fn(),
      listPriceTables: jest.fn().mockResolvedValue({
        found: true,
        providerPath: '/api/v2/site/tabelaPreco?ativo=1&limit=50&page=1',
        statusCode: 200,
        response: { data: [{ id: 1, nome: 'Principal', ativo: true }] },
      }),
      listPriceTableItems: jest.fn().mockResolvedValue({
        found: false,
        providerPath: '/api/v2/site/tabelaPrecoItem?produto=vgatinho-fluflu-04&limit=50&page=1',
        statusCode: 404,
      }),
    };
    const service = makeService({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: {
        cameMagazordStoreId: '1',
        cameMagazordSizeDerivationId: '2',
        cameMagazordColorDerivationId: '1',
        cameMagazordSizeDerivationItemId: '21',
        cameMagazordColorDerivationItemId: '158',
      },
      magazordPrices,
    });

    const result = await service.getCamePriceTablesDiagnostic('16654503584');

    expect(result.documentedEndpoints.priceTables.providerPath).toBe('/api/v2/site/tabelaPreco');
    expect(result.candidates).toEqual([expect.objectContaining({ id: 1, name: 'Principal' })]);
    expect(result.recommendedPriceTableCandidate).toMatchObject({ id: 1 });
    expect(result.writesPerformed).toBe(false);
    expect(result.providerWritesPerformed).toBe(false);
    expect(magazordPrices.listPrices).not.toHaveBeenCalled();
  });

  it('builds CAME price preflight with confirmed tabelaPreco and confirmed price', async () => {
    const magazordPrices = {
      listPrices: jest.fn().mockResolvedValue({
        found: false,
        providerPath: '/api/v1/listPreco?tabelaPreco=1&produto=vgatinho-fluflu-04&limit=20',
        statusCode: 404,
      }),
    };
    const service = makeService({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: {
        camePriceAllowedDerivativeCodes: ['vgatinho-fluflu-04'],
        cameMagazordStoreId: '1',
        cameMagazordSizeDerivationId: '2',
        cameMagazordColorDerivationId: '1',
        cameMagazordSizeDerivationItemId: '21',
        cameMagazordColorDerivationItemId: '158',
      },
      magazordProducts: {
        createSimpleProduct: jest.fn(),
        createParentProduct: jest.fn(),
        findParentProductByCode: jest.fn().mockResolvedValue({
          found: true,
          providerPath: '/api/v2/site/produto/vgatinho-fluflu',
          statusCode: 200,
        }),
        findProductDerivativeByCode: jest.fn().mockResolvedValue({
          found: true,
          providerPath: '/api/v2/site/produto/vgatinho-fluflu/derivacao/vgatinho-fluflu-04',
          statusCode: 200,
        }),
      },
      magazordPrices,
    });

    const result = await service.getCamePriceReadiness('16654503584', {
      confirmedDerivativeProductCode: 'vgatinho-fluflu-04',
      confirmedPriceTableId: 1,
      confirmPriceTable: true,
      confirmedPrice: 26.05,
      confirmPrice: true,
    });

    expect(result.blockers).not.toContain('CAME_PRICE_TABLE_NOT_CONFIRMED');
    expect(result.blockers).not.toContain('CAME_PRICE_DERIVATIVE_CODE_NOT_ALLOWED');
    expect(result.requestPreview.providerPath).toBe('/api/v1/preco');
    expect(result.payloadPreview[0]).toEqual({
      produto: 'vgatinho-fluflu-04',
      tabelaPreco: 1,
      precoVenda: 26.05,
    });
    expect(result.writesPerformed).toBe(false);
    expect(result.providerWritesPerformed).toBe(false);
    expect(magazordPrices.listPrices).toHaveBeenCalledTimes(1);
  });

  it('blocks CAME price real execution while real flag is disabled', async () => {
    const magazordPrices = {
      listPrices: jest.fn().mockResolvedValue({
        found: false,
        providerPath: '/api/v1/listPreco?tabelaPreco=1&produto=vgatinho-fluflu-04&limit=20',
        statusCode: 404,
      }),
      updateCamePrice: jest.fn(),
    };
    const service = makeService({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: cameCompletePriceConfig({ camePriceRealEnabled: false }),
      magazordProducts: cameExistingCatalogProducts(),
      magazordPrices,
    });

    const result = await service.executeCamePriceRealControlled('16654503584', camePriceBody());

    expect(result.executionBlocked).toBe(true);
    expect(result.blockers).toContain('CAME_PRICE_REAL_DISABLED');
    expect(result.requestPreview.providerPath).toBe('/api/v1/preco');
    expect(result.providerWritesPerformed).toBe(false);
    expect(result.writesPerformed).toBe(false);
    expect(magazordPrices.updateCamePrice).not.toHaveBeenCalled();
  });

  it('executes CAME price real update once with guards ok and records idempotency', async () => {
    const { service, database, magazordPrices } = makeServiceWithMocks({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: cameCompletePriceConfig({ camePriceRealEnabled: true }),
      magazordProducts: cameExistingCatalogProducts(),
    });

    const result = await service.executeCamePriceRealControlled('16654503584', camePriceBody());

    expect(result.executionBlocked).toBe(false);
    expect(result.providerWritesPerformed).toBe(true);
    expect(result.writesPerformed).toBe(true);
    expect(magazordPrices.updateCamePrice).toHaveBeenCalledTimes(1);
    expect(magazordPrices.updateCamePrice).toHaveBeenCalledWith(
      'dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66',
      [{ produto: 'vgatinho-fluflu-04', tabelaPreco: 1, precoVenda: 26.05 }],
    );
    expect(database.idempotencyKey.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        update: expect.objectContaining({ status: 'COMPLETED' }),
      }),
    );
    expect(database.syncLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          entity: 'CAME_PRICE_UPDATE',
          status: 'SUCCESS',
        }),
      }),
    );
  });

  it('blocks CAME price retry when idempotency is already completed', async () => {
    const magazordPrices = { listPrices: jest.fn(), updateCamePrice: jest.fn() };
    const service = makeService({
      existingIdempotencyKey: {
        status: 'COMPLETED',
        metadata: { providerWritesPerformed: true },
      },
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: cameCompletePriceConfig({ camePriceRealEnabled: true }),
      magazordProducts: cameExistingCatalogProducts(),
      magazordPrices,
    });

    const result = await service.executeCamePriceRealControlled('16654503584', camePriceBody());

    expect(result.executionBlocked).toBe(true);
    expect(result.blockers).toContain('CAME_PRICE_ALREADY_UPDATED');
    expect(magazordPrices.updateCamePrice).not.toHaveBeenCalled();
  });

  it('builds CAME stock readiness preserving uncertain stock blocker without writes', async () => {
    const magazordStocks = {
      moveStock: jest.fn(),
      listStock: jest.fn().mockResolvedValue({
        found: false,
        providerPath: '/api/v1/listEstoque?produto=vgatinho-fluflu-04&deposito=251&limit=20',
        statusCode: 404,
      }),
      listStockMovements: jest.fn().mockResolvedValue({
        found: false,
        providerPath:
          '/api/v1/listMovimentacaoEstoque?produto=vgatinho-fluflu-04&deposito=251&limit=20',
        statusCode: 404,
      }),
    };
    const service = makeService({
      existingUncertainSyncLog: {
        id: 'stock-sync-log-uncertain',
        status: 'ERROR',
        errorCode: 'MAGAZORD_STOCK_MOVEMENT_PROVIDER_UNCERTAIN_RESULT',
      },
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: {
        cameStockMovementAllowedDerivativeCodes: ['vgatinho-fluflu-04'],
        cameStockMovementAllowedOriginMovements: [],
        cameMagazordStoreId: '1',
        cameMagazordSizeDerivationId: '2',
        cameMagazordColorDerivationId: '1',
        cameMagazordSizeDerivationItemId: '21',
        cameMagazordColorDerivationItemId: '158',
      },
      magazordProducts: {
        createSimpleProduct: jest.fn(),
        createParentProduct: jest.fn(),
        findParentProductByCode: jest.fn().mockResolvedValue({
          found: true,
          providerPath: '/api/v2/site/produto/vgatinho-fluflu',
          statusCode: 200,
        }),
        findProductDerivativeByCode: jest.fn().mockResolvedValue({
          found: true,
          providerPath: '/api/v2/site/produto/vgatinho-fluflu/derivacao/vgatinho-fluflu-04',
          statusCode: 200,
        }),
      },
      magazordStocks,
    });

    const result = await service.getCameStockReadiness('16654503584');

    expect(result.blockers).toEqual(
      expect.arrayContaining([
        'MAGAZORD_STOCK_MOVEMENT_ORIGIN_NOT_CONFIRMED',
        'CAME_STOCK_PREVIOUS_UNCERTAIN_ATTEMPT_REQUIRES_DIAGNOSTIC',
      ]),
    );
    expect(result.requestPreview.providerPath).toBe('/api/v1/estoque');
    expect(result.payloadPreview).toMatchObject({
      produto: 'vgatinho-fluflu-04',
      deposito: 251,
      quantidade: 1,
      tipo: 1,
      tipoOperacao: 1,
      origemMovimento: 1,
    });
    expect(result.writesPerformed).toBe(false);
    expect(result.providerWritesPerformed).toBe(false);
    expect(magazordStocks.moveStock).not.toHaveBeenCalled();
  });

  it('builds CAME image readiness from Bling images without provider writes', async () => {
    const productWithImages = realLikeCameProduct({
      imagens: [
        {
          id: 'img-1',
          url: 'https://cdn.example.com/produto/foto.jpg?token=secret-token',
          principal: true,
          ordem: 0,
          largura: 1200,
          altura: 1600,
        },
        {
          id: 'img-dup',
          url: 'https://cdn.example.com/produto/foto.jpg?token=another-token',
          ordem: 1,
        },
      ],
    });
    const service = makeService({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(productWithImages),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: {
        cameImageAllowedDerivativeCodes: ['vgatinho-fluflu-04'],
        cameImageMaxImages: 1,
      },
      magazordProducts: cameExistingCatalogProducts(),
    });

    const result = await service.getCameImageReadiness('16654503584', {
      confirmedTargetScope: 'DERIVATIVE',
      confirmTargetScope: true,
      confirmedDerivativeProductCode: 'vgatinho-fluflu-04',
    });

    expect(result.openApiContract).toMatchObject({
      confirmed: true,
      mediaUploadProviderPath: '/api/v2/site/midia/upload',
      derivativeMediaProviderPath:
        '/api/v2/site/produto/vgatinho-fluflu/derivacao/vgatinho-fluflu-04/midia',
    });
    expect(result.blockers).toEqual([]);
    expect(result.imagePlan.selectedImages).toHaveLength(1);
    expect(JSON.stringify(result)).not.toContain('secret-token');
    expect(result.requestPreview.upload.providerPath).toBe('/api/v2/site/midia/upload');
    expect(result.requestPreview.relation.providerPath).toBe(
      '/api/v2/site/produto/vgatinho-fluflu/derivacao/vgatinho-fluflu-04/midia',
    );
    expect(result.payloadPreview).not.toBeNull();
    expect(result.payloadPreview?.upload.midiaFile).toBe('[BINARY_OR_BASE64_OMITTED_IN_READINESS]');
    expect(result.idempotencyPreview.key).toContain('CAME_IMAGE_UPLOAD_DERIVATIVE');
    expect(result.writesPerformed).toBe(false);
    expect(result.providerWritesPerformed).toBe(false);
  });

  it('builds CAME image readiness for a mapped candidate without pilot derivative artifacts', async () => {
    const productWithImages = realLikeCameProduct({
      id: '16655152854',
      codigo: 'vestido-gatinho fluflu cinza-03',
      imagens: [
        {
          id: 'img-03',
          url: 'https://cdn.example.com/produto/foto-sem-extensao?token=secret-token',
          principal: true,
          ordem: 0,
        },
      ],
    });
    const mapping = {
      ...candidateMappingMetadata(),
      parentProductCode: 'vgatinho-fluflu',
      derivativeProductCode: 'vgatinho-fluflu-03',
      sizeDerivationItemId: 10,
      sizeValue: '3',
      priceValue: 26.05,
    };
    const service = makeService({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(productWithImages),
      },
      config: {
        cameImageAllowedDerivativeCodes: ['vgatinho-fluflu-03'],
        cameImageMaxImages: 1,
      },
      existingCandidateMapping: {
        id: 'mapping-local-03',
        key: 'CAME_CANDIDATE_MAPPING:dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:16655152854:vgatinho-fluflu:vgatinho-fluflu-03',
        status: 'COMPLETED',
        completedAt: new Date('2026-05-29T12:00:00.000Z'),
        createdAt: new Date('2026-05-29T12:00:00.000Z'),
        updatedAt: new Date('2026-05-29T12:00:00.000Z'),
        metadata: {
          mappingStatus: 'CONFIRMED_LOCAL',
          confirmedAt: '2026-05-29T12:00:00.000Z',
          mapping,
          idempotencyPreview: {
            reusesPilotKeys: false,
          },
        },
      },
      magazordProducts: {
        ...cameExistingCatalogProducts(),
        findProductDerivativeByCode: jest.fn().mockResolvedValue({
          found: false,
          providerPath: '/api/v2/site/produto/vgatinho-fluflu/derivacao/vgatinho-fluflu-03',
          statusCode: 404,
        }),
      },
    });

    const result = await service.getCameImageReadiness('16655152854', {
      confirmedTargetScope: 'DERIVATIVE',
      confirmTargetScope: true,
      confirmedDerivativeProductCode: 'vgatinho-fluflu-03',
      confirmDerivativeProductCode: true,
    });
    const serialized = JSON.stringify(result);

    expect(result.requestPreview.relation.providerPath).toBe(
      '/api/v2/site/produto/vgatinho-fluflu/derivacao/vgatinho-fluflu-03/midia',
    );
    expect(result.idempotencyPreview.key).toContain('16655152854');
    expect(result.idempotencyPreview.key).toContain('vgatinho-fluflu-03');
    expect(result.imagePlan.selectedImages[0].filename).toBe('came-vgatinho-fluflu-03.jpg');
    expect(result.payloadPreview?.upload.nomeArquivo).toBe('came-vgatinho-fluflu-03.jpg');
    expect(serialized).not.toContain('vgatinho-fluflu-04');
    expect(serialized).not.toContain('16654503584');
    expect(serialized).not.toContain('secret-token');
    expect(result.providerWritesPerformed).toBe(false);
  });

  it('blocks CAME image readiness when Bling has no source images', async () => {
    const service = makeService({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: { cameImageAllowedDerivativeCodes: ['vgatinho-fluflu-04'] },
      magazordProducts: cameExistingCatalogProducts(),
    });

    const result = await service.getCameImageReadiness('16654503584', {
      confirmedTargetScope: 'DERIVATIVE',
      confirmTargetScope: true,
      confirmedDerivativeProductCode: 'vgatinho-fluflu-04',
    });

    expect(result.blockers).toContain('CAME_IMAGE_NO_SOURCE_IMAGES_FOUND');
    expect(result.blockers).toContain('CAME_IMAGE_NO_VALID_CANDIDATES');
    expect(result.providerWritesPerformed).toBe(false);
  });

  it('rejects private-network Bling image URLs in CAME image readiness', async () => {
    const service = makeService({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(
          realLikeCameProduct({
            imagens: [{ url: 'http://127.0.0.1/private.jpg', principal: true }],
          }),
        ),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: { cameImageAllowedDerivativeCodes: ['vgatinho-fluflu-04'] },
      magazordProducts: cameExistingCatalogProducts(),
    });

    const result = await service.getCameImageReadiness('16654503584', {
      confirmedTargetScope: 'DERIVATIVE',
      confirmTargetScope: true,
      confirmedDerivativeProductCode: 'vgatinho-fluflu-04',
    });

    expect(result.imagePlan.ignoredImages[0].blockers).toContain(
      'CAME_IMAGE_URL_PRIVATE_NETWORK_BLOCKED',
    );
    expect(result.blockers).toContain('CAME_IMAGE_NO_VALID_CANDIDATES');
    expect(result.providerWritesPerformed).toBe(false);
  });

  it('returns CAME stock uncertain attempt report from local audit without writes', async () => {
    const service = makeService({
      existingIdempotencyKey: {
        status: 'FAILED',
        metadata: {
          uncertainResult: true,
          providerWritesPerformed: true,
          manualVerificationRequired: true,
          providerPath: '/api/v1/estoque',
          method: 'POST',
          payloadSummary: { produto: 'vestido-gatinho-fluflu-cinza-04', deposito: 251 },
        },
      },
      existingUncertainSyncLog: {
        id: 'stock-sync-log-uncertain',
        status: 'ERROR',
        errorCode: 'MAGAZORD_STOCK_MOVEMENT_PROVIDER_UNCERTAIN_RESULT',
        createdAt: new Date('2026-05-27T10:00:00Z'),
      },
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: cameCompletePriceConfig(),
      magazordProducts: cameExistingCatalogProducts(),
    });

    const result = await service.getCameStockUncertainAttemptReport('16654503584');

    expect(result.attemptFound).toBe(true);
    expect(result.retryBlocked).toBe(true);
    expect(result.safeToRetry).toBe(false);
    expect(result.reason).toBe('CAME_STOCK_PREVIOUS_UNCERTAIN_ATTEMPT_REQUIRES_DIAGNOSTIC');
    expect(result.providerWritesPerformed).toBe(false);
    expect(result.writesPerformed).toBe(false);
    expect(result.providerAttemptWritesPerformed).toBe(true);
  });

  it('builds CAME stock preflight payload with confirmations and keeps uncertain blocker', async () => {
    const magazordStocks = {
      moveStock: jest.fn(),
      listStock: jest.fn().mockResolvedValue({
        found: true,
        providerPath: '/api/v1/listEstoque?produto=vgatinho-fluflu-04&deposito=251&limit=20',
        statusCode: 200,
        response: { data: [{ produto: 'vgatinho-fluflu-04', deposito: 251, quantidade: 0 }] },
      }),
      listStockMovements: jest.fn().mockResolvedValue({
        found: true,
        providerPath:
          '/api/v1/listMovimentacaoEstoque?produto=vgatinho-fluflu-04&deposito=251&limit=20',
        statusCode: 200,
        response: { data: [] },
      }),
    };
    const service = makeService({
      existingUncertainSyncLog: {
        id: 'stock-sync-log-uncertain',
        status: 'ERROR',
        errorCode: 'MAGAZORD_STOCK_MOVEMENT_PROVIDER_UNCERTAIN_RESULT',
      },
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: {
        ...cameCompletePriceConfig(),
        cameStockMovementAllowedDerivativeCodes: ['vgatinho-fluflu-04'],
        cameStockMovementAllowedDepositIds: ['251'],
        cameStockMovementAllowedOriginMovements: ['1'],
      },
      magazordProducts: cameExistingCatalogProducts(),
      magazordStocks,
    });

    const result = await service.getCameStockReadiness('16654503584', cameStockPreflightBody());

    expect(result.requestPreview.providerPath).toBe('/api/v1/estoque');
    expect(result.payloadPreview).toEqual({
      produto: 'vgatinho-fluflu-04',
      deposito: 251,
      quantidade: 1,
      tipo: 1,
      tipoOperacao: 1,
      origemMovimento: 1,
      observacao: 'Piloto controlado CAME KIDS deposito 251',
    });
    expect(result.blockers).toContain('CAME_STOCK_PREVIOUS_UNCERTAIN_ATTEMPT_REQUIRES_DIAGNOSTIC');
    expect(result.safeForFutureRealExecution).toBe(false);
    expect(result.writesPerformed).toBe(false);
    expect(result.providerWritesPerformed).toBe(false);
    expect(magazordStocks.listStock).toHaveBeenCalled();
    expect(magazordStocks.listStockMovements).toHaveBeenCalled();
    expect(magazordStocks.moveStock).not.toHaveBeenCalled();
  });

  it('audits legacy CAME stock uncertain attempt across old and current codes without writes', async () => {
    const magazordStocks = {
      moveStock: jest.fn(),
      listStock: jest.fn().mockResolvedValue({
        found: true,
        providerPath: '/api/v1/listEstoque',
        statusCode: 200,
        response: { data: [], total: 0 },
      }),
      listStockMovements: jest.fn().mockResolvedValue({
        found: true,
        providerPath: '/api/v1/listMovimentacaoEstoque',
        statusCode: 200,
        response: { data: [], total: 0 },
      }),
    };
    const service = makeService({
      existingIdempotencyKey: {
        status: 'FAILED',
        metadata: { uncertainResult: true, providerWritesPerformed: true },
      },
      existingUncertainSyncLog: {
        id: 'stock-sync-log-uncertain',
        status: 'ERROR',
        errorCode: 'MAGAZORD_STOCK_MOVEMENT_PROVIDER_UNCERTAIN_RESULT',
      },
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: cameCompletePriceConfig(),
      magazordProducts: cameExistingCatalogProducts(),
      magazordStocks,
    });

    const result = await service.getCameStockLegacyUncertainAttemptAudit('16654503584');

    expect(result.oldDerivativeCode).toBe('vestido-gatinho-fluflu-cinza-04');
    expect(result.currentDerivativeCode).toBe('vgatinho-fluflu-04');
    expect(result.evidence).toMatchObject({
      oldCodeStockTotal: 0,
      oldCodeMovementTotal: 0,
      currentCodeStockTotal: 0,
      currentCodeMovementTotal: 0,
    });
    expect(result.canResolveLocally).toBe(true);
    expect(result.writesPerformed).toBe(false);
    expect(result.providerWritesPerformed).toBe(false);
    expect(magazordStocks.listStock).toHaveBeenCalledTimes(2);
    expect(magazordStocks.listStockMovements).toHaveBeenCalledTimes(2);
    expect(magazordStocks.moveStock).not.toHaveBeenCalled();
  });

  it('resolves legacy CAME stock uncertain attempt locally without completing or provider write', async () => {
    const existingIdempotencyKey = {
      status: 'FAILED',
      metadata: {
        uncertainResult: true,
        providerWritesPerformed: true,
        manualVerificationRequired: true,
      },
    };
    const magazordStocks = {
      moveStock: jest.fn(),
      listStock: jest.fn().mockResolvedValue({
        found: true,
        providerPath: '/api/v1/listEstoque',
        statusCode: 200,
        response: { data: [], total: 0 },
      }),
      listStockMovements: jest.fn().mockResolvedValue({
        found: true,
        providerPath: '/api/v1/listMovimentacaoEstoque',
        statusCode: 200,
        response: { data: [], total: 0 },
      }),
    };
    const { service, database } = makeServiceWithMocks({
      existingIdempotencyKey,
      existingUncertainSyncLog: {
        id: 'stock-sync-log-uncertain',
        status: 'ERROR',
        errorCode: 'MAGAZORD_STOCK_MOVEMENT_PROVIDER_UNCERTAIN_RESULT',
      },
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: cameCompletePriceConfig(),
      magazordProducts: cameExistingCatalogProducts(),
      magazordStocks,
    });

    const result = await service.resolveCameStockLegacyUncertainAttemptLocally(
      '16654503584',
      cameStockLegacyResolveBody(),
    );

    expect(result.executionBlocked).toBe(false);
    expect(result.idempotencyStatus).toBe('FAILED');
    expect(result.localResolution?.resolutionStatus).toBe(
      'LEGACY_CODE_NOT_BLOCKING_CURRENT_DERIVATIVE',
    );
    expect(result.writesPerformed).toBe(true);
    expect(result.providerWritesPerformed).toBe(false);
    expect(database.idempotencyKey.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'FAILED' }),
      }),
    );
    expect(database.syncLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'RESOLVE_LOCAL_LEGACY_UNCERTAIN_ATTEMPT',
          status: 'SUCCESS',
        }),
      }),
    );
    expect(magazordStocks.moveStock).not.toHaveBeenCalled();
  });

  it('turns legacy uncertain stock blocker into warning after local resolution metadata', async () => {
    const { service, database } = makeServiceWithMocks({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: {
        ...cameCompletePriceConfig(),
        cameStockMovementAllowedDerivativeCodes: [],
        cameStockMovementAllowedDepositIds: ['251'],
        cameStockMovementAllowedOriginMovements: [],
      },
      magazordProducts: cameExistingCatalogProducts(),
    });
    database.idempotencyKey.findUnique.mockImplementation((query) => {
      const key = query?.where?.accountId_scope_key?.key ?? '';
      if (!String(key).includes('vestido-gatinho-fluflu-cinza-04')) return Promise.resolve(null);
      return Promise.resolve({
        status: 'FAILED',
        metadata: {
          uncertainResult: true,
          providerWritesPerformed: true,
          resolutionStatus: 'LEGACY_CODE_NOT_BLOCKING_CURRENT_DERIVATIVE',
          resolvedForDerivativeCode: 'vgatinho-fluflu-04',
          legacyDerivativeCode: 'vestido-gatinho-fluflu-cinza-04',
        },
      });
    });
    database.syncLog.findFirst.mockImplementation((query) => {
      const key = query?.where?.entityId ?? '';
      if (!String(key).includes('vestido-gatinho-fluflu-cinza-04')) return Promise.resolve(null);
      return Promise.resolve({
        id: 'stock-sync-log-uncertain',
        status: 'ERROR',
        errorCode: 'MAGAZORD_STOCK_MOVEMENT_PROVIDER_UNCERTAIN_RESULT',
      });
    });

    const result = await service.getCameStockReadiness('16654503584');

    expect(result.blockers).not.toContain(
      'CAME_STOCK_PREVIOUS_UNCERTAIN_ATTEMPT_REQUIRES_DIAGNOSTIC',
    );
    expect(result.warnings).toContain(
      'CAME_STOCK_PREVIOUS_UNCERTAIN_ATTEMPT_RESOLVED_AS_LEGACY_CODE',
    );
    expect(result.blockers).toEqual(
      expect.arrayContaining([
        'CAME_STOCK_MOVEMENT_DERIVATIVE_CODE_NOT_ALLOWED',
        'MAGAZORD_STOCK_MOVEMENT_ORIGIN_NOT_CONFIRMED',
      ]),
    );
  });

  it('removes CAME stock derivative and origin blockers when allowlisted and explicitly confirmed', async () => {
    const { service, database } = makeServiceWithMocks({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: {
        ...cameCompletePriceConfig(),
        cameStockMovementAllowedDerivativeCodes: ['vgatinho-fluflu-04'],
        cameStockMovementAllowedDepositIds: ['251'],
        cameStockMovementAllowedOriginMovements: ['1'],
      },
      magazordProducts: cameExistingCatalogProducts(),
    });
    database.idempotencyKey.findUnique.mockImplementation((query) => {
      const key = query?.where?.accountId_scope_key?.key ?? '';
      if (!String(key).includes('vestido-gatinho-fluflu-cinza-04')) return Promise.resolve(null);
      return Promise.resolve({
        status: 'FAILED',
        metadata: {
          uncertainResult: true,
          resolutionStatus: 'LEGACY_CODE_NOT_BLOCKING_CURRENT_DERIVATIVE',
          resolvedForDerivativeCode: 'vgatinho-fluflu-04',
          legacyDerivativeCode: 'vestido-gatinho-fluflu-cinza-04',
        },
      });
    });

    const result = await service.getCameStockReadiness('16654503584', cameStockPreflightBody());

    expect(result.blockers).toEqual([]);
    expect(result.readyForRealControlledStockMovementPreflight).toBe(true);
    expect(result.readyForRealStockMovement).toBe(false);
    expect(result.safeForFutureRealExecution).toBe(false);
    expect(result.payloadPreview.produto).toBe('vgatinho-fluflu-04');
  });

  it('keeps CAME stock origin blocker when origin 1 is allowlisted but not explicitly confirmed', async () => {
    const { service, database } = makeServiceWithMocks({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: {
        ...cameCompletePriceConfig(),
        cameStockMovementAllowedDerivativeCodes: ['vgatinho-fluflu-04'],
        cameStockMovementAllowedDepositIds: ['251'],
        cameStockMovementAllowedOriginMovements: ['1'],
      },
      magazordProducts: cameExistingCatalogProducts(),
    });
    database.idempotencyKey.findUnique.mockResolvedValue(null);

    const result = await service.getCameStockReadiness('16654503584', {
      confirmedDerivativeProductCode: 'vgatinho-fluflu-04',
      confirmDerivativeProductCode: true,
    });

    expect(result.blockers).toContain('MAGAZORD_STOCK_MOVEMENT_ORIGIN_NOT_CONFIRMED');
  });

  it('blocks CAME stock preflight when confirmed origin diverges from initial entry origin 1', async () => {
    const service = makeService({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: {
        ...cameCompletePriceConfig(),
        cameStockMovementAllowedDerivativeCodes: ['vgatinho-fluflu-04'],
        cameStockMovementAllowedDepositIds: ['251'],
        cameStockMovementAllowedOriginMovements: ['1'],
      },
      magazordProducts: cameExistingCatalogProducts(),
    });

    const result = await service.getCameStockReadiness('16654503584', {
      ...cameStockPreflightBody(),
      confirmedOriginMovement: 8,
      confirmOriginMovement: true,
    });

    expect(result.blockers).toEqual(
      expect.arrayContaining([
        'MAGAZORD_STOCK_MOVEMENT_ORIGIN_NOT_CONFIRMED',
        'MAGAZORD_STOCK_MOVEMENT_ORIGIN_INVALID_FOR_CAME_INITIAL_ENTRY',
      ]),
    );
  });

  it('blocks current CAME stock execute by local real-disabled guard before provider reads', async () => {
    const { service, database, magazordProducts } = makeServiceWithMocks({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: {
        ...cameCompletePriceConfig(),
        cameStockMovementAllowedDerivativeCodes: ['vgatinho-fluflu-04'],
        cameStockMovementAllowedDepositIds: ['251'],
        cameStockMovementAllowedOriginMovements: ['1'],
        cameStockMovementRealEnabled: false,
      },
      magazordProducts: cameExistingCatalogProducts(),
    });
    database.idempotencyKey.findUnique.mockImplementation((query) => {
      const key = query?.where?.accountId_scope_key?.key ?? '';
      if (!String(key).includes('vestido-gatinho-fluflu-cinza-04')) return Promise.resolve(null);
      return Promise.resolve({
        status: 'FAILED',
        metadata: {
          uncertainResult: true,
          resolutionStatus: 'LEGACY_CODE_NOT_BLOCKING_CURRENT_DERIVATIVE',
          resolvedForDerivativeCode: 'vgatinho-fluflu-04',
          legacyDerivativeCode: 'vestido-gatinho-fluflu-cinza-04',
        },
      });
    });

    const result = await service.executeCameCurrentStockMovementRealControlled(
      '16654503584',
      cameStockPreflightBody(),
    );

    expect(result.executionBlocked).toBe(true);
    expect(result.blockers).toEqual(['CAME_STOCK_MOVEMENT_REAL_DISABLED']);
    expect(result.warnings).toEqual(
      expect.arrayContaining(['CAME_STOCK_EXECUTE_BLOCKED_BY_LOCAL_GUARDS_BEFORE_PROVIDER_READS']),
    );
    expect((result as { diagnostics?: unknown }).diagnostics).toMatchObject({
      providerReadsSkipped: true,
      reason: 'BLOCKED_BY_FLAG_OR_LOCAL_IDEMPOTENCY',
    });
    expect(result.payloadPreview.produto).toBe('vgatinho-fluflu-04');
    expect(result.idempotencyPreview.key).toContain(':vgatinho-fluflu-04:251:1:1:1');
    expect(result.providerWritesPerformed).toBe(false);
    expect(result.writesPerformed).toBe(false);
    expect(magazordProducts.findParentProductByCode).not.toHaveBeenCalled();
    expect(magazordProducts.findProductDerivativeByCode).not.toHaveBeenCalled();
  });

  it('blocks current CAME stock execute by already executed idempotency without provider reads', async () => {
    const { service, database, magazordProducts } = makeServiceWithMocks({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: {
        ...cameCompletePriceConfig(),
        cameStockMovementAllowedDerivativeCodes: ['vgatinho-fluflu-04'],
        cameStockMovementAllowedDepositIds: ['251'],
        cameStockMovementAllowedOriginMovements: ['1'],
        cameStockMovementRealEnabled: false,
      },
      magazordProducts: cameExistingCatalogProducts(),
    });
    database.idempotencyKey.findUnique.mockImplementation((query) => {
      const key = String(query?.where?.accountId_scope_key?.key ?? '');
      if (key.includes(':vgatinho-fluflu-04:251:1:1:1')) {
        return Promise.resolve({
          status: 'COMPLETED',
          metadata: { providerWritesPerformed: true },
        });
      }
      return Promise.resolve(null);
    });

    const result = await service.executeCameCurrentStockMovementRealControlled(
      '16654503584',
      cameStockPreflightBody(),
    );

    expect(result.executionBlocked).toBe(true);
    expect(result.blockers).toEqual(
      expect.arrayContaining([
        'CAME_STOCK_MOVEMENT_REAL_DISABLED',
        'CAME_STOCK_MOVEMENT_ALREADY_EXECUTED',
      ]),
    );
    expect(result.blockers).not.toEqual(
      expect.arrayContaining([
        'CAME_PARENT_PRODUCT_NOT_FOUND',
        'CAME_PRODUCT_DERIVATIVE_NOT_FOUND',
      ]),
    );
    expect(result.warnings).toEqual(
      expect.arrayContaining([
        'CAME_STOCK_EXECUTE_BLOCKED_BY_LOCAL_GUARDS_BEFORE_PROVIDER_READS',
        'CAME_STOCK_MOVEMENT_ALREADY_EXECUTED_LOCAL_EVIDENCE',
      ]),
    );
    expect((result as { diagnostics?: unknown }).diagnostics).toMatchObject({
      providerReadsSkipped: true,
      reason: 'BLOCKED_BY_FLAG_OR_LOCAL_IDEMPOTENCY',
    });
    expect(result.idempotencyPreview).toMatchObject({
      executionAlreadyPerformed: true,
      previousUncertainAttemptFound: false,
    });
    expect(result.providerWritesPerformed).toBe(false);
    expect(result.writesPerformed).toBe(false);
    expect(magazordProducts.findParentProductByCode).not.toHaveBeenCalled();
    expect(magazordProducts.findProductDerivativeByCode).not.toHaveBeenCalled();
  });

  it('executes product derivative real path once when enabled and guards pass', async () => {
    const magazordProducts = {
      createSimpleProduct: jest.fn(),
      createParentProduct: jest.fn(),
      findParentProductByCode: jest.fn().mockResolvedValue({
        found: true,
        providerPath: '/api/v2/site/produto/vgatinho-fluflu',
        statusCode: 200,
      }),
      findProductDerivativeByCode: jest.fn().mockResolvedValue({
        found: false,
        providerPath: '/api/v2/site/produto/vgatinho-fluflu/derivacao/vgatinho-fluflu-04',
        statusCode: 404,
      }),
      createProductDerivative: jest.fn().mockResolvedValue({
        providerPath: '/api/v2/site/produto/vgatinho-fluflu/derivacao',
        statusCode: 201,
        response: { status: 'OK', codigo: 'vgatinho-fluflu-04' },
        requestId: 'request-derivative-1',
        durationMs: 10,
      }),
    };
    const { service, database } = makeServiceWithMocks({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: {
        cameProductDerivativeRealEnabled: true,
        cameProductDerivativeAllowedCodes: ['vgatinho-fluflu-04'],
        cameMagazordStoreId: '1',
        cameMagazordSizeDerivationId: '2',
        cameMagazordColorDerivationId: '1',
        cameMagazordSizeDerivationItemId: '21',
        cameMagazordColorDerivationItemId: '158',
      },
      magazordProducts,
    });

    const result = await service.executeProductDerivativeRealControlled(
      '16654503584',
      derivativePilotInput(),
    );

    expect(result).toMatchObject({
      executionBlocked: false,
      blockers: [],
      productDerivativeCreationStatus: 'CREATED_OR_ACCEPTED_BY_PROVIDER',
      providerWritesPerformed: true,
      writesPerformed: true,
    });
    expect(magazordProducts.createProductDerivative).toHaveBeenCalledTimes(1);
    expect(magazordProducts.createProductDerivative).toHaveBeenCalledWith(
      'dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66',
      'vgatinho-fluflu',
      expect.objectContaining({ codigo: 'vgatinho-fluflu-04', lojas: [1] }),
      { retryEnabled: false },
    );
    expect(database.idempotencyKey.upsert).toHaveBeenCalled();
    expect(database.syncLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          entity: 'CAME_PRODUCT_DERIVATIVE_CREATE',
          status: 'SUCCESS',
        }),
      }),
    );
  });

  it('treats previous failed /api/produtos parent attempt as historical after corrected path', async () => {
    const magazordProducts = {
      createSimpleProduct: jest.fn(),
      createParentProduct: jest.fn(),
      findParentProductByCode: jest.fn().mockResolvedValue({
        found: false,
        providerPath: '/api/v2/site/produto/vgatinho-fluflu',
        statusCode: 404,
      }),
    };
    const service = makeService({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      existingIdempotencyKey: {
        status: 'FAILED',
        metadata: {
          uncertainResult: false,
          providerPath: '/api/produtos',
          providerErrorCode: 'MAGAZORD_PARENT_PRODUCT_CREATE_PATH_NOT_FOUND',
          providerStatusCode: 404,
        },
      },
      config: {
        cameParentProductAllowedCodes: ['vgatinho-fluflu'],
        cameMagazordStoreId: '1',
        cameMagazordSizeDerivationId: '2',
        cameMagazordColorDerivationId: '1',
        cameMagazordSizeDerivationItemId: '21',
        cameMagazordColorDerivationItemId: '158',
      },
      magazordProducts,
    });

    const result = await service.executeParentProductRealControlled(
      '16654503584',
      parentPilotInput(),
    );

    expect(result.blockers).toEqual(['CAME_PARENT_PRODUCT_REAL_DISABLED']);
    expect(result.historicalParentPathWarning).toMatchObject({
      code: 'CAME_PARENT_PRODUCT_PREVIOUS_FAILED_OLD_PATH_NOT_BLOCKING_CORRECTED_PATH',
      previousProviderPath: '/api/produtos',
      currentProviderPath: '/api/v2/site/produto',
    });
    expect(result.idempotencyPreview.safeToExecuteOnceInFuture).toBe(true);
    expect(magazordProducts.createParentProduct).not.toHaveBeenCalled();
  });

  it('executes parent product fake provider once when every guard passes', async () => {
    const magazordProducts = {
      createSimpleProduct: jest.fn(),
      createParentProduct: jest.fn().mockResolvedValue({
        providerPath: '/api/v2/site/produto',
        statusCode: 201,
        response: { status: 'OK' },
        requestId: 'request-parent',
        durationMs: 10,
      }),
      findParentProductByCode: jest.fn().mockResolvedValue({
        found: false,
        providerPath: '/api/v2/site/produto/vgatinho-fluflu',
        statusCode: 404,
      }),
    };
    const { service, database } = makeServiceWithMocks({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: {
        cameParentProductRealEnabled: true,
        cameProductDerivativeRealEnabled: false,
        cameStockMovementRealEnabled: false,
        cameProductRealEnabled: false,
        cameParentProductAllowedCodes: ['vgatinho-fluflu'],
        cameMagazordStoreId: '1',
        cameMagazordSizeDerivationId: '2',
        cameMagazordColorDerivationId: '1',
        cameMagazordSizeDerivationItemId: '21',
        cameMagazordColorDerivationItemId: '158',
      },
      magazordProducts,
    });

    const result = await service.executeParentProductRealControlled(
      '16654503584',
      parentPilotInput(),
    );

    expect(result.executionBlocked).toBe(false);
    expect(result.providerWritesPerformed).toBe(true);
    expect(magazordProducts.createParentProduct).toHaveBeenCalledTimes(1);
    expect(magazordProducts.createParentProduct).toHaveBeenCalledWith(
      'dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66',
      expect.objectContaining({
        codigo: 'vgatinho-fluflu',
        derivacoes: [2, 1],
        produtoLoja: [{ loja: 1 }],
      }),
      { retryEnabled: false },
    );
    expect(database.idempotencyKey.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          scope: 'CAME_PARENT_PRODUCT_CREATE',
          status: 'COMPLETED',
        }),
      }),
    );
  });

  it('blocks parent POST when preflight already finds parent product', async () => {
    const magazordProducts = {
      createSimpleProduct: jest.fn(),
      createParentProduct: jest.fn(),
      findParentProductByCode: jest.fn().mockResolvedValue({
        found: true,
        providerPath: '/api/v2/site/produto/vgatinho-fluflu',
        statusCode: 200,
        response: { codigo: 'vgatinho-fluflu' },
      }),
    };
    const service = makeService({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: {
        cameParentProductRealEnabled: true,
        cameParentProductAllowedCodes: ['vgatinho-fluflu'],
        cameMagazordStoreId: '1',
        cameMagazordSizeDerivationId: '2',
        cameMagazordColorDerivationId: '1',
        cameMagazordSizeDerivationItemId: '21',
        cameMagazordColorDerivationItemId: '158',
      },
      magazordProducts,
    });

    const result = await service.executeParentProductRealControlled(
      '16654503584',
      parentPilotInput(),
    );

    expect(result.blockers).toContain('CAME_PARENT_PRODUCT_ALREADY_EXISTS');
    expect(magazordProducts.createParentProduct).not.toHaveBeenCalled();
  });

  it('parent verification uses read-only parent product GET', async () => {
    const magazordProducts = {
      createSimpleProduct: jest.fn(),
      findProductBySku: jest.fn(),
      createParentProduct: jest.fn(),
      findParentProductByCode: jest.fn().mockResolvedValue({
        found: false,
        providerPath: '/api/v2/site/produto/vgatinho-fluflu',
        statusCode: 404,
      }),
    };
    const service = makeService({
      config: { cameMagazordStoreId: '1' },
      magazordProducts,
    });

    const result = await service.getParentProductVerification('16654503584');

    expect(result).toMatchObject({
      found: false,
      providerPath: '/api/v2/site/produto/vgatinho-fluflu',
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(magazordProducts.findParentProductByCode).toHaveBeenCalledWith(
      'dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66',
      'vgatinho-fluflu',
      { retryEnabled: false },
    );
    expect(magazordProducts.createParentProduct).not.toHaveBeenCalled();
  });

  it('blocks completed product idempotency before provider writes', async () => {
    const magazordProducts = { createSimpleProduct: jest.fn() };
    const service = makeService({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: {
        cameProductRealEnabled: true,
        cameProductAllowedBlingProductIds: ['16654503584'],
        cameProductAllowedDerivativeCodes: ['vestido-gatinho-fluflu-cinza-04'],
        cameProductAllowedCategoryIds: ['18'],
        cameProductAllowedBrandIds: ['154'],
      },
      existingIdempotencyKey: {
        status: 'COMPLETED',
        metadata: { providerWritesPerformed: true },
      },
      magazordProducts,
    });

    const result = await service.executeProductRealControlled('16654503584', {
      confirmedDerivativeCode: 'vestido-gatinho-fluflu-cinza-04',
      confirmDerivativeCode: true,
      confirmCategoryMapping: true,
      confirmBrandMapping: true,
      confirmationPhrase: 'I_UNDERSTAND_THIS_CREATES_REAL_MAGAZORD_PRODUCT_FOR_CAME_251',
    });

    expect(result.blockers).toContain(
      'CAME_PRODUCT_CREATE_FLOW_REQUIRES_PARENT_AND_DERIVATIVE_PLAN',
    );
    expect(magazordProducts.createSimpleProduct).not.toHaveBeenCalled();
  });

  it('returns product provider validation errors after a single POST attempt', async () => {
    const magazordProducts = {
      createSimpleProduct: jest
        .fn()
        .mockRejectedValue(new ApplicationError('MAGAZORD_PRODUCT_VALIDATION_ERROR', 'rejected')),
    };
    const service = makeService({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: {
        cameProductRealEnabled: true,
        cameProductAllowedBlingProductIds: ['16654503584'],
        cameProductAllowedDerivativeCodes: ['vestido-gatinho-fluflu-cinza-04'],
        cameProductAllowedCategoryIds: ['18'],
        cameProductAllowedBrandIds: ['154'],
      },
      magazordProducts,
    });

    const result = await service.executeProductRealControlled('16654503584', {
      confirmedDerivativeCode: 'vestido-gatinho-fluflu-cinza-04',
      confirmDerivativeCode: true,
      confirmCategoryMapping: true,
      confirmBrandMapping: true,
      confirmationPhrase: 'I_UNDERSTAND_THIS_CREATES_REAL_MAGAZORD_PRODUCT_FOR_CAME_251',
    });

    expect(magazordProducts.createSimpleProduct).not.toHaveBeenCalled();
    expect(result.blockers).toContain(
      'CAME_PRODUCT_CREATE_FLOW_REQUIRES_PARENT_AND_DERIVATIVE_PLAN',
    );
    expect(result.providerWritesPerformed).toBe(false);
  });

  it.each([
    [
      new ApplicationError('MAGAZORD_PRODUCT_AUTH_OR_PERMISSION_ERROR', 'denied'),
      'MAGAZORD_PRODUCT_CREATE_AUTH_OR_PERMISSION_ERROR',
    ],
    [
      new ApplicationError('MAGAZORD_PRODUCT_NOT_FOUND', 'path not found'),
      'MAGAZORD_PRODUCT_CREATE_PATH_NOT_FOUND',
    ],
    [
      new ApplicationError('MAGAZORD_PRODUCT_CONFLICT', 'already exists'),
      'MAGAZORD_PRODUCT_CREATE_CONFLICT_OR_ALREADY_EXISTS',
    ],
  ])('maps clear provider product error %s without uncertain retry', async (error) => {
    const magazordProducts = {
      createSimpleProduct: jest.fn().mockRejectedValue(error),
    };
    const service = makeService({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: {
        cameProductRealEnabled: true,
        cameProductAllowedBlingProductIds: ['16654503584'],
        cameProductAllowedDerivativeCodes: ['vestido-gatinho-fluflu-cinza-04'],
        cameProductAllowedCategoryIds: ['18'],
        cameProductAllowedBrandIds: ['154'],
      },
      magazordProducts,
    });

    const result = await service.executeProductRealControlled('16654503584', {
      confirmedDerivativeCode: 'vestido-gatinho-fluflu-cinza-04',
      confirmDerivativeCode: true,
      confirmCategoryMapping: true,
      confirmBrandMapping: true,
      confirmationPhrase: 'I_UNDERSTAND_THIS_CREATES_REAL_MAGAZORD_PRODUCT_FOR_CAME_251',
    });

    expect(result.blockers).toContain(
      'CAME_PRODUCT_CREATE_FLOW_REQUIRES_PARENT_AND_DERIVATIVE_PLAN',
    );
    expect(result.blockers).not.toContain('MAGAZORD_PRODUCT_CREATE_PROVIDER_UNCERTAIN_RESULT');
    expect(magazordProducts.createSimpleProduct).not.toHaveBeenCalled();
  });

  it('persists uncertain product provider result and blocks future retry', async () => {
    const magazordProducts = {
      createSimpleProduct: jest
        .fn()
        .mockRejectedValue(new ApplicationError('MAGAZORD_PRODUCT_RETRYABLE_ERROR', 'timeout')),
    };
    const { service, database } = makeServiceWithMocks({
      products: {
        listProducts: jest.fn(),
        getProductById: jest.fn().mockResolvedValue(realLikeCameProduct()),
      },
      catalogResolver: camePilotCatalogResolver(),
      config: {
        cameProductRealEnabled: true,
        cameProductAllowedBlingProductIds: ['16654503584'],
        cameProductAllowedDerivativeCodes: ['vestido-gatinho-fluflu-cinza-04'],
        cameProductAllowedCategoryIds: ['18'],
        cameProductAllowedBrandIds: ['154'],
      },
      magazordProducts,
    });

    const result = await service.executeProductRealControlled('16654503584', {
      confirmedDerivativeCode: 'vestido-gatinho-fluflu-cinza-04',
      confirmDerivativeCode: true,
      confirmCategoryMapping: true,
      confirmBrandMapping: true,
      confirmationPhrase: 'I_UNDERSTAND_THIS_CREATES_REAL_MAGAZORD_PRODUCT_FOR_CAME_251',
    });

    expect(magazordProducts.createSimpleProduct).not.toHaveBeenCalled();
    expect(result.blockers).toContain(
      'CAME_PRODUCT_CREATE_FLOW_REQUIRES_PARENT_AND_DERIVATIVE_PLAN',
    );
    expect(database.idempotencyKey.upsert).not.toHaveBeenCalled();
  });

  it('reports phrase and allowlist blockers for product real controlled execution', async () => {
    const service = makeService({
      config: {
        cameProductRealEnabled: true,
        cameProductAllowedBlingProductIds: ['16654503584'],
        cameProductAllowedDerivativeCodes: ['CAME-SKU-001'],
        cameProductAllowedCategoryIds: ['mag-cat-1'],
        cameProductAllowedBrandIds: ['mag-brand-1'],
      },
    });

    const missing = await service.executeProductRealControlled('16654503584', {
      confirmedDerivativeCode: 'CAME-SKU-001',
      confirmDerivativeCode: true,
      confirmCategoryMapping: true,
      confirmBrandMapping: true,
    });
    const invalid = await service.executeProductRealControlled('16654503584', {
      confirmedDerivativeCode: 'OTHER',
      confirmDerivativeCode: true,
      confirmCategoryMapping: true,
      confirmBrandMapping: true,
      confirmationPhrase: 'WRONG',
    });

    expect(missing.blockers).toContain(
      'CAME_PRODUCT_CREATE_FLOW_REQUIRES_PARENT_AND_DERIVATIVE_PLAN',
    );
    expect(invalid.blockers).toContain(
      'CAME_PRODUCT_CREATE_FLOW_REQUIRES_PARENT_AND_DERIVATIVE_PLAN',
    );
    expect(missing.providerWritesPerformed).toBe(false);
    expect(invalid.providerWritesPerformed).toBe(false);
  });

  it('blocks product real controlled execution on prior uncertain idempotency', async () => {
    const service = makeService({
      config: {
        cameProductRealEnabled: true,
        cameProductAllowedBlingProductIds: ['16654503584'],
        cameProductAllowedDerivativeCodes: ['CAME-SKU-001'],
        cameProductAllowedCategoryIds: ['mag-cat-1'],
        cameProductAllowedBrandIds: ['mag-brand-1'],
      },
      existingIdempotencyKey: {
        status: 'FAILED',
        metadata: {
          uncertainResult: true,
          providerWritesPerformed: true,
          manualVerificationRequired: true,
          providerErrorCode: 'CAME_PRODUCT_PROVIDER_UNCERTAIN_RESULT',
        },
      },
    });

    const result = await service.executeProductRealControlled('16654503584', {
      confirmedDerivativeCode: 'CAME-SKU-001',
      confirmDerivativeCode: true,
      confirmCategoryMapping: true,
      confirmBrandMapping: true,
      confirmationPhrase: 'I_UNDERSTAND_THIS_CREATES_REAL_MAGAZORD_PRODUCT_FOR_CAME_251',
    });

    expect(result.blockers).toContain(
      'CAME_PRODUCT_PREVIOUS_UNCERTAIN_RESULT_REQUIRES_MANUAL_VERIFICATION',
    );
    expect(result.providerWritesPerformed).toBe(false);
  });

  it('returns manual product verification instructions without provider writes', async () => {
    const service = makeService();

    const result = await service.getProductVerification('16654503584');

    expect(result).toMatchObject({
      blingProductId: '16654503584',
      verificationMethod: 'PROVIDER_READ_PLUS_MANUAL_PANEL',
      automaticReadPathAvailable: true,
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(result.suggestedPanelChecks).toContain(
      'Procurar produto/derivacao vestido-gatinho-fluflu-cinza-04 no painel Magazord.',
    );
  });

  it('returns local uncertain product attempt report without provider writes', async () => {
    const service = makeService({
      existingIdempotencyKey: {
        status: 'FAILED',
        metadata: {
          uncertainResult: true,
          providerWritesPerformed: true,
          manualVerificationRequired: true,
          providerErrorCode: 'MAGAZORD_PRODUCT_CREATE_PROVIDER_UNCERTAIN_RESULT',
          providerPath: '/produtos',
          method: 'POST',
          payloadSummary: { codigo: 'vestido-gatinho-fluflu-cinza-04' },
        },
      },
      existingProductUncertainSyncLog: {
        id: 'sync-log-product-uncertain',
        status: 'ERROR',
        errorCode: 'MAGAZORD_PRODUCT_CREATE_PROVIDER_UNCERTAIN_RESULT',
        retryable: true,
        createdAt: new Date('2026-05-27T11:26:07.771Z'),
        requestPayload: { codigo: 'vestido-gatinho-fluflu-cinza-04' },
        responsePayload: { code: 'MAGAZORD_PRODUCT_CREATE_PROVIDER_UNCERTAIN_RESULT' },
      },
    });

    const result = await service.getProductUncertainAttemptReport('16654503584');

    expect(result).toMatchObject({
      attemptFound: true,
      retryBlocked: true,
      reason: 'CAME_PRODUCT_PREVIOUS_UNCERTAIN_RESULT_REQUIRES_MANUAL_VERIFICATION',
      safeToRetry: false,
      idempotencyStatus: 'FAILED',
      syncLogSummary: { syncLogId: 'sync-log-product-uncertain' },
      providerPath: '/produtos',
      method: 'POST',
      attemptProviderWritesPerformed: true,
      manualVerificationRequired: true,
      writesPerformed: false,
      providerWritesPerformed: false,
    });
  });

  it('product verification includes previous uncertain product attempt', async () => {
    const service = makeService({
      existingIdempotencyKey: {
        status: 'FAILED',
        metadata: { uncertainResult: true, manualVerificationRequired: true },
      },
      existingProductUncertainSyncLog: {
        id: 'sync-log-product-uncertain',
        status: 'ERROR',
        errorCode: 'MAGAZORD_PRODUCT_CREATE_PROVIDER_UNCERTAIN_RESULT',
        retryable: true,
      },
    });

    const result = await service.getProductVerification('16654503584');

    expect(result).toMatchObject({
      previousUncertainAttemptFound: true,
      retryBlocked: true,
      syncLogId: 'sync-log-product-uncertain',
      manualVerificationRequired: true,
      writesPerformed: false,
      providerWritesPerformed: false,
    });
  });

  it('provider lookup GET 404 returns found=false and not an internal error', async () => {
    const service = makeService({
      magazordProducts: {
        createSimpleProduct: jest.fn(),
        findProductBySku: jest.fn().mockResolvedValue({ found: false }),
      },
    });

    const result = await service.lookupProductProviderByCode('16654503584');

    expect(result).toMatchObject({
      codigo: 'vestido-gatinho-fluflu-cinza-04',
      readPathAvailable: true,
      method: 'GET',
      found: false,
      statusCode: 404,
      writesPerformed: false,
      providerWritesPerformed: false,
    });
  });

  it('provider lookup parser error returns sanitized diagnostic', async () => {
    const parserError = Object.assign(new Error('bad token=secret'), {
      issues: [{ path: ['data'], message: 'bad shape' }],
    });
    const service = makeService({
      magazordProducts: {
        createSimpleProduct: jest.fn(),
        findProductBySku: jest.fn().mockRejectedValue(parserError),
      },
    });

    const result = await service.lookupProductProviderByCode('16654503584');

    expect(result).toMatchObject({
      found: false,
      errorCode: 'MAGAZORD_PRODUCT_LOOKUP_PARSER_ERROR',
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(JSON.stringify(result)).not.toContain('secret');
  });

  it('validates a confirmed candidate mapping without provider writes', async () => {
    const { service, database, magazordProducts } = makeServiceWithMocks();

    const result = await service.validateCameCandidateMapping('999999999', {
      ...candidateMappingInput(),
      confirmationPhrase: 'I_UNDERSTAND_THIS_ONLY_VALIDATES_CAME_MAPPING',
    });

    expect(result).toMatchObject({
      validationType: 'CAME_CANDIDATE_MAPPING_VALIDATE',
      blingProductId: '999999999',
      camePlanPreview: {
        mappingStatus: 'VALIDATED_LOCAL',
        proposedParentProductCode: 'segundo-produto-came',
        proposedDerivativeProductCode: 'segundo-produto-came-04',
      },
      blockers: [],
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(result.idempotencyPreview.reusesPilotKeys).toBe(false);
    expect(database.idempotencyKey.upsert).not.toHaveBeenCalled();
    expect(magazordProducts.createSimpleProduct).not.toHaveBeenCalled();
  });

  it('blocks candidate mapping that reuses pilot codes for another Bling product', async () => {
    const service = makeService();

    const result = await service.validateCameCandidateMapping('999999999', {
      ...candidateMappingInput(),
      confirmedDerivativeProductCode: 'vgatinho-fluflu-04',
      confirmationPhrase: 'I_UNDERSTAND_THIS_ONLY_VALIDATES_CAME_MAPPING',
    });

    expect(result.blockers).toContain('CAME_CANDIDATE_CANNOT_REUSE_PILOT_CODES');
    expect(result.providerWritesPerformed).toBe(false);
  });

  it('allows a new candidate mapping to reuse the shared parent code with a new derivative code', async () => {
    const service = makeService();

    const result = await service.validateCameCandidateMapping('999999999', {
      ...candidateMappingInput(),
      confirmedParentProductCode: 'vgatinho-fluflu',
      confirmedDerivativeProductCode: 'vgatinho-fluflu-03',
      confirmationPhrase: 'I_UNDERSTAND_THIS_ONLY_VALIDATES_CAME_MAPPING',
    });

    expect(result.blockers).not.toContain('CAME_CANDIDATE_CANNOT_REUSE_PILOT_CODES');
    expect(result.providerWritesPerformed).toBe(false);
  });

  it('confirms candidate mapping with local idempotency metadata only', async () => {
    const { service, database, magazordProducts } = makeServiceWithMocks();

    const result = await service.confirmCameCandidateMappingLocal('999999999', {
      ...candidateMappingInput(),
      confirmationPhrase:
        'I_UNDERSTAND_THIS_ONLY_SAVES_LOCAL_MAPPING_AND_DOES_NOT_CREATE_MAGAZORD_PRODUCTS',
    });

    expect(result).toMatchObject({
      confirmationType: 'CAME_CANDIDATE_MAPPING_CONFIRM_LOCAL',
      mappingStatus: 'CONFIRMED_LOCAL',
      writesPerformed: true,
      providerWritesPerformed: false,
    });
    expect(database.idempotencyKey.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          accountId_scope_key: expect.objectContaining({
            scope: 'CAME_CANDIDATE_MAPPING',
          }),
        },
        create: expect.objectContaining({
          entity: 'CAME_CANDIDATE_MAPPING',
          entityId: '999999999',
          status: 'COMPLETED',
        }),
      }),
    );
    expect(magazordProducts.createSimpleProduct).not.toHaveBeenCalled();
  });

  it('uses confirmed local mapping in candidate readiness', async () => {
    const service = makeService({
      existingCandidateMapping: {
        id: 'mapping-local-1',
        key: 'CAME_CANDIDATE_MAPPING:dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:999999999:segundo-produto-came:segundo-produto-came-04',
        status: 'COMPLETED',
        completedAt: new Date('2026-05-29T12:00:00.000Z'),
        createdAt: new Date('2026-05-29T12:00:00.000Z'),
        updatedAt: new Date('2026-05-29T12:00:00.000Z'),
        metadata: {
          mappingStatus: 'CONFIRMED_LOCAL',
          confirmedAt: '2026-05-29T12:00:00.000Z',
          mapping: candidateMappingMetadata(),
          idempotencyPreview: {
            reusesPilotKeys: false,
          },
        },
      },
    });

    const result = await service.getCameCandidateReadiness('999999999');

    expect(result).toMatchObject({
      candidateStatus: 'MAPPING_CONFIRMED_READY_FOR_PREFLIGHT',
      mappingStatus: 'CONFIRMED_LOCAL',
      blockers: [],
      writesPerformed: false,
      providerWritesPerformed: false,
    });
    expect(result.steps.parentProduct.payloadPreview).toMatchObject({
      codigo: 'segundo-produto-came',
    });
    expect(result.steps.productDerivative.payloadPreview).toMatchObject({
      codigo: 'segundo-produto-came-04',
    });
  });
});

function makeService(overrides: Parameters<typeof makeServiceWithMocks>[0] = {}) {
  return makeServiceWithMocks(overrides).service;
}

function makeServiceWithMocks(
  overrides: {
    products?: { listProducts: jest.Mock; getProductById: jest.Mock };
    stockMovementPrep?: { prepare: jest.Mock };
    categoryMapping?: {
      upsertManualMapping: jest.Mock;
    };
    brandMapping?: {
      findByBlingBrandId: jest.Mock;
      upsertManualMapping: jest.Mock;
    };
    catalogResolver?: {
      resolveCategoryForProduct: jest.Mock;
      resolveBrandForProduct: jest.Mock;
    };
    depositDiscovery?: {
      getPavaniReferenceSummary: jest.Mock;
      debugFirstMappedPavaniProduct: jest.Mock;
    };
    magazordStocks?: {
      moveStock: jest.Mock;
      listStock?: jest.Mock;
      listStockMovements?: jest.Mock;
    };
    magazordPrices?: {
      listPrices: jest.Mock;
      listPriceTables?: jest.Mock;
      listPriceTableItems?: jest.Mock;
      updateCamePrice?: jest.Mock;
    };
    magazordProducts?: {
      createSimpleProduct: jest.Mock;
      findProductBySku?: jest.Mock;
      createParentProduct?: jest.Mock;
      findParentProductByCode?: jest.Mock;
      findProductDerivativeByCode?: jest.Mock;
      createProductDerivative?: jest.Mock;
    };
    existingStockMovementExecution?: unknown;
    existingUncertainSyncLog?: unknown;
    existingProductExecution?: unknown;
    existingProductUncertainSyncLog?: unknown;
    existingIdempotencyKey?: unknown;
    existingCandidateMapping?: unknown;
    config?: Partial<{
      blingRealReadEnabled: boolean;
      magazordRealSyncEnabled: boolean;
      realControlledBlockCatalogRealSyncByDefault: boolean;
      cameStockMovementRealEnabled: boolean;
      cameStockMovementAllowedDerivativeCodes: string[];
      cameStockMovementAllowedDepositIds: string[];
      cameStockMovementAllowedOriginMovements: string[];
      cameStockMovementConfirmationPhrase: string;
      camePriceRealEnabled: boolean;
      camePriceAllowedDerivativeCodes: string[];
      camePriceTableId: string;
      cameImageRealEnabled: boolean;
      cameImageAllowedDerivativeCodes: string[];
      cameImageAllowedParentCodes: string[];
      cameImageMaxImages: number;
      cameImageValidateHeadEnabled: boolean;
      cameProductRealEnabled: boolean;
      cameProductAllowedBlingProductIds: string[];
      cameProductAllowedDerivativeCodes: string[];
      cameProductAllowedCategoryIds: string[];
      cameProductAllowedBrandIds: string[];
      cameProductConfirmationPhrase: string;
      cameParentProductRealEnabled: boolean;
      cameProductDerivativeRealEnabled: boolean;
      cameParentProductAllowedCodes: string[];
      cameProductDerivativeAllowedCodes: string[];
      cameMagazordStoreId: string;
      cameMagazordSizeDerivationId: string;
      cameMagazordColorDerivationId: string;
      cameMagazordSizeDerivationItemId: string;
      cameMagazordColorDerivationItemId: string;
      magazordProductsPath: string;
      magazordProductBySkuPath: string;
    }>;
  } = {},
) {
  const account = {
    id: 'dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66',
    slug: 'loja-real-oauth',
    active: true,
    blingAccessTokenEncrypted: 'encrypted',
    blingRefreshTokenEncrypted: 'encrypted',
  };
  const database = {
    integrationAccount: {
      findUnique: jest.fn().mockResolvedValue(account),
    },
    productMapping: {
      findUnique: jest.fn().mockResolvedValue(null),
    },
    productVariationMapping: {
      findUnique: jest.fn().mockResolvedValue(null),
    },
    syncLog: {
      findFirst: jest.fn().mockImplementation((query) => {
        if (query?.where?.entity === 'CAME_PRODUCT_CREATE' && query?.where?.status === 'SUCCESS') {
          return Promise.resolve(overrides.existingProductExecution ?? null);
        }
        if (
          query?.where?.entity === 'CAME_PRODUCT_CREATE' &&
          query?.where?.errorCode === 'MAGAZORD_PRODUCT_CREATE_PROVIDER_UNCERTAIN_RESULT'
        ) {
          return Promise.resolve(overrides.existingProductUncertainSyncLog ?? null);
        }
        if (query?.where?.errorCode === 'MAGAZORD_STOCK_MOVEMENT_PROVIDER_UNCERTAIN_RESULT') {
          return Promise.resolve(overrides.existingUncertainSyncLog ?? null);
        }
        return Promise.resolve(overrides.existingStockMovementExecution ?? null);
      }),
      create: jest.fn().mockResolvedValue({ id: 'sync-log-1' }),
    },
    idempotencyKey: {
      findUnique: jest.fn().mockResolvedValue(overrides.existingIdempotencyKey ?? null),
      findFirst: jest.fn().mockResolvedValue(overrides.existingCandidateMapping ?? null),
      update: jest.fn().mockImplementation(({ data }) =>
        Promise.resolve({
          id: 'idempotency-1',
          status: data.status,
          metadata: data.metadata,
        }),
      ),
      upsert: jest.fn().mockResolvedValue({
        id: 'idempotency-1',
        status: 'FAILED',
        metadata: { uncertainResult: true },
      }),
    },
  };
  const config = {
    blingRealReadEnabled: false,
    magazordRealSyncEnabled: false,
    realControlledBlockCatalogRealSyncByDefault: true,
    cameStockMovementRealEnabled: false,
    cameStockMovementAllowedDerivativeCodes: [],
    cameStockMovementAllowedDepositIds: ['251'],
    cameStockMovementAllowedOriginMovements: [],
    cameStockMovementConfirmationPhrase: 'I_UNDERSTAND_THIS_MOVES_REAL_MAGAZORD_STOCK_FOR_CAME_251',
    camePriceRealEnabled: false,
    camePriceAllowedDerivativeCodes: [],
    camePriceTableId: '',
    cameImageRealEnabled: false,
    cameImageAllowedDerivativeCodes: [],
    cameImageAllowedParentCodes: [],
    cameImageMaxImages: 1,
    cameImageValidateHeadEnabled: false,
    cameProductRealEnabled: false,
    cameProductAllowedBlingProductIds: [],
    cameProductAllowedDerivativeCodes: [],
    cameProductAllowedCategoryIds: [],
    cameProductAllowedBrandIds: [],
    cameProductConfirmationPhrase: 'I_UNDERSTAND_THIS_CREATES_REAL_MAGAZORD_PRODUCT_FOR_CAME_251',
    cameParentProductRealEnabled: false,
    cameProductDerivativeRealEnabled: false,
    cameParentProductAllowedCodes: [],
    cameProductDerivativeAllowedCodes: [],
    cameMagazordStoreId: '',
    cameMagazordSizeDerivationId: '',
    cameMagazordColorDerivationId: '',
    cameMagazordSizeDerivationItemId: '',
    cameMagazordColorDerivationItemId: '',
    magazordProductsPath: '/produtos',
    magazordProductBySkuPath: '/produtos?codigo={sku}',
    ...overrides.config,
  };
  const magazordAuth = {
    validateMagazordReadiness: jest.fn().mockResolvedValue({
      readyForMagazordApi: true,
      warnings: [],
    }),
  };
  const catalogResolver = overrides.catalogResolver ?? {
    resolveCategoryForProduct: jest.fn().mockResolvedValue({
      resolved: true,
      mapping: {
        id: 'category-mapping-1',
        name: 'Calcados infantis',
        path: 'Calcados infantis',
        blingCategoryId: 'bling-cat-1',
        magazordCategoryId: 'mag-cat-1',
        syncStatus: 'SYNCED',
      },
      warnings: [],
    }),
    resolveBrandForProduct: jest.fn().mockResolvedValue({
      resolved: true,
      mapping: {
        id: 'brand-mapping-1',
        name: 'CAME KIDS',
        blingBrandId: 'bling-brand-1',
        magazordBrandId: 'mag-brand-1',
        syncStatus: 'SYNCED',
      },
      warnings: [],
    }),
  };
  const categoryMapping = overrides.categoryMapping ?? {
    upsertManualMapping: jest.fn().mockImplementation((_accountId, input) => ({
      id: 'category-mapping-created',
      blingCategoryId: input.blingCategoryId ?? null,
      magazordCategoryId: input.magazordCategoryId ?? null,
      name: input.name,
      path: input.path ?? null,
      syncStatus: input.syncStatus ?? 'PENDING',
    })),
  };
  const brandMapping = overrides.brandMapping ?? {
    findByBlingBrandId: jest.fn().mockResolvedValue(null),
    upsertManualMapping: jest.fn().mockImplementation((_accountId, input) => ({
      id: 'brand-mapping-created',
      blingBrandId: input.blingBrandId ?? null,
      magazordBrandId: input.magazordBrandId ?? null,
      name: input.name,
      syncStatus: input.syncStatus ?? 'PENDING',
    })),
  };
  const products = overrides.products ?? {
    listProducts: jest.fn().mockResolvedValue([rawProduct('bling-prod-1')]),
    getProductById: jest.fn().mockResolvedValue(rawProduct('bling-prod-1')),
  };
  const depositDiscovery = overrides.depositDiscovery ?? {
    getPavaniReferenceSummary: jest.fn().mockResolvedValue({
      reference: 'PAVANI_186_READ_ONLY_REFERENCE',
      expectedDepositId: '186',
      discoveredDepositFieldCandidates: [
        {
          path: 'data.arrayPedidoRastreio[0].pedidoItem[0].deposito',
          valuePreview: '186',
        },
      ],
    }),
    debugFirstMappedPavaniProduct: jest.fn().mockResolvedValue({
      productId: '58381',
      confidence: 'FOUND_IN_ORDER_ONLY',
      pathsAttempted: {
        productByIdPath: '/produtos/58381',
        stockByProductPath: '/produtos/58381/estoque',
      },
      pathBlockers: [],
      pathProbeRecommended: true,
      nextDiagnosticEndpoint:
        '/admin/magazord/catalog/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/deposit-path-probe',
      recommendedProbeCommand:
        'GET /admin/magazord/catalog/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/deposit-path-probe?productId=58381&variationId=297336&sku=57078117-25-MARI',
      productRead: {
        attempted: true,
        found: false,
        errorCode: 'MAGAZORD_PRODUCT_NOT_FOUND',
      },
      stockByProductRead: {
        attempted: true,
        found: false,
        errorCode: 'MAGAZORD_STOCK_NOT_FOUND',
      },
      depositMappingHypothesis: {
        orderItemDepositFieldConfirmed: true,
        productDepositFieldConfirmed: false,
        variationDepositFieldConfirmed: false,
        stockDepositFieldConfirmed: false,
        likelyWritePath: 'UNKNOWN',
        depositWritePathCandidate: 'UNKNOWN',
        confidence: 'FOUND_IN_ORDER_ONLY',
        recommendedBlockers: [
          'MAGAZORD_DEPOSIT_MAPPING_NOT_CONFIRMED',
          'MAGAZORD_PRODUCT_DEPOSIT_FIELD_UNKNOWN',
        ],
        recommendedNextAction:
          'Manter escrita CAME bloqueada e confirmar no painel/API Magazord onde produto, variacao ou estoque recebem o deposito/lojista.',
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
  };
  const stockMovementPrep = overrides.stockMovementPrep ?? {
    prepare: jest.fn().mockReturnValue({
      payloadPreview: {
        produto: 'CAME-SKU-001',
        deposito: 251,
        quantidade: 5,
        tipo: 1,
        tipoOperacao: null,
        origemMovimento: null,
      },
      requestPreview: {
        method: 'POST',
        providerPath: '/v1/estoque',
        wouldSendBody: true,
        bodyTopLevelKeys: ['produto', 'deposito'],
        bodyByteLength: 120,
      },
      readiness: {
        readyForDryRun: false,
        readyForRealMagazordStockWrite: false,
        blockers: [
          'MAGAZORD_STOCK_OPERATION_TYPE_NOT_CONFIRMED',
          'MAGAZORD_STOCK_MOVEMENT_ORIGIN_NOT_CONFIRMED',
        ],
        warnings: ['MAGAZORD_STOCK_MOVEMENT_DRY_RUN_ONLY'],
      },
    }),
  };
  const magazordStocks = {
    moveStock: jest.fn().mockResolvedValue({ status: 'OK', message: 'moved' }),
    listStock: jest.fn().mockResolvedValue({
      found: false,
      providerPath: '/api/v1/listEstoque?produto=vgatinho-fluflu-04&deposito=251&limit=20',
      statusCode: 404,
    }),
    listStockMovements: jest.fn().mockResolvedValue({
      found: false,
      providerPath:
        '/api/v1/listMovimentacaoEstoque?produto=vgatinho-fluflu-04&deposito=251&limit=20',
      statusCode: 404,
    }),
    ...overrides.magazordStocks,
  };
  const magazordPrices = {
    listPrices: jest.fn().mockResolvedValue({
      found: false,
      providerPath: '/api/v1/listPreco?tabelaPreco=1&produto=vgatinho-fluflu-04&limit=20',
      statusCode: 404,
    }),
    listPriceTables: jest.fn().mockResolvedValue({
      found: true,
      providerPath: '/api/v2/site/tabelaPreco?ativo=1&limit=50&page=1',
      statusCode: 200,
      response: { data: [{ id: 1, nome: 'Principal', ativo: true }] },
    }),
    listPriceTableItems: jest.fn().mockResolvedValue({
      found: false,
      providerPath: '/api/v2/site/tabelaPrecoItem?produto=vgatinho-fluflu-04&limit=50&page=1',
      statusCode: 404,
    }),
    updateCamePrice: jest.fn().mockResolvedValue({
      providerPath: '/api/v1/preco',
      statusCode: 201,
      response: { status: 'OK' },
      requestId: 'price-request-1',
      durationMs: 10,
    }),
    ...overrides.magazordPrices,
  };
  const magazordProducts = {
    createSimpleProduct: jest.fn().mockResolvedValue({
      id: 'mag-prod-1',
      codigo: 'CAME-SKU-001',
      status: 'OK',
    }),
    findProductBySku: jest.fn().mockResolvedValue({ found: false }),
    createParentProduct: jest.fn().mockResolvedValue({
      providerPath: '/api/v2/site/produto',
      statusCode: 201,
      response: { status: 'OK', id: 'parent-1' },
      requestId: 'request-parent-1',
      durationMs: 10,
    }),
    findParentProductByCode: jest.fn().mockResolvedValue({
      found: false,
      providerPath: '/api/v2/site/produto/vgatinho-fluflu',
      statusCode: 404,
    }),
    findProductDerivativeByCode: jest.fn().mockResolvedValue({
      found: false,
      providerPath: '/api/v2/site/produto/vgatinho-fluflu/derivacao/vgatinho-fluflu-04',
      statusCode: 404,
    }),
    createProductDerivative: jest.fn().mockResolvedValue({
      providerPath: '/api/v2/site/produto/vgatinho-fluflu/derivacao',
      statusCode: 201,
      response: { status: 'OK', codigo: 'vgatinho-fluflu-04' },
      requestId: 'request-derivative-1',
      durationMs: 10,
    }),
    ...overrides.magazordProducts,
  };

  const service = new CameCatalogPrepService(
    database as never,
    config as never,
    magazordAuth as never,
    catalogResolver as never,
    categoryMapping as never,
    brandMapping as never,
    products as never,
    depositDiscovery as never,
    stockMovementPrep as never,
    magazordStocks as never,
    magazordPrices as never,
    magazordProducts as never,
  );

  return { service, database, magazordPrices, magazordProducts };
}

function candidateMappingInput() {
  return {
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
    confirmedImageTarget: 'DERIVATIVE' as const,
  };
}

function candidateMappingMetadata() {
  return {
    parentProductCode: 'segundo-produto-came',
    derivativeProductCode: 'segundo-produto-came-04',
    name: 'Segundo Produto CAME Teste',
    brandId: 154,
    categoryId: 18,
    storeId: 1,
    type: 1,
    originFiscal: 0,
    sizeDerivationId: 2,
    colorDerivationId: 1,
    sizeDerivationItemId: 21,
    colorDerivationItemId: 158,
    sizeValue: '4',
    colorValue: 'Cinza',
    priceTableId: 1,
    priceValue: 39.9,
    stockDepositId: 251,
    stockQuantity: 1,
    stockType: 1,
    stockOperationType: 1,
    stockOriginMovement: 1,
    imageTarget: 'DERIVATIVE',
  };
}

function rawProduct(id: string) {
  return {
    id,
    codigo: 'CAME-SKU-001',
    nome: 'Tenis CAME Kids',
    descricao: 'Produto infantil CAME',
    preco: 99.9,
    situacao: 'ATIVO',
    formato: 'S',
    categoria: { id: 'bling-cat-1', descricao: 'Calcados infantis' },
    marca: { id: 'bling-brand-1', nome: 'CAME KIDS' },
    estoque: { saldoFisicoTotal: 5 },
  };
}

function realLikeCameProduct(overrides: Record<string, unknown> = {}) {
  return {
    id: '16654503584',
    codigo: 'vestido-gatinho fluflu cinza-04',
    nome: 'Vestido Infantil Blogueira Gatinhos Verão Confortável Bonito',
    descricao: '',
    preco: 26.05,
    situacao: 'ATIVO',
    formato: 'S',
    categoria: { id: '9649575', descricao: 'Vestidos' },
    marca: { id: '', nome: '' },
    estoque: { saldoFisicoTotal: -1 },
    ...overrides,
  };
}

function camePilotCatalogResolver() {
  return {
    resolveCategoryForProduct: jest.fn().mockResolvedValue({
      resolved: true,
      mapping: {
        id: 'category-mapping-came',
        name: 'Vestidos',
        path: 'Vestidos',
        blingCategoryId: '9649575',
        magazordCategoryId: '18',
        syncStatus: 'SYNCED',
      },
      warnings: [],
    }),
    resolveBrandForProduct: jest.fn().mockResolvedValue({
      resolved: true,
      mapping: {
        id: 'brand-mapping-came',
        name: 'Alemara',
        blingBrandId: 'CAME_EMPTY_BRAND_OPERATOR_SELECTED',
        magazordBrandId: '154',
        syncStatus: 'SYNCED',
      },
      warnings: [],
    }),
  };
}

function parentPilotInput() {
  return {
    confirmedParentProductCode: 'vgatinho-fluflu',
    confirmedDerivativeProductCode: 'vgatinho-fluflu-04',
    confirmCodes: true,
    confirmedStoreId: 1,
    confirmStore: true,
    confirmedOriginFiscal: 0,
    confirmOriginFiscal: true,
    confirmedType: 1,
    confirmedCategoryId: 18,
    confirmedBrandId: 154,
    confirmedSizeDerivationId: 2,
    confirmedColorDerivationId: 1,
    confirmedSizeDerivationItemId: 21,
    confirmedColorDerivationItemId: 158,
    confirmedSizeValue: '4',
    confirmedColorValue: 'Cinza',
    confirmDerivations: true,
    includeImages: false,
    includePrice: true,
    includeStock: false,
    confirmationPhrase: 'I_UNDERSTAND_THIS_CREATES_REAL_CAME_PARENT_PRODUCT',
  };
}

function derivativePilotInput() {
  return {
    ...parentPilotInput(),
    includePrice: false,
    confirmationPhrase: 'I_UNDERSTAND_THIS_CREATES_REAL_CAME_PRODUCT_DERIVATIVE',
  };
}

function camePriceBody() {
  return {
    confirmedDerivativeProductCode: 'vgatinho-fluflu-04',
    confirmedPriceTableId: 1,
    confirmPriceTable: true,
    confirmedPrice: 26.05,
    confirmPrice: true,
    confirmationPhrase: 'I_UNDERSTAND_THIS_UPDATES_REAL_CAME_PRICE',
  };
}

function cameStockPreflightBody() {
  return {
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
}

function cameStockLegacyResolveBody() {
  return {
    confirmedLegacyDerivativeCode: 'vestido-gatinho-fluflu-cinza-04',
    confirmedCurrentDerivativeCode: 'vgatinho-fluflu-04',
    confirmedDepositId: 251,
    confirmNoStockForLegacyCode: true,
    confirmNoMovementsForLegacyCode: true,
    confirmNoStockForCurrentCode: true,
    confirmNoMovementsForCurrentCode: true,
    confirmationPhrase: 'I_UNDERSTAND_THIS_ONLY_RESOLVES_LOCAL_LEGACY_STOCK_ATTEMPT',
  };
}

function cameCompletePriceConfig(overrides = {}) {
  return {
    camePriceAllowedDerivativeCodes: ['vgatinho-fluflu-04'],
    camePriceTableId: '1',
    cameMagazordStoreId: '1',
    cameMagazordSizeDerivationId: '2',
    cameMagazordColorDerivationId: '1',
    cameMagazordSizeDerivationItemId: '21',
    cameMagazordColorDerivationItemId: '158',
    ...overrides,
  };
}

function cameExistingCatalogProducts() {
  return {
    createSimpleProduct: jest.fn(),
    createParentProduct: jest.fn(),
    findParentProductByCode: jest.fn().mockResolvedValue({
      found: true,
      providerPath: '/api/v2/site/produto/vgatinho-fluflu',
      statusCode: 200,
    }),
    findProductDerivativeByCode: jest.fn().mockResolvedValue({
      found: true,
      providerPath: '/api/v2/site/produto/vgatinho-fluflu/derivacao/vgatinho-fluflu-04',
      statusCode: 200,
    }),
  };
}

function echoStockMovementPrep() {
  return {
    prepare: jest.fn((input) => ({
      payloadPreview: {
        produto: input.magazordDerivativeCode,
        deposito: input.targetDepositId,
        quantidade: input.quantity,
        tipo: input.tipo,
        tipoOperacao: input.tipoOperacao,
        origemMovimento: input.origemMovimento,
      },
      requestPreview: {
        method: 'POST',
        providerPath: '/v1/estoque',
        wouldSendBody: true,
        bodyTopLevelKeys: ['produto', 'deposito'],
        bodyByteLength: 120,
      },
      readiness: {
        readyForDryRun: false,
        readyForRealMagazordStockWrite: false,
        blockers: [
          'MAGAZORD_STOCK_MOVEMENT_ORIGIN_NOT_CONFIRMED',
          'CAME_STOCK_MOVEMENT_REAL_DISABLED',
        ],
        warnings: ['MAGAZORD_STOCK_MOVEMENT_DRY_RUN_ONLY'],
      },
    })),
  };
}
