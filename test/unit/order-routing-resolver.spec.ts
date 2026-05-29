import { OrderRoutingResolverService } from '../../src/domain/orders/order-routing-resolver.service';

describe('OrderRoutingResolverService', () => {
  it('returns RESOLVED with one exact raw-field rule', async () => {
    const service = makeService({
      required: true,
      rules: [
        {
          id: 'rule-1',
          name: 'Loja 1',
          isActive: true,
          matchType: 'RAW_FIELD_EQUALS',
          rawFieldPath: 'data.lojaId',
          expectedValue: 'LOJA-1',
          targetBlingAccountSlug: 'bling-loja-1',
          priority: 1,
          stopProcessing: true,
        },
      ],
    });

    const result = await service.resolve({
      sourceMagazordAccountId: 'magazord-central',
      magazordOrderId: 'order-1',
      rawPayload: { data: { lojaId: 'LOJA-1' } },
    });

    expect(result.status).toBe('RESOLVED');
    expect(result.targetBlingAccountId).toBe('bling-account-1');
    expect(result.targetBlingAccountSlug).toBe('bling-loja-1');
    expect(result.blockers).toEqual([]);
  });

  it('returns NOT_FOUND when no rule matches', async () => {
    const service = makeService({
      required: true,
      rules: [
        {
          id: 'rule-1',
          name: 'Loja 1',
          isActive: true,
          matchType: 'RAW_FIELD_EQUALS',
          rawFieldPath: 'data.lojaId',
          expectedValue: 'LOJA-1',
          targetBlingAccountSlug: 'bling-loja-1',
          priority: 1,
          stopProcessing: true,
        },
      ],
    });

    const result = await service.resolve({
      sourceMagazordAccountId: 'magazord-central',
      magazordOrderId: 'order-1',
      rawPayload: { data: { lojaId: 'LOJA-2' } },
    });

    expect(result.status).toBe('NOT_FOUND');
    expect(result.blockers).toContain('ORDER_ROUTING_NOT_RESOLVED');
  });

  it('returns AMBIGUOUS when matching rules point to different Blings', async () => {
    const service = makeService({
      required: true,
      rules: [
        {
          id: 'rule-1',
          name: 'Loja by field',
          isActive: true,
          matchType: 'RAW_FIELD_EQUALS',
          rawFieldPath: 'data.lojaId',
          expectedValue: 'LOJA-1',
          targetBlingAccountSlug: 'bling-loja-1',
          priority: 1,
          stopProcessing: false,
        },
        {
          id: 'rule-2',
          name: 'Loja by SKU',
          isActive: true,
          matchType: 'SKU_PREFIX',
          expectedValue: 'ABC',
          targetBlingAccountSlug: 'bling-loja-2',
          priority: 2,
          stopProcessing: false,
        },
      ],
    });

    const result = await service.resolve({
      sourceMagazordAccountId: 'magazord-central',
      magazordOrderId: 'order-1',
      rawPayload: { data: { lojaId: 'LOJA-1', pedidoItem: [{ produtoDerivacaoCodigo: 'ABC-1' }] } },
    });

    expect(result.status).toBe('AMBIGUOUS');
    expect(result.blockers).toContain('ORDER_ROUTING_AMBIGUOUS');
  });

  it('blocks when a matching rule points to an inactive Bling account', async () => {
    const service = makeService({
      required: true,
      rules: [
        {
          id: 'rule-1',
          name: 'Inactive loja',
          isActive: true,
          matchType: 'RAW_FIELD_EQUALS',
          rawFieldPath: 'data.lojaId',
          expectedValue: 'LOJA-INATIVA',
          targetBlingAccountSlug: 'bling-inativa',
          priority: 1,
          stopProcessing: true,
        },
      ],
    });

    const result = await service.resolve({
      sourceMagazordAccountId: 'magazord-central',
      magazordOrderId: 'order-1',
      rawPayload: { data: { lojaId: 'LOJA-INATIVA' } },
    });

    expect(result.status).toBe('RESOLVED');
    expect(result.blockers).toContain('TARGET_BLING_ACCOUNT_INACTIVE');
    expect(service.buildExecutionBlockers(result, 'inactive-account')).toContain(
      'TARGET_BLING_ACCOUNT_INACTIVE',
    );
  });

  it('reports config status for missing and inactive target accounts without writing', async () => {
    const service = makeService({
      required: true,
      rules: [
        {
          id: 'rule-1',
          name: 'Missing target',
          isActive: true,
          matchType: 'MANUAL_ORDER_ALLOWLIST',
          expectedValue: 'order-1',
          targetBlingAccountSlug: 'missing-target',
          priority: 1,
          stopProcessing: true,
        },
        {
          id: 'rule-2',
          name: 'Inactive target',
          isActive: true,
          matchType: 'SKU_PREFIX',
          expectedValue: 'ABC',
          targetBlingAccountSlug: 'bling-inativa',
          priority: 2,
          stopProcessing: true,
        },
      ],
    });

    const status = await service.getConfigStatus();

    expect(status).toMatchObject({
      routingRequired: true,
      rulesCount: 2,
      activeRulesCount: 2,
      configBlockers: ['TARGET_BLING_ACCOUNT_NOT_CONFIGURED', 'TARGET_BLING_ACCOUNT_INACTIVE'],
      writesPerformed: false,
    });
  });

  it('matches ALL_ITEMS_FIELD_EQUALS when every item has deposito 251', async () => {
    const service = makeService({
      required: true,
      rules: [
        {
          id: 'came-kids',
          name: 'CAME KIDS por deposito 251',
          isActive: true,
          matchType: 'ALL_ITEMS_FIELD_EQUALS',
          rawFieldPath: 'data.arrayPedidoRastreio[*].pedidoItem[*].deposito',
          expectedValue: '251',
          targetBlingAccountSlug: 'bling-came-kids',
          priority: 1,
          stopProcessing: true,
        },
      ],
    });

    const result = await service.resolve({
      sourceMagazordAccountId: 'magazord-central',
      magazordOrderId: 'order-1',
      rawPayload: orderWithDeposits([251, '251']),
    });

    expect(result.status).toBe('RESOLVED');
    expect(result.targetBlingAccountSlug).toBe('bling-came-kids');
    expect(result.blockers).toEqual([]);
  });

  it('does not match ALL_ITEMS_FIELD_EQUALS when one item has a different deposit', async () => {
    const service = makeService({
      required: true,
      rules: [
        {
          id: 'came-kids',
          name: 'CAME KIDS por deposito 251',
          isActive: true,
          matchType: 'ALL_ITEMS_FIELD_EQUALS',
          rawFieldPath: 'data.arrayPedidoRastreio[*].pedidoItem[*].deposito',
          expectedValue: '251',
          targetBlingAccountSlug: 'bling-came-kids',
          priority: 1,
          stopProcessing: true,
        },
      ],
    });

    const result = await service.resolve({
      sourceMagazordAccountId: 'magazord-central',
      magazordOrderId: 'order-1',
      rawPayload: orderWithDeposits([251, 250]),
    });

    expect(result.status).toBe('NOT_FOUND');
    expect(result.blockers).toContain('MIXED_DEPOSIT_ROUTING');
  });

  it('reports operational config for the three official deposit rules', async () => {
    const service = makeService({
      required: false,
      rules: [
        depositRule('came-kids', '251', 'loja-real-oauth'),
        depositRule('determine', '250', 'bling-determine'),
        depositRule('mimar-e-amar', '249', 'bling-mimar-e-amar'),
      ],
      pendingTargetAccountsConnected: false,
    });

    const status = await service.getConfigStatus();

    expect(status).toMatchObject({
      routingRequired: false,
      rulesCount: 3,
      activeRulesCount: 3,
      configuredDeposits: ['251', '250', '249'],
      configuredTargetSlugs: ['loja-real-oauth', 'bling-determine', 'bling-mimar-e-amar'],
      configWarnings: expect.arrayContaining([
        'ROUTING_REQUIRED_DISABLED',
        'DETERMINE_NOT_CONNECTED',
        'MIMAR_E_AMAR_NOT_CONNECTED',
        'TARGET_BLING_ACCOUNT_NOT_CONFIGURED',
      ]),
      configBlockers: [],
      writesPerformed: false,
    });
    const serialized = JSON.stringify(status);
    expect(serialized).not.toContain('[CIRCULAR]');
    expect(status).toMatchObject({
      officialDepositRouteStatus: expect.arrayContaining([
        expect.objectContaining({
          depositId: '251',
          merchantName: 'CAME KIDS',
          targetBlingAccountSlug: 'loja-real-oauth',
          status: 'CONNECTED_CURRENTLY',
          configured: true,
          targetExists: true,
          targetActive: true,
        }),
        expect.objectContaining({
          depositId: '250',
          merchantName: 'DETERMINE',
          targetBlingAccountSlug: 'bling-determine',
          status: 'PENDING_CONNECTION',
          configured: true,
          targetExists: false,
        }),
        expect.objectContaining({
          depositId: '249',
          merchantName: 'MIMAR E AMAR',
          targetBlingAccountSlug: 'bling-mimar-e-amar',
          status: 'PENDING_CONNECTION',
          configured: true,
          targetExists: false,
        }),
      ]),
      missingTargetAccounts: expect.arrayContaining([
        expect.objectContaining({
          ruleId: 'determine',
          ruleName: 'determine por deposito 250',
          targetBlingAccountSlug: 'bling-determine',
          targetExists: false,
          targetActive: false,
          hasBlingClientId: false,
          hasBlingClientSecret: '[REDACTED]',
          hasBlingRefreshToken: '[REDACTED]',
        }),
      ]),
    });
  });

  it('blocks a different explicit target than the deposit-resolved Bling', async () => {
    const service = makeService({
      required: true,
      rules: [depositRule('came-kids', '251', 'loja-real-oauth')],
    });
    const decision = await service.resolve({
      sourceMagazordAccountId: 'magazord-central',
      magazordOrderId: 'order-1',
      rawPayload: orderWithDeposits([251]),
    });

    expect(service.buildExecutionBlockers(decision, 'bling-account-2')).toContain(
      'TARGET_BLING_ACCOUNT_MISMATCH',
    );
  });

  it('resolves CAME KIDS deposit 251 to the connected current Bling account', async () => {
    const service = makeService({
      required: true,
      rules: [depositRule('came-kids', '251', 'loja-real-oauth')],
    });

    const result = await service.resolve({
      sourceMagazordAccountId: 'magazord-central',
      magazordOrderId: 'order-1',
      rawPayload: orderWithDeposits([251]),
    });

    expect(result).toMatchObject({
      status: 'RESOLVED',
      targetBlingAccountSlug: 'loja-real-oauth',
      targetBlingAccountId: 'came-kids-connected-account',
      blockers: [],
    });
  });

  it('blocks DETERMINE deposit 250 while the target account is pending', async () => {
    const service = makeService({
      required: true,
      rules: [depositRule('determine', '250', 'bling-determine')],
      pendingTargetAccountsConnected: false,
    });

    const result = await service.resolve({
      sourceMagazordAccountId: 'magazord-central',
      magazordOrderId: 'order-2',
      rawPayload: orderWithDeposits([250]),
    });

    expect(result.status).toBe('NOT_FOUND');
    expect(result.blockers).toContain('TARGET_BLING_ACCOUNT_NOT_CONFIGURED');
  });

  it('blocks MIMAR E AMAR deposit 249 while the target account is pending', async () => {
    const service = makeService({
      required: true,
      rules: [depositRule('mimar-e-amar', '249', 'bling-mimar-e-amar')],
      pendingTargetAccountsConnected: false,
    });

    const result = await service.resolve({
      sourceMagazordAccountId: 'magazord-central',
      magazordOrderId: 'order-3',
      rawPayload: orderWithDeposits([249]),
    });

    expect(result.status).toBe('NOT_FOUND');
    expect(result.blockers).toContain('TARGET_BLING_ACCOUNT_NOT_CONFIGURED');
  });

  it('returns deposit not configured for the pilot deposit 186 without an explicit rule', async () => {
    const service = makeService({
      required: true,
      rules: [
        depositRule('came-kids', '251', 'bling-came-kids'),
        depositRule('determine', '250', 'bling-determine'),
        depositRule('mimar-e-amar', '249', 'bling-mimar-e-amar'),
      ],
    });

    const result = await service.resolve({
      sourceMagazordAccountId: 'magazord-central',
      magazordOrderId: '0012605146661',
      rawPayload: orderWithDeposits([186], ['Pavani Calcados']),
    });

    expect(result.status).toBe('NOT_FOUND');
    expect(result.blockers).toContain('ORDER_ROUTING_NOT_CONFIGURED_FOR_DEPOSIT');
  });

  it('blocks an order without item deposit when routing is required', async () => {
    const service = makeService({
      required: true,
      rules: [depositRule('came-kids', '251', 'loja-real-oauth')],
    });

    const result = await service.resolve({
      sourceMagazordAccountId: 'magazord-central',
      magazordOrderId: 'order-without-deposit',
      rawPayload: {
        data: { arrayPedidoRastreio: [{ pedidoItem: [{ produtoDerivacaoCodigo: 'SKU-1' }] }] },
      },
    });

    expect(result.status).toBe('NOT_FOUND');
    expect(result.blockers).toContain('ORDER_ROUTING_NOT_RESOLVED');
    expect(result.evidence.itemRoutingConsistency).toMatchObject({ status: 'UNKNOWN' });
  });

  it('previews a rule against a stored order and returns wouldMatch true', async () => {
    const service = makeService({ required: true, rules: [] });

    const result = await service.previewRuleAgainstOrder({
      sourceAccountId: 'magazord-central',
      magazordOrderId: 'order-1',
      rule: {
        name: 'Loja preview',
        isActive: true,
        matchType: 'RAW_FIELD_EQUALS',
        rawFieldPath: 'data.lojaId',
        expectedValue: 'LOJA-1',
        targetBlingAccountSlug: 'bling-loja-1',
        priority: 100,
        stopProcessing: true,
      },
    });

    expect(result).toMatchObject({
      wouldMatch: true,
      extractedValuePreview: 'LOJA-1',
      targetAccountExists: true,
      blockers: [],
      writesPerformed: false,
    });
  });

  it('previews a rule against a stored order and returns wouldMatch false', async () => {
    const service = makeService({ required: true, rules: [] });

    const result = await service.previewRuleAgainstOrder({
      sourceAccountId: 'magazord-central',
      magazordOrderId: 'order-1',
      rule: {
        name: 'Loja preview',
        isActive: true,
        matchType: 'RAW_FIELD_EQUALS',
        rawFieldPath: 'data.lojaId',
        expectedValue: 'LOJA-2',
        targetBlingAccountSlug: 'bling-loja-1',
        priority: 100,
        stopProcessing: true,
      },
    });

    expect(result).toMatchObject({
      wouldMatch: false,
      targetAccountExists: true,
      blockers: [],
      writesPerformed: false,
    });
  });

  it('previews a rule and blocks missing or inactive targets', async () => {
    const service = makeService({ required: true, rules: [] });

    await expect(
      service.previewRuleAgainstOrder({
        sourceAccountId: 'magazord-central',
        magazordOrderId: 'order-1',
        rule: {
          name: 'Missing target',
          isActive: true,
          matchType: 'RAW_FIELD_EQUALS',
          rawFieldPath: 'data.lojaId',
          expectedValue: 'LOJA-1',
          targetBlingAccountSlug: 'missing-target',
          priority: 100,
          stopProcessing: true,
        },
      }),
    ).resolves.toMatchObject({
      blockers: ['TARGET_BLING_ACCOUNT_NOT_CONFIGURED'],
      writesPerformed: false,
    });

    await expect(
      service.previewRuleAgainstOrder({
        sourceAccountId: 'magazord-central',
        magazordOrderId: 'order-1',
        rule: {
          name: 'Inactive target',
          isActive: true,
          matchType: 'RAW_FIELD_EQUALS',
          rawFieldPath: 'data.lojaId',
          expectedValue: 'LOJA-1',
          targetBlingAccountSlug: 'bling-inativa',
          priority: 100,
          stopProcessing: true,
        },
      }),
    ).resolves.toMatchObject({
      blockers: ['TARGET_BLING_ACCOUNT_INACTIVE'],
      writesPerformed: false,
    });
  });

  it('previews ALL_ITEMS_FIELD_EQUALS deposit diagnostics without writing', async () => {
    const service = makeService({
      required: true,
      rules: [],
      storedOrder: orderWithDeposits([251]),
    });

    const result = await service.previewRuleAgainstOrder({
      sourceAccountId: 'magazord-central',
      magazordOrderId: 'order-1',
      rule: {
        name: 'CAME KIDS preview',
        isActive: true,
        matchType: 'ALL_ITEMS_FIELD_EQUALS',
        rawFieldPath: 'data.arrayPedidoRastreio[*].pedidoItem[*].deposito',
        expectedValue: '251',
        targetBlingAccountSlug: 'bling-came-kids',
        priority: 100,
        stopProcessing: true,
      },
    });

    expect(result).toMatchObject({
      wouldMatch: true,
      extractedValuesPreview: ['251'],
      distinctValues: ['251'],
      allMatched: true,
      anyMatched: true,
      detectedDepositoIds: ['251'],
      itemCount: 1,
      writesPerformed: false,
    });
    expect(result).toMatchObject({
      officialInitialDeposit: true,
      warnings: expect.not.arrayContaining(['DEPOSIT_NOT_IN_OFFICIAL_INITIAL_ROUTES']),
    });
  });

  it('warns when previewing a non-official initial deposit rule', async () => {
    const service = makeService({
      required: true,
      rules: [],
      storedOrder: orderWithDeposits([186], ['Lojista Pavani Calcados']),
    });

    const result = await service.previewRuleAgainstOrder({
      sourceAccountId: 'magazord-central',
      magazordOrderId: '0012605146661',
      rule: {
        name: 'Pavani test preview',
        isActive: true,
        matchType: 'ALL_ITEMS_FIELD_EQUALS',
        rawFieldPath: 'data.arrayPedidoRastreio[*].pedidoItem[*].deposito',
        expectedValue: '186',
        targetBlingAccountSlug: 'loja-real-oauth',
        priority: 100,
        stopProcessing: true,
      },
    });

    expect(result).toMatchObject({
      wouldMatch: true,
      distinctValues: ['186'],
      detectedDepositoIds: ['186'],
      detectedDepositoNomes: ['Lojista Pavani Calcados'],
      depositId: '186',
      officialInitialDeposit: false,
      productionRoutingRecommendation: 'NOT_RECOMMENDED_FOR_PRODUCTION_ROUTING',
      warnings: expect.arrayContaining(['DEPOSIT_NOT_IN_OFFICIAL_INITIAL_ROUTES']),
      writesPerformed: false,
    });
  });

  it('keeps backward compatibility when routing is not required', async () => {
    const service = makeService({ required: false, rules: [] });
    const result = await service.resolve({
      sourceMagazordAccountId: 'magazord-central',
      magazordOrderId: 'order-1',
      rawPayload: {},
    });

    expect(result.routingRequired).toBe(false);
    expect(service.buildExecutionBlockers(result, 'explicit-account')).toEqual([]);
  });
});

