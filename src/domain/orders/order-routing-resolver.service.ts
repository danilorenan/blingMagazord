import { Injectable } from '@nestjs/common';
import { maskSensitiveData } from '../../common/utils/mask-sensitive-data';
import { AppConfigService } from '../../config/app-config.service';
import { DatabaseService } from '../../database/database.service';
import {
  OrderRoutingRuleAgainstOrderPreviewInput,
  OrderRoutingRuleSchema,
  OrderRoutingRulesSchema,
} from './order-routing.schemas';
import {
  OrderRoutingDecision,
  OrderRoutingMatchedRule,
  OrderRoutingRule,
} from './order-routing.types';

const OFFICIAL_DEPOSIT_ROUTES = [
  {
    depositId: '251',
    merchantName: 'CAME KIDS',
    expectedTargetBlingAccountSlug: 'loja-real-oauth',
    status: 'CONNECTED_CURRENTLY',
  },
  {
    depositId: '250',
    merchantName: 'DETERMINE',
    expectedTargetBlingAccountSlug: 'bling-determine',
    status: 'PENDING_CONNECTION',
  },
  {
    depositId: '249',
    merchantName: 'MIMAR E AMAR',
    expectedTargetBlingAccountSlug: 'bling-mimar-e-amar',
    status: 'PENDING_CONNECTION',
  },
] as const;

const OFFICIAL_INITIAL_DEPOSIT_IDS = OFFICIAL_DEPOSIT_ROUTES.map((route) => route.depositId);

@Injectable()
export class OrderRoutingResolverService {
  constructor(
    private readonly config: AppConfigService,
    private readonly db: DatabaseService,
  ) {}

  async resolve(input: {
    sourceMagazordAccountId: string;
    magazordOrderId: string;
    rawPayload?: unknown;
  }): Promise<OrderRoutingDecision> {
    const [sourceAccount, mapping] = await Promise.all([
      this.db.integrationAccount.findUnique({
        where: { id: input.sourceMagazordAccountId },
      }),
      input.rawPayload
        ? Promise.resolve(null)
        : this.db.orderMapping.findUnique({
            where: {
              accountId_magazordOrderId: {
                accountId: input.sourceMagazordAccountId,
                magazordOrderId: input.magazordOrderId,
              },
            },
          }),
    ]);
    const rawPayload = input.rawPayload ?? mapping?.rawMagazordOrder ?? {};
    const rules = this.loadRules(sourceAccount?.settings).filter((rule) => rule.isActive);
    const matchedRules = rules
      .map((rule) => this.matchRule(rule, input.magazordOrderId, rawPayload))
      .filter((rule): rule is OrderRoutingMatchedRule => Boolean(rule))
      .sort((a, b) => a.priority - b.priority);

    const resolvedTargets = await Promise.all(
      matchedRules.map((rule) =>
        this.resolveTarget(rule.targetBlingAccountId, rule.targetBlingAccountSlug),
      ),
    );
    const targetIds = unique(
      resolvedTargets
        .map((target) => target?.id)
        .filter((value): value is string => Boolean(value)),
    );
    const inactiveTargets = resolvedTargets.filter((target) => target && !target.active);
    const missingTarget = matchedRules.length > 0 && targetIds.length === 0;
    const blockers: string[] = [];
    const warnings: string[] = [];

    if (rules.length === 0) warnings.push('ORDER_ROUTING_RULES_NOT_CONFIGURED');
    if (matchedRules.length === 0) blockers.push('ORDER_ROUTING_NOT_RESOLVED');
    const depositConsistency = analyzeDepositConsistency(rawPayload);
    if (depositConsistency.status === 'MIXED') blockers.push('MIXED_DEPOSIT_ROUTING');
    if (
      depositConsistency.status === 'CONSISTENT' &&
      depositConsistency.distinctDepositoIds.length === 1 &&
      matchedRules.length === 0
    ) {
      blockers.push('ORDER_ROUTING_NOT_CONFIGURED_FOR_DEPOSIT');
    }
    if (missingTarget) blockers.push('TARGET_BLING_ACCOUNT_NOT_CONFIGURED');
    if (inactiveTargets.length > 0) blockers.push('TARGET_BLING_ACCOUNT_INACTIVE');
    if (targetIds.length > 1) blockers.push('ORDER_ROUTING_AMBIGUOUS');
    if (matchedRules.length > 1 && targetIds.length === 1) {
      warnings.push('MULTIPLE_RULES_SAME_TARGET');
    }

    const target =
      targetIds.length === 1
        ? resolvedTargets.find((item) => item?.id === targetIds[0])
        : undefined;
    const status =
      targetIds.length === 1 ? 'RESOLVED' : targetIds.length > 1 ? 'AMBIGUOUS' : 'NOT_FOUND';

    const decision: OrderRoutingDecision = maskSensitiveData({
      routingRequired: this.config.orderRoutingRequired,
      status,
      sourceMagazordAccountId: input.sourceMagazordAccountId,
      magazordOrderId: input.magazordOrderId,
      targetBlingAccountId: target?.id,
      targetBlingAccountSlug: target?.slug,
      matchedRules,
      evidence: {
        configuredRuleCount: rules.length,
        matchedRuleCount: matchedRules.length,
        itemRoutingConsistency: depositConsistency,
        rawPayloadTopLevelKeys: Object.keys(toRecord(rawPayload)).slice(0, 50),
        inactiveTargetAccountSlugs: inactiveTargets.map((target) => target?.slug),
      },
      blockers: Array.from(new Set(blockers)),
      warnings: Array.from(new Set(warnings)),
      confidence: status === 'RESOLVED' && blockers.length === 0 ? 1 : 0,
    });
    return decision;
  }

