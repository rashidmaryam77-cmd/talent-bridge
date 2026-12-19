import { z } from 'zod';

export const notificationIdParamSchema = z.object({
  params: z.object({
    id: z.string().trim().min(1).max(80),
  }),
});

export const updateNotificationPreferencesSchema = z.object({
  body: z.object({
    applicationStatusUpdates: z.boolean().optional(),
    newJobRecommendations: z.boolean().optional(),
    relevantJobAlerts: z.boolean().optional(),
    accountSecurityAlerts: z.boolean().optional(),
  }),
});

export type UpdateNotificationPreferencesInput = z.infer<
  typeof updateNotificationPreferencesSchema
>['body'];
