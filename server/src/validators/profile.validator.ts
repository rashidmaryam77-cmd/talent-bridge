import { z } from 'zod';

const educationEntrySchema = z.object({
  id: z.string().trim().max(80).optional(),
  degree: z
    .string()
    .trim()
    .min(1, 'Degree or qualification is required.')
    .max(200),
  institution: z
    .string()
    .trim()
    .min(1, 'Institution name is required.')
    .max(200),
  fieldOfStudy: z.string().trim().max(200).optional().default(''),
  graduationYear: z.string().trim().max(20).optional().default(''),
});

const experienceEntrySchema = z.object({
  id: z.string().trim().max(80).optional(),
  jobTitle: z.string().trim().min(1, 'Job title is required.').max(200),
  organization: z
    .string()
    .trim()
    .min(1, 'Organization name is required.')
    .max(200),
  startDate: z.string().trim().max(30).optional().default(''),
  endDate: z.string().trim().max(30).optional().default(''),
  isCurrent: z.boolean().optional().default(false),
  responsibilities: z.string().trim().max(4000).optional().default(''),
});

const certificationEntrySchema = z.object({
  id: z.string().trim().max(80).optional(),
  name: z.string().trim().min(1, 'Certification name is required.').max(200),
  issuingOrganization: z.string().trim().max(200).optional().default(''),
  issueDate: z.string().trim().max(30).optional().default(''),
});

export const jobSeekerProfileBodySchema = z.object({
  isDiscoverable: z.boolean().optional(),
  personal: z.object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters.')
      .max(150),
    email: z
      .string()
      .trim()
      .email('Please provide a valid email address.')
      .max(254),
    phone: z.string().trim().max(40).optional().default(''),
    location: z.string().trim().max(150).optional().default(''),
    headline: z.string().trim().max(400).optional().default(''),
    avatarDataUrl: z
      .string()
      .max(3_000_000, 'Profile image payload is too large.')
      .nullable()
      .optional()
      .default(null),
  }),
  professional: z.object({
    currentJobTitle: z.string().trim().max(150).optional().default(''),
    professionalField: z.string().trim().max(150).optional().default(''),
    yearsOfExperience: z.string().trim().max(40).optional().default(''),
    employmentStatus: z.string().trim().max(120).optional().default(''),
    preferredJobType: z.string().trim().max(80).optional().default('Full-time'),
  }),
  education: z.array(educationEntrySchema).max(30).default([]),
  experience: z.array(experienceEntrySchema).max(40).default([]),
  skills: z.array(z.string().trim().min(1).max(100)).max(60).default([]),
  certifications: z.array(certificationEntrySchema).max(30).default([]),
  preferences: z.object({
    preferredLocation: z.string().trim().max(150).optional().default(''),
    preferredField: z.string().trim().max(150).optional().default(''),
    preferredEmploymentType: z
      .string()
      .trim()
      .max(80)
      .optional()
      .default('Full-time'),
    expectedSalary: z.string().trim().max(120).optional().default(''),
  }),
});

export const updateDiscoverabilitySchema = z.object({
  body: z.object({ isDiscoverable: z.boolean() }),
});

export const updateProfileSchema = z.object({
  body: jobSeekerProfileBodySchema,
});

export type UpdateProfileInput = z.infer<typeof jobSeekerProfileBodySchema>;