  async listRules(): Promise<unknown> {
    const inspected = await this.inspectRules(this.loadRules(undefined));
    return this.toConfigResponse(inspected, { includeRules: true });
  }

  async getConfigStatus(): Promise<unknown> {
    const inspected = await this.inspectRules(this.loadRules(undefined));
    return this.toConfigResponse(inspected, { includeRules: false });
  }

  async previewRules(rules: OrderRoutingRule[]): Promise<unknown> {
    const inspected = await this.inspectRules(rules);
    return this.toConfigResponse(inspected, { includeRules: true, previewOnly: true });
  }

  async previewRuleAgainstOrder(input: OrderRoutingRuleAgainstOrderPreviewInput): Promise<unknown> {
    const [sourceAccount, mapping] = await Promise.all([
      this.db.integrationAccount.findUnique({ where: { id: input.sourceAccountId } }),
      this.db.orderMapping.findUnique({
        where: {
          accountId_magazordOrderId: {
            accountId: input.sourceAccountId,
            magazordOrderId: input.magazordOrderId,
          },
        },
      }),
    ]);
    const rawPayload = mapping?.rawMagazordOrder ?? {};
    const rule: OrderRoutingRule = {
      id: input.rule.id ?? 'preview-rule',
      isActive: input.rule.isActive,
      name: input.rule.name,
      matchType: input.rule.matchType,
      rawFieldPath: input.rule.rawFieldPath,
      expectedValue: input.rule.expectedValue,
      targetBlingAccountId: input.rule.targetBlingAccountId,
      targetBlingAccountSlug: input.rule.targetBlingAccountSlug,
      priority: input.rule.priority,
      stopProcessing: input.rule.stopProcessing,
    };
    const matched = this.matchRule(rule, input.magazordOrderId, rawPayload);
    const target = await this.resolveTarget(rule.targetBlingAccountId, rule.targetBlingAccountSlug);
    const diagnostics = buildRulePreviewDiagnostics(rule, rawPayload);
    const blockers: string[] = [];
    const warnings: string[] = [...diagnostics.warnings];
    if (!sourceAccount) warnings.push('SOURCE_ACCOUNT_NOT_FOUND');
    if (!target) blockers.push('TARGET_BLING_ACCOUNT_NOT_CONFIGURED');
    if (target && !target.active) blockers.push('TARGET_BLING_ACCOUNT_INACTIVE');
    if (!mapping) warnings.push('ORDER_MAPPING_NOT_FOUND_FOR_PREVIEW');

    return maskSensitiveData({
      sourceAccountId: input.sourceAccountId,
      magazordOrderId: input.magazordOrderId,
      rule,
      wouldMatch: Boolean(matched),
      extractedValuePreview: matched?.evidence.value,
      extractedValuesPreview: diagnostics.extractedValuesPreview,
      distinctValues: diagnostics.distinctValues,
      allMatched: diagnostics.allMatched,
      anyMatched: diagnostics.anyMatched,
      detectedDepositoIds: diagnostics.detectedDepositoIds,
      detectedDepositoNomes: diagnostics.detectedDepositoNomes,
      depositId: diagnostics.previewDepositId,
      officialInitialDeposit: diagnostics.officialInitialDeposit,
      productionRoutingRecommendation: diagnostics.productionRoutingRecommendation,
      itemCount: diagnostics.itemCount,
      targetAccountResolved: Boolean(target),
      targetAccountExists: Boolean(target),
      targetAccountActive: target?.active ?? false,
      targetBlingAccountId: target?.id,
      targetBlingAccountSlug: target?.slug,
      blockers,
      warnings,
      evidence: matched?.evidence ?? {
        path: rule.rawFieldPath,
        value: safeString(readPath(rawPayload, rule.rawFieldPath ?? '')),
        matchedBy: rule.matchType,
      },
      writesPerformed: false,
    });
  }

