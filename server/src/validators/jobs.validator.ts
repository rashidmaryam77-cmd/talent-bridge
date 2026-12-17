import { z } from 'zod';

export const vacancyIdParamSchema = z.object({
  params: z.object({
    id: z.string().trim().min(1, 'Vacancy ID is required.').max(80),
  }),
});
