import { z } from 'zod';
import { USER_ROLES } from '../types/auth.js';

const jobSeekerDetailsSchema = z
  .object({
    professionalField: z.string().trim().max(150).optional(),
    currentTitle: z.string().trim().max(150).optional(),
    yearsOfExperience: z.string().trim().max(60).optional(),
    location: z.string().trim().max(150).optional(),
  })
  .optional();

const employerDetailsSchema = z.object({
  organizationName: z.string().trim().min(2, 'Organization name is required.').max(200),
  organizationType: z.string().trim().max(120).optional(),
  organizationLocation: z.string().trim().max(150).optional(),
  recruiterTitle: z.string().trim().max(150).optional(),
});

export const accountIdentitySchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(150, 'Full name is too long.'),
  email: z
    .string()
    .trim()
    .email('Please enter a valid email address.')
    .max(254, 'Email address is too long.'),
});

const registrationFields = z.object({
  role: z.enum([USER_ROLES.JOB_SEEKER, USER_ROLES.EMPLOYER], {
    errorMap: () => ({
      message: 'Account type must be either JOB_SEEKER or EMPLOYER.',
    }),
  }),
  ...accountIdentitySchema.shape,
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters long.')
    .max(128, 'Password is too long.'),
  confirmPassword: z.string().min(1, 'Please confirm your password.'),
  jobSeeker: jobSeekerDetailsSchema,
  employer: employerDetailsSchema.optional(),
});

function validateRegistration(data: z.infer<typeof registrationFields>, context: z.RefinementCtx) {
  if (data.password !== data.confirmPassword) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['confirmPassword'],
      message: 'Passwords do not match.',
    });
  }
  if (data.role === USER_ROLES.EMPLOYER && !data.employer?.organizationName) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['employer', 'organizationName'],
      message: 'Organization name is required for Employer registration.',
    });
  }
}

export const registerSchema = z.object({
  body: registrationFields.superRefine(validateRegistration),
});

export const adminRegisterSchema = z.object({
  body: registrationFields.extend({
    employer: employerDetailsSchema.extend({
      organizationDescription: z.string().trim().max(1000, 'Organization description is too long.').optional(),
    }).optional(),
  }).superRefine(validateRegistration),
});

export const loginSchema = z.object({
  body: z.object({
    email: z
      .string()
      .trim()
      .email('Please enter a valid email address.')
      .max(254),
    password: z.string().min(1, 'Password is required.').max(128),
    rememberMe: z.boolean().optional().default(false),
  }),
});

export const googleAuthSchema = z.object({
  body: z.object({
    credential: z.string().trim().min(1, 'Google credential is required.'),
    intent: z.enum(['login', 'signup']).optional().default('login'),
    role: z
      .enum([USER_ROLES.JOB_SEEKER, USER_ROLES.EMPLOYER], {
        errorMap: () => ({
          message: 'Account type must be either JOB_SEEKER or EMPLOYER.',
        }),
      })
      .optional(),
    rememberMe: z.boolean().optional().default(true),
  }),
});

export const googleOnboardingSchema = z.object({
  body: z
    .object({
      role: z.enum([USER_ROLES.JOB_SEEKER, USER_ROLES.EMPLOYER], {
        errorMap: () => ({
          message: 'Account type must be either JOB_SEEKER or EMPLOYER.',
        }),
      }),
      jobSeeker: jobSeekerDetailsSchema,
      employer: employerDetailsSchema.optional(),
    })
    .superRefine((data, context) => {
      if (data.role === USER_ROLES.EMPLOYER && !data.employer?.organizationName) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['employer', 'organizationName'],
          message: 'Organization name is required for Employer onboarding.',
        });
      }
    }),
});

export const changePasswordSchema = z.object({
  body: z
    .object({
      currentPassword: z
        .string()
        .min(1, 'Current password is required.')
        .max(128),
      newPassword: z
        .string()
        .min(8, 'New password must be at least 8 characters long.')
        .max(128, 'New password is too long.'),
      confirmNewPassword: z
        .string()
        .min(1, 'Please confirm your new password.'),
    })
    .refine((data) => data.newPassword === data.confirmNewPassword, {
      path: ['confirmNewPassword'],
      message: 'New passwords do not match.',
    }),
});

export const deleteAccountSchema = z.object({
  body: z.object({
    confirmation: z.literal('DELETE', {
      errorMap: () => ({
        message: 'Type DELETE to confirm permanent account deletion.',
      }),
    }),
    currentPassword: z.string().max(128).optional().default(''),
  }),
});

export const forgotPasswordSchema = z.object({
  body: z.object({
    email: z
      .string()
      .trim()
      .email('Please enter a valid email address.')
      .max(254, 'Email address is too long.'),
  }),
});

export const verifyResetTokenSchema = z.object({
  query: z.object({
    token: z
      .string()
      .trim()
      .min(16, 'Reset token is invalid.')
      .max(256, 'Reset token is invalid.'),
  }),
});

export const resetPasswordSchema = z.object({
  body: z
    .object({
      token: z
        .string()
        .trim()
        .min(16, 'Reset token is invalid.')
        .max(256, 'Reset token is invalid.'),
      newPassword: z
        .string()
        .min(8, 'New password must be at least 8 characters long.')
        .max(128, 'New password is too long.'),
      confirmNewPassword: z
        .string()
        .min(1, 'Please confirm your new password.'),
    })
    .refine((data) => data.newPassword === data.confirmNewPassword, {
      path: ['confirmNewPassword'],
      message: 'New passwords do not match.',
    }),
});

export type RegisterInput = z.infer<typeof registerSchema>['body'];
export type AdminRegisterInput = z.infer<typeof adminRegisterSchema>['body'];
export type LoginInput = z.infer<typeof loginSchema>['body'];
export type GoogleAuthInput = z.infer<typeof googleAuthSchema>['body'];
export type GoogleOnboardingInput = z.infer<typeof googleOnboardingSchema>['body'];
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>['body'];
export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>['body'];
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>['body'];
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>['body'];