  buildExecutionBlockers(
    decision: OrderRoutingDecision,
    explicitTargetAccountId: string,
  ): string[] {
    if (!decision.routingRequired) return [];
    const blockers = [...decision.blockers];
    if (decision.status === 'NOT_FOUND' && !blockers.includes('ORDER_ROUTING_NOT_RESOLVED')) {
      blockers.push('ORDER_ROUTING_NOT_RESOLVED');
    }
    if (decision.status === 'AMBIGUOUS' && !blockers.includes('ORDER_ROUTING_AMBIGUOUS')) {
      blockers.push('ORDER_ROUTING_AMBIGUOUS');
    }
    if (!decision.targetBlingAccountId) blockers.push('TARGET_BLING_ACCOUNT_NOT_CONFIGURED');
    if (
      decision.targetBlingAccountId &&
      decision.targetBlingAccountId !== explicitTargetAccountId
    ) {
      blockers.push('TARGET_BLING_ACCOUNT_MISMATCH');
    }
    return Array.from(new Set(blockers));
  }

  private loadRules(settings: unknown): OrderRoutingRule[] {
    const globalRules = parseRules(this.config.orderRoutingRules);
    const accountRules = parseRules(readPath(settings, 'orderRouting.rules'));
    return [...globalRules, ...accountRules];
  }

  private matchRule(
    rule: OrderRoutingRule,
    magazordOrderId: string,
    rawPayload: unknown,
  ): OrderRoutingMatchedRule | null {
    const expected = normalize(rule.expectedValue);
    if (!expected) return null;
    if (rule.matchType === 'MANUAL_ORDER_ALLOWLIST') {
      return normalize(magazordOrderId) === expected
        ? toMatchedRule(rule, { matchedBy: 'MANUAL_ORDER_ALLOWLIST', value: magazordOrderId })
        : null;
    }
    if (rule.matchType === 'RAW_FIELD_EQUALS' || rule.matchType === 'RAW_FIELD_CONTAINS') {
      const value = readPath(rawPayload, rule.rawFieldPath ?? '');
      const stringValue = normalize(value);
      const matched =
        rule.matchType === 'RAW_FIELD_EQUALS'
          ? stringValue === expected
          : stringValue.includes(expected);
      return matched
        ? toMatchedRule(rule, {
            matchedBy: rule.matchType,
            path: rule.rawFieldPath,
            value: safeString(value),
          })
        : null;
    }
    if (rule.matchType === 'ALL_ITEMS_FIELD_EQUALS' || rule.matchType === 'ANY_ITEM_FIELD_EQUALS') {
      const values = collectValuesByPath(rawPayload, rule.rawFieldPath ?? '');
      const scalarValues = values.map(safeString).filter(Boolean);
      const matched =
        rule.matchType === 'ALL_ITEMS_FIELD_EQUALS'
          ? scalarValues.length > 0 && scalarValues.every((value) => normalize(value) === expected)
          : scalarValues.some((value) => normalize(value) === expected);
      return matched
        ? toMatchedRule(rule, {
            matchedBy: rule.matchType,
            path: rule.rawFieldPath,
            value: unique(scalarValues).join(','),
          })
        : null;
    }
    const candidates =
      rule.matchType === 'SKU_PREFIX'
        ? collectCandidateValues(rawPayload, /sku|codigo|produtoDerivacaoCodigo/i)
        : rule.matchType === 'BRAND'
          ? collectCandidateValues(rawPayload, /marca|brand/i)
          : collectCandidateValues(rawPayload, /categoria|category/i);
    const found = candidates.find((candidate) =>
      rule.matchType === 'SKU_PREFIX'
        ? normalize(candidate.value).startsWith(expected)
        : normalize(candidate.value).includes(expected),
    );
    return found
      ? toMatchedRule(rule, {
          matchedBy: rule.matchType,
          path: found.path,
          value: safeString(found.value),
        })
      : null;
  }

