import { z } from 'zod';

export const BlingTokenResponseSchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
  expires_in: z.number().int().positive(),
  token_type: z.string().min(1).optional().default('Bearer'),
  scope: z.string().optional(),
});

export const BlingOAuthCallbackQuerySchema = z
  .object({
    code: z.string().min(1).optional(),
    state: z.string().min(1).optional(),
    error: z.string().min(1).optional(),
    error_description: z.string().optional(),
  })
  .superRefine((value, context) => {
    if (!value.error && !value.code) {
      context.addIssue({ code: 'custom', path: ['code'], message: 'code is required' });
    }
    if (!value.error && !value.state) {
      context.addIssue({ code: 'custom', path: ['state'], message: 'state is required' });
    }
  });

export type BlingTokenResponse = z.infer<typeof BlingTokenResponseSchema>;
export type BlingOAuthCallbackQuery = z.infer<typeof BlingOAuthCallbackQuerySchema>;
