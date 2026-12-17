import { z } from 'zod';

export const createApplicationSchema = z.object({
  body: z.object({
    vacancyId: z
      .union([z.string().trim().min(1), z.number().int().positive()])
      .transform((val) => String(val)),
  }),
});

export const applicationIdParamSchema = z.object({
  params: z.object({
    id: z.string().trim().min(1, 'Application ID is required.').max(80),
  }),
});

export type CreateApplicationInput = z.infer<typeof createApplicationSchema>['body'];