  private async resolveTarget(id?: string, slug?: string) {
    if (id) return this.db.integrationAccount.findUnique({ where: { id } });
    if (slug) return this.db.integrationAccount.findUnique({ where: { slug } });
    return null;
  }

  private async inspectRules(rules: OrderRoutingRule[]) {
    const targetAccounts = await Promise.all(
      rules.map((rule) =>
        this.resolveTarget(rule.targetBlingAccountId, rule.targetBlingAccountSlug),
      ),
    );
    const targetAccountsReferenced = rules.map((rule, index) => {
      const target = targetAccounts[index];
      return {
        ruleId: rule.id,
        ruleName: rule.name,
        targetBlingAccountId: rule.targetBlingAccountId ?? target?.id,
        targetBlingAccountSlug: rule.targetBlingAccountSlug ?? target?.slug,
        targetExists: Boolean(target),
        targetActive: target?.active ?? false,
        hasBlingClientId: Boolean(target?.blingClientIdEncrypted),
        hasBlingClientSecret: Boolean(target?.blingClientSecretEncrypted),
        hasBlingRefreshToken: Boolean(target?.blingRefreshTokenEncrypted),
      };
    });
    const missingTargetAccounts = targetAccountsReferenced.filter((target) => !target.targetExists);
    const inactiveTargetAccounts = targetAccountsReferenced.filter(
      (target) => target.targetExists && !target.targetActive,
    );
    const duplicateRuleKeys = duplicatedRuleKeys(rules);
    const ambiguousRuleGroups = ambiguousRuleGroupsForRules(rules);
    const configuredDeposits = configuredDepositsFromRules(rules);
    const configuredTargetSlugs = unique(
      rules
        .map((rule) => rule.targetBlingAccountSlug)
        .filter((value): value is string => Boolean(value)),
    );
    const connectedTargetAccounts = targetAccountsReferenced.filter(
      (target) => target.targetExists && target.targetActive,
    );
    const depositsWithoutConfiguredTarget = OFFICIAL_DEPOSIT_ROUTES.filter(
      (route) => !configuredDeposits.includes(route.depositId),
    ).map((route) => route.depositId);
    const officialDepositRouteStatus = OFFICIAL_DEPOSIT_ROUTES.map((route) => {
      const matchingRule = rules.find(
        (rule) =>
          normalize(rule.expectedValue) === route.depositId &&
          /deposito/i.test(rule.rawFieldPath ?? ''),
      );
      const matchingTarget = matchingRule
        ? targetAccountsReferenced.find((target) => target.ruleId === matchingRule.id)
        : undefined;
      return {
        ...route,
        configured: Boolean(matchingRule),
        targetBlingAccountSlug:
          matchingRule?.targetBlingAccountSlug ?? route.expectedTargetBlingAccountSlug,
        targetExists: matchingTarget?.targetExists ?? false,
        targetActive: matchingTarget?.targetActive ?? false,
      };
    });
    const configWarnings: string[] = [];
    const configBlockers: string[] = [];
    if (!this.config.orderRoutingRequired) configWarnings.push('ROUTING_REQUIRED_DISABLED');
    if (rules.length === 0) configWarnings.push('ORDER_ROUTING_RULES_NOT_CONFIGURED');
    const determine = officialDepositRouteStatus.find((route) => route.depositId === '250');
    const mimar = officialDepositRouteStatus.find((route) => route.depositId === '249');
    if (!determine?.targetExists || !determine.targetActive) {
      configWarnings.push('DETERMINE_NOT_CONNECTED');
    }
    if (!mimar?.targetExists || !mimar.targetActive) {
      configWarnings.push('MIMAR_E_AMAR_NOT_CONNECTED');
    }
    if (missingTargetAccounts.length > 0) {
      if (this.config.orderRoutingRequired) {
        configBlockers.push('TARGET_BLING_ACCOUNT_NOT_CONFIGURED');
      } else {
        configWarnings.push('TARGET_BLING_ACCOUNT_NOT_CONFIGURED');
      }
    }
    if (inactiveTargetAccounts.length > 0) {
      if (this.config.orderRoutingRequired) {
        configBlockers.push('TARGET_BLING_ACCOUNT_INACTIVE');
      } else {
        configWarnings.push('TARGET_BLING_ACCOUNT_INACTIVE');
      }
    }
    if (ambiguousRuleGroups.length > 0) configWarnings.push('POTENTIAL_AMBIGUOUS_RULES');
    return {
      rules,
      officialDepositRoutes: OFFICIAL_DEPOSIT_ROUTES,
      officialDepositRouteStatus,
      configuredDeposits,
      configuredTargetSlugs,
      connectedTargetAccounts,
      depositsWithoutConfiguredTarget,
      targetAccountsReferenced,
      missingTargetAccounts,
      inactiveTargetAccounts,
      duplicateRuleKeys,
      ambiguousRuleGroups,
      configWarnings,
      configBlockers,
    };
  }

