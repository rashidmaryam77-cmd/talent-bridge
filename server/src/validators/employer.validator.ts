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
    contactPhone: z.string().trim().max(40).optional(),
    website: z.string().trim().max(250).optional(),
    industry: z.string().trim().max(150).optional(),
    organizationSize: z.string().trim().max(80).optional(),
    departments: z.array(z.string().trim().min(1).max(120)).max(25).default([]),
    summary: z.string().trim().max(2000).optional().default(''),
  }),
});

export const updateEmployerSettingsSchema = z.object({
  body: z.object({
    organization: z
      .object({
        name: z.string().trim().min(2, 'Organization name must be at least 2 characters.').max(200),
        contactEmail: z
          .string()
          .trim()
          .email('Please enter a valid organization email address.')
          .max(254),
        primaryRecruiter: z.string().trim().min(2, 'Contact person name is required.').max(150),
        contactPhone: z.string().trim().max(40).optional().default(''),
        website: z
          .string()
          .trim()
          .max(250)
          .refine(
            (val) =>
              val === '' ||
              /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(val) ||
              /^[a-z0-9.-]+\.[a-z]{2,}(\/\S*)?$/i.test(val),
            'Please enter a valid website URL (e.g., https://example.com).'
          )
          .optional()
          .default(''),
        location: z.string().trim().max(150).optional().default(''),
        industry: z.string().trim().max(150).optional().default(''),
        organizationSize: z.string().trim().max(80).optional().default(''),
        summary: z.string().trim().max(2000).optional().default(''),
      })
      .optional(),
    recruitmentPreferences: z
      .object({
        preferredExperienceLevel: z.string().trim().max(100).optional().default(''),
        preferredQualifications: z.array(z.string().trim().min(1).max(150)).max(20).optional().default([]),
        preferredSkills: z.array(z.string().trim().min(1).max(100)).max(40).optional().default([]),
        preferredEmploymentTypes: z.array(z.string().trim().min(1).max(60)).max(10).optional().default([]),
        preferredWorkArrangements: z.array(z.string().trim().min(1).max(60)).max(10).optional().default([]),
        preferredHiringLocations: z.array(z.string().trim().min(1).max(120)).max(20).optional().default([]),
      })
      .optional(),
    notificationPreferences: z
      .object({
        newApplicantAlerts: z.boolean().optional(),
        newCandidateRecommendations: z.boolean().optional(),
        applicationStatusUpdates: z.boolean().optional(),
        interviewUpdates: z.boolean().optional(),
        emailNotifications: z.boolean().optional(),
      })
      .optional(),
    privacySettings: z
      .object({
        profileVisibility: z.enum(['public', 'applicants_only', 'private']).optional(),
        showRecruiterContact: z.boolean().optional(),
      })
      .optional(),
  }),
});

export const extractVacancySchema = z.object({
  body: z
    .object({
      title: z.string().trim().max(200).optional().default(''),
      professionalField: z.string().trim().max(150).optional().default(''),
      experienceLevel: z.string().trim().max(100).optional().default(''),
      description: z.string().trim().max(12000).optional().default(''),
      fileName: z.string().trim().max(255).optional(),
      fileSizeBytes: z.coerce.number().int().min(0).max(5 * 1024 * 1024).optional(),
      fileContentBase64: z.string().max(7_500_000).optional(),
    })
    .superRefine((data, ctx) => {
      const hasFile = Boolean(data.fileContentBase64 && data.fileContentBase64.trim());
      if (hasFile) {
        if (!data.fileName || !data.fileName.toLowerCase().endsWith('.pdf')) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['fileName'],
            message: 'Please upload a valid PDF (.pdf) file.',
          });
        }
        return;
      }

      if (!data.title || data.title.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['title'],
          message: 'Job title is required when extracting from text.',
        });
      }
      if (!data.description || data.description.length < 20) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['description'],
          message: 'Please enter a job description of at least 20 characters.',
        });
      }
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
export type UpdateEmployerSettingsInput = z.infer<typeof updateEmployerSettingsSchema>['body'];
export type ExtractVacancyInput = z.infer<typeof extractVacancySchema>['body'];
export type CreateVacancyInput = z.infer<typeof createVacancySchema>['body'];
export type UpdateVacancyInput = z.infer<typeof updateVacancySchema>['body'];
export type UpdateVacancyStatusInput = z.infer<typeof updateVacancyStatusSchema>['body'];
export type UpdateApplicationStatusInput = z.infer<
  typeof updateApplicationStatusSchema
>['body'];
export type ScheduleInterviewInput = z.infer<typeof scheduleInterviewSchema>['body'];