function makeService(input: {
  required: boolean;
  rules: unknown[];
  storedOrder?: unknown;
  pendingTargetAccountsConnected?: boolean;
}) {
  const db = {
    integrationAccount: {
      findUnique: jest.fn(({ where }: { where: { id?: string; slug?: string } }) => {
        if (where.id === 'magazord-central') {
          return Promise.resolve({
            id: 'magazord-central',
            slug: 'magazord-central',
            settings: {},
          });
        }
        if (where.slug === 'bling-loja-1') {
          return Promise.resolve({
            id: 'bling-account-1',
            slug: 'bling-loja-1',
            active: true,
            blingClientIdEncrypted: 'encrypted',
            blingClientSecretEncrypted: 'encrypted',
            blingRefreshTokenEncrypted: 'encrypted',
          });
        }
        if (where.slug === 'bling-loja-2') {
          return Promise.resolve({
            id: 'bling-account-2',
            slug: 'bling-loja-2',
            active: true,
            blingClientIdEncrypted: 'encrypted',
            blingClientSecretEncrypted: 'encrypted',
            blingRefreshTokenEncrypted: 'encrypted',
          });
        }
        if (where.slug === 'bling-came-kids') {
          return Promise.resolve({
            id: 'bling-came-kids-id',
            slug: 'bling-came-kids',
            active: true,
            blingClientIdEncrypted: 'encrypted',
            blingClientSecretEncrypted: 'encrypted',
            blingRefreshTokenEncrypted: 'encrypted',
          });
        }
        if (where.slug === 'loja-real-oauth') {
          return Promise.resolve({
            id: 'came-kids-connected-account',
            slug: 'loja-real-oauth',
            active: true,
            blingClientIdEncrypted: 'encrypted',
            blingClientSecretEncrypted: 'encrypted',
            blingRefreshTokenEncrypted: 'encrypted',
          });
        }
        if (
          !input.pendingTargetAccountsConnected &&
          (where.slug === 'bling-determine' || where.slug === 'bling-mimar-e-amar')
        ) {
          return Promise.resolve(null);
        }
        if (where.slug === 'bling-determine') {
          return Promise.resolve({
            id: 'bling-determine-id',
            slug: 'bling-determine',
            active: true,
            blingClientIdEncrypted: 'encrypted',
            blingClientSecretEncrypted: 'encrypted',
            blingRefreshTokenEncrypted: 'encrypted',
          });
        }
        if (where.slug === 'bling-mimar-e-amar') {
          return Promise.resolve({
            id: 'bling-mimar-e-amar-id',
            slug: 'bling-mimar-e-amar',
            active: true,
            blingClientIdEncrypted: 'encrypted',
            blingClientSecretEncrypted: 'encrypted',
            blingRefreshTokenEncrypted: 'encrypted',
          });
        }
        if (where.slug === 'bling-inativa') {
          return Promise.resolve({
            id: 'inactive-account',
            slug: 'bling-inativa',
            active: false,
            blingClientIdEncrypted: 'encrypted',
            blingClientSecretEncrypted: 'encrypted',
            blingRefreshTokenEncrypted: 'encrypted',
          });
        }
        return Promise.resolve(null);
      }),
    },
    orderMapping: {
      findUnique: jest.fn().mockResolvedValue({
        rawMagazordOrder: input.storedOrder ?? { data: { lojaId: 'LOJA-1' } },
      }),
    },
  };
  return new OrderRoutingResolverService(
    {
      orderRoutingRequired: input.required,
      orderRoutingRules: input.rules,
    } as never,
    db as never,
  );
}

function orderWithDeposits(deposits: (string | number)[], names?: string[]) {
  return {
    data: {
      arrayPedidoRastreio: [
        {
          pedidoItem: deposits.map((deposito, index) => ({
            deposito,
            depositoNome: names?.[index] ?? String(deposito),
            produtoDerivacaoCodigo: `SKU-${String(index + 1)}`,
          })),
        },
      ],
    },
  };
}

function depositRule(id: string, deposito: string, targetBlingAccountSlug: string) {
  return {
    id,
    name: `${id} por deposito ${deposito}`,
    isActive: true,
    matchType: 'ALL_ITEMS_FIELD_EQUALS',
    rawFieldPath: 'data.arrayPedidoRastreio[*].pedidoItem[*].deposito',
    expectedValue: deposito,
    targetBlingAccountSlug,
    priority: 100,
    stopProcessing: true,
  };
}