  private toConfigResponse(
    inspected: Awaited<ReturnType<OrderRoutingResolverService['inspectRules']>>,
    options: { includeRules: boolean; previewOnly?: boolean },
  ) {
    return maskSensitiveData({
      routingRequired: this.config.orderRoutingRequired,
      persistenceMode: 'CONFIG_JSON_AND_ACCOUNT_SETTINGS',
      accountLevelRulesSupported: true,
      rulesCount: inspected.rules.length,
      activeRulesCount: inspected.rules.filter((rule) => rule.isActive).length,
      rules: options.includeRules ? inspected.rules : undefined,
      officialDepositRoutes: inspected.officialDepositRoutes,
      officialDepositRouteStatus: inspected.officialDepositRouteStatus,
      configuredDeposits: inspected.configuredDeposits,
      configuredTargetSlugs: inspected.configuredTargetSlugs,
      connectedTargetAccounts: inspected.connectedTargetAccounts.map(toTargetAccountReferenceDto),
      depositsWithoutConfiguredTarget: inspected.depositsWithoutConfiguredTarget,
      targetAccountsReferenced: inspected.targetAccountsReferenced.map(toTargetAccountReferenceDto),
      missingTargetAccounts: inspected.missingTargetAccounts.map(toTargetAccountReferenceDto),
      inactiveTargetAccounts: inspected.inactiveTargetAccounts.map(toTargetAccountReferenceDto),
      duplicateRuleKeys: inspected.duplicateRuleKeys,
      ambiguousRuleGroups: inspected.ambiguousRuleGroups,
      configWarnings: inspected.configWarnings,
      configBlockers: inspected.configBlockers,
      recommendedInitialBlingSlugs: ['loja-real-oauth', 'bling-determine', 'bling-mimar-e-amar'],
      previewOnly: Boolean(options.previewOnly),
      writesPerformed: false,
      nextRecommendedAction:
        inspected.configBlockers.length === 0
          ? 'Validate routing against a real order with a read-only resolve endpoint.'
          : 'Fix routing config blockers before requiring routing for real execution.',
    });
  }
}

function parseRules(value: unknown): OrderRoutingRule[] {
  const parsed = OrderRoutingRulesSchema.safeParse(value);
  if (parsed.success) return withStableRuleIds(parsed.data);
  if (typeof value === 'string') {
    try {
      const json = JSON.parse(value) as unknown;
      const parsedJson = OrderRoutingRulesSchema.safeParse(json);
      return parsedJson.success ? withStableRuleIds(parsedJson.data) : [];
    } catch {
      return [];
    }
  }
  if (Array.isArray(value)) {
    const rules = value
      .map((item) => OrderRoutingRuleSchema.safeParse(item))
      .filter((item) => item.success)
      .map((item) => item.data);
    return withStableRuleIds(rules);
  }
  return [];
}

function withStableRuleIds(rules: OrderRoutingRule[]): OrderRoutingRule[] {
  return rules.map((rule, index) => ({
    ...rule,
    id: rule.id === 'routing-rule' ? `routing-rule-${String(index + 1)}` : rule.id,
  }));
}

function toMatchedRule(
  rule: OrderRoutingRule,
  evidence: OrderRoutingMatchedRule['evidence'],
): OrderRoutingMatchedRule {
  return {
    id: rule.id,
    name: rule.name,
    matchType: rule.matchType,
    rawFieldPath: rule.rawFieldPath,
    expectedValue: rule.expectedValue,
    targetBlingAccountId: rule.targetBlingAccountId,
    targetBlingAccountSlug: rule.targetBlingAccountSlug,
    priority: rule.priority,
    evidence,
  };
}

