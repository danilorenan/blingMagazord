import { z } from 'zod';

export const MagazordAuthStrategySchema = z.enum([
  'BEARER_TOKEN',
  'X_API_KEY',
  'BASIC_AUTH',
  'TOKEN_SECRET',
  'CUSTOM_HEADERS',
  'QUERY_TOKEN',
]);

export const MagazordBaseUrlSchema = z.url().superRefine((value, context) => {
  const url = new URL(value);

  if (url.username || url.password) {
    context.addIssue({
      code: 'custom',
      message: 'baseUrl must not contain embedded credentials',
    });
  }
});

export const MagazordCredentialsSchema = z
  .object({
    accountId: z.string().min(1),
    baseUrl: MagazordBaseUrlSchema,
    apiToken: z.string().trim().min(1),
    apiSecret: z.string().trim().min(1).optional(),
    authStrategy: MagazordAuthStrategySchema.default('BEARER_TOKEN'),
    active: z.boolean().default(true),
  })
  .superRefine((value, context) => {
    if (
      ['BASIC_AUTH', 'TOKEN_SECRET'].includes(value.authStrategy) &&
      value.apiSecret === undefined
    ) {
      context.addIssue({
        code: 'custom',
        path: ['apiSecret'],
        message: 'apiSecret is required for this auth strategy',
      });
    }
  });

export const MagazordAuthStatusSchema = z.object({
  accountId: z.string().min(1),
  hasBaseUrl: z.boolean(),
  hasApiToken: z.boolean(),
  hasApiSecret: z.boolean(),
  authStrategy: MagazordAuthStrategySchema,
  readyForMagazordApi: z.boolean(),
  missing: z.array(z.string()),
  warnings: z.array(z.string()),
});

export const MagazordConnectionTestResultSchema = z.object({
  accountId: z.string().min(1),
  ok: z.boolean(),
  providerName: z.literal('MAGAZORD'),
  status: z.number().int().positive().optional(),
  durationMs: z.number().nonnegative(),
  testedPath: z.string().min(1),
});

export type MagazordCredentialsSchemaValue = z.infer<typeof MagazordCredentialsSchema>;
