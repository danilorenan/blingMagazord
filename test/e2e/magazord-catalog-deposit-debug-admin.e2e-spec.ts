import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { MagazordCatalogDepositDebugAdminController } from '../../src/admin/magazord-catalog-deposit-debug-admin.controller';
import { MagazordDepositDiscoveryService } from '../../src/domain/products/magazord-deposit-discovery.service';
import { setupApplication } from '../../src/setup-application';

describe('Magazord catalog deposit debug admin e2e', () => {
  let app: INestApplication;
  const discovery = {
    debugProductDeposit: jest.fn().mockResolvedValue({
      accountId: 'account-1',
      productId: '58381',
      pavaniReference: {
        depositId: '186',
        isProductionRoute: false,
        mustNotBecomeTargetBlingRoute: true,
      },
      source: 'READ_ONLY',
      confidence: 'FOUND_IN_ORDER_ONLY',
      depositMappingHypothesis: {
        confirmedOrderItemField: 'arrayPedidoRastreio[*].pedidoItem[*].deposito',
        recommendedBlockers: ['MAGAZORD_DEPOSIT_MAPPING_NOT_CONFIRMED'],
      },
      productCandidateFields: [],
      stockCandidateFields: [],
      productRead: {
        attempted: true,
        found: false,
        providerPath: '/produtos/58381',
        requestMethod: 'GET',
        errorCode: 'MAGAZORD_PRODUCT_NOT_FOUND',
      },
      stockByProductRead: {
        attempted: true,
        found: false,
        providerPath: '/produtos/58381/estoque',
        requestMethod: 'GET',
        errorCode: 'MAGAZORD_STOCK_NOT_FOUND',
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
    probeDepositPaths: jest.fn().mockResolvedValue({
      accountId: 'account-1',
      requestedIdentifiers: {
        productId: '58381',
        variationId: '297336',
        sku: '57078117-25-MARI',
        codigoPai: 'CA57078117-MARI',
      },
      probeResults: [
        {
          label: 'CONFIG_PRODUCT_BY_ID',
          providerPath: '/produtos/58381',
          method: 'GET',
          attempted: true,
          statusCode: 404,
          found: false,
          errorCode: 'HTTP_404',
        },
      ],
      conclusion: {
        status: 'NO_READ_PATH_FOUND',
        likelyWritePath: 'UNKNOWN',
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    }),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [MagazordCatalogDepositDebugAdminController],
      providers: [{ provide: MagazordDepositDiscoveryService, useValue: discovery }],
    }).compile();
    app = moduleRef.createNestApplication();
    setupApplication(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns deposit debug as read-only diagnostics', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/magazord/catalog/account-1/products/58381/deposit-debug')
      .expect(200);

    expect(response.body.data).toMatchObject({
      accountId: 'account-1',
      productId: '58381',
      writesPerformed: false,
      providerWritesPerformed: false,
      pavaniReference: {
        depositId: '186',
        isProductionRoute: false,
      },
      source: 'READ_ONLY',
      confidence: 'FOUND_IN_ORDER_ONLY',
      productRead: {
        attempted: true,
        found: false,
        errorCode: 'MAGAZORD_PRODUCT_NOT_FOUND',
      },
    });
    expect(JSON.stringify(response.body.data)).not.toContain('authorization');
    expect(JSON.stringify(response.body.data)).not.toContain('secret');
    expect(discovery.debugProductDeposit).toHaveBeenCalledWith('account-1', '58381', undefined);
  });

  it('returns path probe diagnostics as read-only', async () => {
    const response = await request(app.getHttpServer())
      .get(
        '/admin/magazord/catalog/account-1/deposit-path-probe?productId=58381&variationId=297336&sku=57078117-25-MARI&codigoPai=CA57078117-MARI',
      )
      .expect(200);

    expect(response.body.data).toMatchObject({
      accountId: 'account-1',
      writesPerformed: false,
      providerWritesPerformed: false,
      conclusion: {
        status: 'NO_READ_PATH_FOUND',
      },
    });
    expect(discovery.probeDepositPaths).toHaveBeenCalledWith('account-1', {
      productId: '58381',
      variationId: '297336',
      sku: '57078117-25-MARI',
      codigoPai: 'CA57078117-MARI',
    });
  });
});