export function readPath(source: unknown, path: string): unknown {
  if (!path) return undefined;
  if (path.includes('[*]')) return collectValuesByPath(source, path)[0];
  return path.split('.').reduce<unknown>((current, key) => {
    if (!current || typeof current !== 'object' || Array.isArray(current)) return undefined;
    return (current as Record<string, unknown>)[key];
  }, source);
}

export function collectValuesByPath(source: unknown, path: string): unknown[] {
  if (!path) return [];
  const segments = path.split('.');
  const values = collectValuesBySegments([source], segments);
  if (values.length > 0 || path.startsWith('data.')) return values;
  const data = toRecord(source).data;
  return data ? collectValuesBySegments([data], segments) : values;
}

function collectValuesBySegments(currentValues: unknown[], segments: string[]): unknown[] {
  if (segments.length === 0) return currentValues;
  const [segment, ...rest] = segments;
  const expanded = currentValues.flatMap((value) => readSegment(value, segment));
  return collectValuesBySegments(expanded, rest);
}

function readSegment(source: unknown, segment: string): unknown[] {
  if (!source) return [];
  const arrayMatch = /^(.+)\[\*\]$/.exec(segment);
  if (arrayMatch) {
    const key = arrayMatch[1];
    const value =
      typeof source === 'object' && !Array.isArray(source)
        ? (source as Record<string, unknown>)[key]
        : undefined;
    return Array.isArray(value) ? value : [];
  }
  if (Array.isArray(source)) {
    return source.flatMap((item) => readSegment(item, segment));
  }
  if (typeof source !== 'object') return [];
  const value = (source as Record<string, unknown>)[segment];
  return value === undefined ? [] : [value];
}

export function collectCandidateValues(
  source: unknown,
  keyPattern: RegExp,
  prefix = '',
): { path: string; value: unknown }[] {
  if (!source || typeof source !== 'object') return [];
  if (Array.isArray(source)) {
    return source.flatMap((item, index) =>
      collectCandidateValues(item, keyPattern, `${prefix}[${String(index)}]`),
    );
  }
  return Object.entries(source as Record<string, unknown>).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    const own = keyPattern.test(key) && isScalar(value) ? [{ path, value }] : [];
    return [...own, ...collectCandidateValues(value, keyPattern, path)];
  });
}

function normalize(value: unknown): string {
  return safeString(value).trim().toLowerCase();
}

function safeString(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
}

function isScalar(value: unknown): boolean {
  return ['string', 'number', 'boolean'].includes(typeof value);
}

function unique(values: string[]): string[] {
  return Array.from(new Set(values));
}

