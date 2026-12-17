import { z } from 'zod';
import { accountIdentitySchema, adminRegisterSchema } from './auth.validator.js';

export const createAdminUserSchema = adminRegisterSchema;

export const listAuditEventsSchema = z.object({
  query: z.object({
    limit: z.string().regex(/^\d{1,2}$/, 'Use a page size from 1 to 50.')
      .transform(Number).pipe(z.number().int().min(1).max(50)).default('25'),
    before: z.string().regex(/^[1-9]\d{0,9}$/, 'Invalid audit cursor.')
      .transform(Number).pipe(z.number().int().max(2147483647)).optional(),
    q: z.string().trim().max(100, 'Audit search is too long.').optional(),
  }).strict(),
});

export type AuditEventsQuery = z.output<typeof listAuditEventsSchema>['query'];

export const updateAdminUserSchema = z.object({
  params: z.object({
    id: z.string().trim().min(1).max(80),
  }),
  body: accountIdentitySchema.strict(),
});

export type UpdateAdminUserInput = z.infer<typeof updateAdminUserSchema>['body'];

export const updateAdminUserStatusSchema = z.object({
  params: z.object({
    id: z.string().trim().min(1).max(80),
  }),
  body: z.object({
    status: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']),
  }),
});

export const updateAdminUserRoleSchema = z.object({
  params: z.object({
    id: z.string().trim().min(1).max(80),
  }),
  body: z.object({
    role: z.enum(['JOB_SEEKER', 'EMPLOYER', 'ADMIN']),
  }),
});

const organizationIdParams = z.object({
  id: z.string().trim().regex(/^(?:org-)?[1-9]\d{0,9}$/i, 'Invalid organization identifier.'),
});

export const updateAdminOrganizationSchema = z.object({
  params: organizationIdParams,
  body: z.object({
    name: z.string({ required_error: 'Organization name is required.' })
      .trim()
      .min(2, 'Organization name must be at least 2 characters.')
      .max(200, 'Organization name is too long.'),
    type: z.string().trim().max(150, 'Organization type is too long.').optional(),
    location: z.string().trim().max(150, 'Organization location is too long.').optional(),
    description: z.string().trim().max(1000, 'Organization description is too long.').optional(),
  }).strict('Submit only the organization name, type, location, and description.'),
});

export const deactivateAdminOrganizationSchema = z.object({
  params: organizationIdParams,
  body: z.object({
    status: z.literal('INACTIVE', {
      errorMap: () => ({ message: 'Organization status must be INACTIVE.' }),
    }),
  }).strict('Submit only the organization status.'),
});

const fieldIdParams = z.object({
  id: z.string().trim().regex(/^(?:field-)?[1-9]\d{0,9}$/i, 'Invalid professional field identifier.'),
});

const professionalFieldBody = z.object({
  name: z.string({ required_error: 'Field name is required.' }).trim()
    .min(2, 'Field name must be at least 2 characters.').max(150, 'Field name is too long.'),
  description: z.string().trim().max(500, 'Field description is too long.').optional(),
  configuredRules: z.string().max(1000, 'Configured rules are too long.').optional(),
}).strict('Submit only the field name, description, and configured rules.');

export const createProfessionalFieldSchema = z.object({ body: professionalFieldBody });
export const updateProfessionalFieldSchema = z.object({
  params: fieldIdParams,
  body: professionalFieldBody,
});

export const deactivateProfessionalFieldSchema = z.object({
  params: fieldIdParams,
  body: z.object({
    status: z.literal('INACTIVE', {
      errorMap: () => ({ message: 'Professional field status must be INACTIVE.' }),
    }),
  }).strict('Submit only the professional field status.'),
});

export type UpdateAdminUserStatusInput = z.infer<
  typeof updateAdminUserStatusSchema
>['body'];
export type UpdateAdminUserRoleInput = z.infer<
  typeof updateAdminUserRoleSchema
>['body'];
export type UpdateAdminOrganizationInput = z.infer<
  typeof updateAdminOrganizationSchema
>['body'];
export type CreateProfessionalFieldInput = z.infer<
  typeof createProfessionalFieldSchema
>['body'];
export type UpdateProfessionalFieldInput = z.infer<
  typeof updateProfessionalFieldSchema
>['body'];
