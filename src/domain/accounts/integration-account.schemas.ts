import { z } from 'zod';

const nonEmptyOptionalString = z.string().trim().min(1).optional();
const slugSchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .optional();

export const MagazordAuthStrategySchema = z.enum([
  'BEARER_TOKEN',
  'X_API_KEY',
  'BASIC_AUTH',
  'TOKEN_SECRET',
  'CUSTOM_HEADERS',
  'QUERY_TOKEN',
]);

export const CreateIntegrationAccountSchema = z.object({
  name: z.string().trim().min(1),
  slug: slugSchema,
  active: z.boolean().optional(),
  blingClientId: nonEmptyOptionalString,
  blingClientSecret: nonEmptyOptionalString,
  blingAccessToken: nonEmptyOptionalString,
  blingRefreshToken: nonEmptyOptionalString,
  blingTokenExpiresAt: z.coerce.date().optional(),
  magazordBaseUrl: z.url().optional(),
  magazordApiToken: nonEmptyOptionalString,
  magazordApiSecret: nonEmptyOptionalString,
  magazordAuthStrategy: MagazordAuthStrategySchema.optional(),
  settings: z.record(z.string(), z.unknown()).optional(),
});

export const UpdateIntegrationAccountSchema = CreateIntegrationAccountSchema.partial().extend({
  name: z.string().trim().min(1).optional(),
});

export type CreateIntegrationAccountInput = z.infer<typeof CreateIntegrationAccountSchema>;
export type UpdateIntegrationAccountInput = z.infer<typeof UpdateIntegrationAccountSchema>;
