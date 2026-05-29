import { z } from 'zod';
import { assertNoSensitiveJobPayload } from '../../../jobs/utils/catalog-job-security';
import { REAL_MAGAZORD_WRITE_CONFIRMATION_PHRASE } from './magazord-homologation.types';

const nonEmptyString = z.string().trim().min(1);

function safeObjectSchema<T extends z.ZodType>(schema: T): T {
  return schema.superRefine((value, context) => {
    try {
      assertNoSensitiveJobPayload(value);
    } catch (error) {
      context.addIssue({
        code: 'custom',
        message: error instanceof Error ? error.message : 'Sensitive homologation payload',
      });
    }
  });
}

export const MagazordRealWriteConfirmationSchema = safeObjectSchema(
  z
    .object({
      confirmRealMagazordWrite: z.literal(true),
      confirmationPhrase: z.literal(REAL_MAGAZORD_WRITE_CONFIRMATION_PHRASE),
      sku: nonEmptyString,
      force: z.boolean().optional().default(false),
    })
    .loose(),
);

export const MagazordHomologationDryRunSchema = safeObjectSchema(
  z
    .object({
      includeVariations: z.boolean().optional().default(true),
      includeImages: z.boolean().optional().default(true),
      includePrice: z.boolean().optional().default(true),
      includeStock: z.boolean().optional().default(true),
    })
    .loose(),
);

export type MagazordRealWriteConfirmation = z.infer<typeof MagazordRealWriteConfirmationSchema>;
export type MagazordHomologationDryRunInput = z.infer<typeof MagazordHomologationDryRunSchema>;