function duplicatedRuleKeys(rules: OrderRoutingRule[]): string[] {
  const counts = new Map<string, number>();
  for (const rule of rules) {
    const key = ruleKey(rule);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .filter(([, count]) => count > 1)
    .map(([key]) => key);
}

function ambiguousRuleGroupsForRules(
  rules: OrderRoutingRule[],
): { key: string; targets: string[] }[] {
  const groups = new Map<string, Set<string>>();
  for (const rule of rules.filter((item) => item.isActive)) {
    const key = ruleKey(rule);
    const targetKey = rule.targetBlingAccountId ?? rule.targetBlingAccountSlug ?? 'NO_TARGET';
    const targets = groups.get(key) ?? new Set<string>();
    targets.add(targetKey);
    groups.set(key, targets);
  }
  return Array.from(groups.entries())
    .filter(([, targets]) => targets.size > 1)
    .map(([key, targets]) => ({ key, targets: Array.from(targets) }));
}

function ruleKey(rule: OrderRoutingRule): string {
  return [rule.matchType, rule.rawFieldPath ?? '', normalize(rule.expectedValue)].join(':');
}

function configuredDepositsFromRules(rules: OrderRoutingRule[]): string[] {
  return unique(
    rules
      .filter(
        (rule) =>
          rule.isActive &&
          (rule.matchType === 'ALL_ITEMS_FIELD_EQUALS' ||
            rule.matchType === 'ANY_ITEM_FIELD_EQUALS') &&
          /deposito/i.test(rule.rawFieldPath ?? ''),
      )
      .map((rule) => safeString(rule.expectedValue))
      .filter(Boolean),
  );
}

function toRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function buildRulePreviewDiagnostics(rule: OrderRoutingRule, rawPayload: unknown) {
  const expected = normalize(rule.expectedValue);
  const values = rule.rawFieldPath?.includes('[*]')
    ? collectValuesByPath(rawPayload, rule.rawFieldPath)
    : [readPath(rawPayload, rule.rawFieldPath ?? '')];
  const scalarValues = values.map(safeString).filter(Boolean);
  const distinctValues = unique(scalarValues);
  const anyMatched = distinctValues.some((value) => normalize(value) === expected);
  const allMatched =
    scalarValues.length > 0 && scalarValues.every((value) => normalize(value) === expected);
  const deposits = analyzeDepositConsistency(rawPayload);
  const warnings: string[] = [];
  const isDepositRule =
    (rule.matchType === 'ALL_ITEMS_FIELD_EQUALS' || rule.matchType === 'ANY_ITEM_FIELD_EQUALS') &&
    /deposito/i.test(rule.rawFieldPath ?? '');
  const previewDepositId = isDepositRule ? safeString(rule.expectedValue) : undefined;
  const officialInitialDeposit = previewDepositId
    ? OFFICIAL_INITIAL_DEPOSIT_IDS.some((depositId) => depositId === previewDepositId)
    : undefined;
  if (deposits.status === 'MIXED') warnings.push('MIXED_DEPOSIT_ROUTING');
  if (isDepositRule && officialInitialDeposit === false) {
    warnings.push('DEPOSIT_NOT_IN_OFFICIAL_INITIAL_ROUTES');
  }
  if (rule.matchType === 'ANY_ITEM_FIELD_EQUALS' && isDepositRule) {
    warnings.push('ANY_ITEM_FIELD_EQUALS_NOT_RECOMMENDED_FOR_REAL_ROUTING');
  }
  return {
    extractedValuesPreview: distinctValues.slice(0, 20),
    distinctValues,
    allMatched,
    anyMatched,
    detectedDepositoIds: deposits.distinctDepositoIds,
    detectedDepositoNomes: deposits.distinctDepositoNomes,
    previewDepositId,
    officialInitialDeposit,
    productionRoutingRecommendation:
      officialInitialDeposit === false ? 'NOT_RECOMMENDED_FOR_PRODUCTION_ROUTING' : undefined,
    itemCount: deposits.itemCount,
    warnings,
  };
}

function toTargetAccountReferenceDto(target: {
  ruleId?: string;
  ruleName?: string;
  targetBlingAccountId?: string;
  targetBlingAccountSlug?: string;
  targetExists: boolean;
  targetActive: boolean;
  hasBlingClientId: boolean;
  hasBlingClientSecret: boolean;
  hasBlingRefreshToken: boolean;
}) {
  return {
    ruleId: target.ruleId,
    ruleName: target.ruleName,
    targetBlingAccountId: target.targetBlingAccountId,
    targetBlingAccountSlug: target.targetBlingAccountSlug,
    targetExists: target.targetExists,
    targetActive: target.targetActive,
    hasBlingClientId: target.hasBlingClientId,
    hasBlingClientSecret: target.hasBlingClientSecret,
    hasBlingRefreshToken: target.hasBlingRefreshToken,
  };
}

function analyzeDepositConsistency(rawPayload: unknown): {
  itemCount: number;
  distinctDepositoIds: string[];
  distinctDepositoNomes: string[];
  status: 'CONSISTENT' | 'MIXED' | 'UNKNOWN';
} {
  const itemArrays = collectArraysByKey(rawPayload, /pedidoItem|itens|items/i);
  const items = itemArrays
    .flatMap((array) => array)
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object');
  const ids = unique(items.map((item) => safeString(item.deposito)).filter(Boolean));
  const names = unique(items.map((item) => safeString(item.depositoNome)).filter(Boolean));
  return {
    itemCount: items.length,
    distinctDepositoIds: ids,
    distinctDepositoNomes: names,
    status: ids.length === 0 ? 'UNKNOWN' : ids.length === 1 ? 'CONSISTENT' : 'MIXED',
  };
}

function collectArraysByKey(source: unknown, keyPattern: RegExp): unknown[][] {
  if (!source || typeof source !== 'object') return [];
  if (Array.isArray(source)) return source.flatMap((item) => collectArraysByKey(item, keyPattern));
  return Object.entries(source as Record<string, unknown>).flatMap(([key, value]) => {
    const own = keyPattern.test(key) && Array.isArray(value) ? [value] : [];
    return [...own, ...collectArraysByKey(value, keyPattern)];
  });
}
