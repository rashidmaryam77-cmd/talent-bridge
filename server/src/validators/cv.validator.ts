import { z } from 'zod';
import { jobSeekerProfileBodySchema } from './profile.validator.js';

const MAX_CV_SIZE_BYTES = 5 * 1024 * 1024;

export const uploadCvSchema = z.object({
  body: z.object({
    fileName: z
      .string()
      .trim()
      .min(1, 'CV file name is required.')
      .max(255, 'CV file name is too long.'),
    fileFormat: z.enum(['PDF', 'DOCX'], {
      errorMap: () => ({
        message: 'Only PDF and DOCX CV formats are supported.',
      }),
    }),
    fileSizeBytes: z
      .number()
      .int()
      .positive('CV file cannot be empty.')
      .max(MAX_CV_SIZE_BYTES, 'CV file size exceeds the 5 MB limit.'),
    fileContentBase64: z
      .string()
      .max(8_000_000, 'Encoded CV payload exceeds allowed limit.')
      .optional(),
    isSamplePrototypeFile: z.boolean().optional().default(false),
    extractionMode: z.enum(['local', 'gemini']).optional().default('local'),
    geminiConsent: z.boolean().optional().default(false),
  }),
});

export const confirmCvSchema = z.object({
  body: z.object({
    profile: jobSeekerProfileBodySchema,
    summary: z.object({
      fileName: z.string().trim().min(1).max(255),
      fileSizeBytes: z.number().int().positive().max(MAX_CV_SIZE_BYTES),
      fileFormat: z.enum(['PDF', 'DOCX']),
      manuallyEditedCount: z.number().int().min(0).max(500).default(0),
    }),
  }),
});

export type UploadCvInput = z.infer<typeof uploadCvSchema>['body'];
export type ConfirmCvInput = z.infer<typeof confirmCvSchema>['body'];
