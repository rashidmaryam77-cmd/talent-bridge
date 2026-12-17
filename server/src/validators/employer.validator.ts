import { z } from 'zod';

const requirementItemSchema = z.object({
  id: z.string().trim().max(80).optional(),
  text: z.string().trim().min(1).max(300),
  priority: z.enum(['mandatory', 'preferred']).default('mandatory'),
});

const extractedRequirementsSchema = z.object({
  education: z.array(requirementItemSchema).max(20).default([]),
  experience: z.array(requirementItemSchema).max(20).default([]),
  skills: z.array(requirementItemSchema).max(40).default([]),
  certifications: z.array(requirementItemSchema).max(20).default([]),
  responsibilities: z.array(z.string().trim().min(1).max(400)).max(30).default([]),
  otherQualifications: z.array(requirementItemSchema).max(20).default([]),
});

export const updateOrganizationSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, 'Organization name is required.').max(200),
    type: z.string().trim().max(150).optional().default(''),
    location: z.string().trim().max(150).optional().default(''),
    accreditation: z.string().trim().max(300).optional().default(''),
    primaryRecruiter: z.string().trim().max(150).optional().default(''),
    contactEmail: z
      .string()
      .trim()
      .email('Please enter a valid contact email.')
      .max(254),
    departments: z.array(z.string().trim().min(1).max(120)).max(25).default([]),
    summary: z.string().trim().max(1000).optional().default(''),
  }),
});

export const extractVacancySchema = z.object({
  body: z.object({
    title: z.string().trim().min(2).max(200),
    professionalField: z.string().trim().max(150).optional().default(''),
    experienceLevel: z.string().trim().max(100).optional().default(''),
    description: z
      .string()
      .trim()
      .min(20, 'Please enter a job description of at least 20 characters.')
      .max(12000),
  }),
});

const vacancyBodySchema = z
  .object({
    title: z.string().trim().min(2, 'Vacancy title is required.').max(200),
    department: z.string().trim().max(150).optional().default(''),
    professionalField: z
      .string()
      .trim()
      .min(1, 'Professional field is required.')
      .max(150),
    location: z.string().trim().min(1, 'Location is required.').max(150),
    employmentType: z.string().trim().min(1).max(80).default('Full-time'),
    openings: z.coerce.number().int().min(1).max(500).optional().default(1),
    salaryRange: z.string().trim().max(120).optional(),
    experienceLevel: z.string().trim().max(100).optional().default('Mid Level (2–4 yrs)'),
    applicationDeadline: z.string().trim().max(40).optional(),
    description: z.string().trim().min(10, 'Description is required.').max(12000),
    mode: z.enum(['draft', 'publish']).default('publish'),
    requirements: extractedRequirementsSchema.optional(),
  })
  .superRefine((data, ctx) => {
    if (data.mode !== 'publish') return;
    const reqs = data.requirements;
    const allItems = reqs
      ? [
          ...reqs.education,
          ...reqs.experience,
          ...reqs.skills,
          ...reqs.certifications,
          ...reqs.otherQualifications,
        ]
      : [];
    const hasMandatory = allItems.some((item) => item.priority === 'mandatory');
    if (!hasMandatory) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['requirements'],
        message:
          'At least one mandatory requirement must be confirmed before publishing a vacancy.',
      });
    }
  });

export const createVacancySchema = z.object({
  body: vacancyBodySchema,
});

export const updateVacancySchema = z.object({
  params: z.object({
    id: z.string().trim().min(1).max(80),
  }),
  body: vacancyBodySchema,
});

export const updateVacancyStatusSchema = z.object({
  params: z.object({
    id: z.string().trim().min(1).max(80),
  }),
  body: z.object({
    status: z.enum(['Active', 'Closing Soon', 'Draft', 'Closed']),
  }),
});

export const updateApplicationStatusSchema = z.object({
  params: z.object({
    id: z.string().trim().min(1).max(80),
  }),
  body: z.object({
    status: z.enum([
      'Submitted',
      'Under Review',
      'Shortlisted',
      'Interview Scheduled',
      'Offer Extended',
      'Hired',
      'Rejected',
    ]),
  }),
});

export const scheduleInterviewSchema = z.object({
  params: z.object({
    id: z.string().trim().min(1).max(80),
  }),
  body: z.object({
    scheduledAt: z.string().trim().min(4).max(60),
    meetingLink: z.string().trim().max(500).optional().default(''),
    notes: z.string().trim().max(1000).optional().default(''),
  }),
});

export type UpdateOrganizationInput = z.infer<typeof updateOrganizationSchema>['body'];
export type ExtractVacancyInput = z.infer<typeof extractVacancySchema>['body'];
export type CreateVacancyInput = z.infer<typeof createVacancySchema>['body'];
export type UpdateVacancyInput = z.infer<typeof updateVacancySchema>['body'];
export type UpdateVacancyStatusInput = z.infer<typeof updateVacancyStatusSchema>['body'];
export type UpdateApplicationStatusInput = z.infer<
  typeof updateApplicationStatusSchema
>['body'];
export type ScheduleInterviewInput = z.infer<typeof scheduleInterviewSchema>['body'];
