import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import {
  USER_ROLES,
  type SafeUserResponse,
  type UserRole,
} from '../types/auth.js';
import { AppError } from '../utils/appError.js';
import { formatOrganizationDisplayDescription } from '../utils/organizationMetadata.js';
import {
  formatProfileDisplaySummary,
  serializeProfileSummaryMetadata,
} from '../utils/profileMetadata.js';
import type {
  ChangePasswordInput,
  DeleteAccountInput,
  ForgotPasswordInput,
  GoogleAuthInput,
  GoogleOnboardingInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
} from '../validators/auth.validator.js';
import { deleteStoredCvFileIfPresent } from './cv.service.js';
import {
  assertSmtpConfigured,
  sendGoogleOnlyAccountNoticeEmail,
  sendPasswordResetEmail,
} from './email.service.js';
import { resolveProfessionalField } from './professionalFields.service.js';

const BCRYPT_SALT_ROUNDS = 12;
const PASSWORD_RESET_EXPIRY_MINUTES = 30;
const PASSWORD_RESET_EXPIRY_MS = PASSWORD_RESET_EXPIRY_MINUTES * 60 * 1000;
const GOOGLE_OAUTH_UNUSABLE_PASSWORD_PREFIX = '!google-oauth:';
const googleOAuthClient = new OAuth2Client();

const ROLE_METADATA: Record<
  UserRole,
  { roleLabel: string; targetDashboardFile: string; targetRoute: string }
> = {
  JOB_SEEKER: {
    roleLabel: 'Job Seeker',
    targetDashboardFile: 'JobSeekerDashboard.tsx',
    targetRoute: '#/dashboard/job-seeker',
  },
  EMPLOYER: {
    roleLabel: 'Employer',
    targetDashboardFile: 'EmployerDashboard.tsx',
    targetRoute: '#/dashboard/employer',
  },
  ADMIN: {
    roleLabel: 'Administrator',
    targetDashboardFile: 'AdminDashboard.tsx',
    targetRoute: '#/dashboard/admin',
  },
};

export function normalizeRole(rawRole: string): UserRole {
  const upper = rawRole.trim().toUpperCase();
  if (upper === 'JOB_SEEKER' || upper === 'EMPLOYER' || upper === 'ADMIN') {
    return upper;
  }
  return USER_ROLES.JOB_SEEKER;
}

export function isAccountActive(status: string): boolean {
  return status.trim().toUpperCase() === 'ACTIVE';
}

export async function buildSafeUser(userId: number): Promise<SafeUserResponse | null> {
  const user = await prisma.users.findUnique({
    where: { user_id: userId },
    include: {
      job_seeker_profiles: true,
      organizations: {
        take: 1,
        orderBy: { organization_id: 'asc' },
      },
    },
  });

  if (!user) return null;

  const role = normalizeRole(user.role);
  const meta = ROLE_METADATA[role];

  let organizationOrField = 'TalentBridge AI';
  if (role === USER_ROLES.JOB_SEEKER) {
    const profile = user.job_seeker_profiles;
    if (profile) {
      const summary = formatProfileDisplaySummary(profile.professional_summary);
      const loc = profile.location?.trim();
      if (summary && loc) {
        organizationOrField = `${summary} • ${loc}`;
      } else {
        organizationOrField = summary || loc || 'Job Seeker Profile';
      }
    } else {
      organizationOrField = 'Job Seeker Profile';
    }
  } else if (role === USER_ROLES.EMPLOYER) {
    const org = user.organizations[0];
    if (org) {
      const displayDesc = formatOrganizationDisplayDescription(org.description);
      const parts = [org.organization_name, displayDesc || org.location]
        .map((v) => v?.trim())
        .filter(Boolean);
      organizationOrField = parts.join(' • ') || org.organization_name;
    } else {
      organizationOrField = 'Employer Portal';
    }
  } else if (role === USER_ROLES.ADMIN) {
    organizationOrField = 'TalentBridge AI Governance & Audit';
  }

  return {
    id: `user-${user.user_id}`,
    userId: user.user_id,
    fullName: user.name,
    email: user.email,
    role,
    roleLabel: meta.roleLabel,
    status: user.status,
    organizationOrField,
    targetDashboardFile: meta.targetDashboardFile,
    targetRoute: meta.targetRoute,
    createdAt: user.created_at.toISOString(),
    hasPassword: user.password_hash.startsWith('$2'),
  };
}

export async function recordAuthAuditEvent(
  userId: number,
  action: 'USER_LOGGED_IN' | 'USER_LOGGED_OUT'
): Promise<void> {
  await prisma.audit_events.create({
    data: {
      actor_type: 'USER',
      actor_user_id: userId,
      action,
      target_type: 'user',
      target_id: userId,
    },
  });
}

export async function provisionAccount(
  input: RegisterInput,
  administrator?: { userId: number; organizationDescription?: string }
): Promise<number> {
  const normalizedEmail = input.email.trim().toLowerCase();

  const existing = await prisma.users.findUnique({
    where: { email: normalizedEmail },
    select: { user_id: true },
  });

  if (existing) {
    throw new AppError(
      'An account with this email address already exists.',
      409
    );
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_SALT_ROUNDS);

  return prisma.$transaction(async (tx) => {
    const user = await tx.users.create({
      data: {
        name: input.fullName.trim(),
        email: normalizedEmail,
        password_hash: passwordHash,
        role: input.role,
        status: 'ACTIVE',
      },
    });

    if (input.role === USER_ROLES.JOB_SEEKER && input.jobSeeker) {
      const currentTitle = input.jobSeeker.currentTitle?.trim() || '';
      const professionalField = input.jobSeeker.professionalField?.trim() || '';
      const location = input.jobSeeker.location?.trim() || '';
      const yearsOfExperience = input.jobSeeker.yearsOfExperience?.trim() || '';
      const headline = [currentTitle, professionalField].filter(Boolean).join(' — ');

      const createdProfile = await tx.job_seeker_profiles.create({
        data: {
          user_id: user.user_id,
          full_name: user.name,
          location: location || null,
          professional_summary: serializeProfileSummaryMetadata({
            headline,
            phone: '',
            avatarDataUrl: null,
            currentJobTitle: currentTitle,
            professionalField,
            yearsOfExperience,
            employmentStatus: 'Actively Seeking',
            preferredLocation: location,
            preferredField: professionalField,
            preferredEmploymentType: 'Full-time',
            expectedSalary: '',
          }),
          preferred_job_type: 'Full-time',
        },
      });

      if (professionalField) {
        const fieldId = await resolveProfessionalField(tx, professionalField);
        await tx.profile_preferred_fields.create({
          data: {
            profile_id: createdProfile.profile_id,
            field_id: fieldId,
          },
        });
      }
    }

    if (input.role === USER_ROLES.EMPLOYER && input.employer) {
      const recruiterTitle = input.employer.recruiterTitle?.trim() || null;
      const organization = await tx.organizations.create({
        data: {
          owner_user_id: user.user_id,
          organization_name: input.employer.organizationName.trim(),
          organization_type: input.employer.organizationType?.trim() || null,
          location: input.employer.organizationLocation?.trim() || null,
          description: administrator?.organizationDescription !== undefined
            ? JSON.stringify({ recruiterTitle: recruiterTitle || '', summary: administrator.organizationDescription })
            : recruiterTitle,
        },
        select: { organization_id: true },
      });

      await tx.audit_events.create({
        data: {
          actor_type: 'USER',
          actor_user_id: administrator?.userId ?? user.user_id,
          action: administrator ? 'ADMIN_ORGANIZATION_CREATED' : 'ORGANIZATION_REGISTERED',
          target_type: 'organization',
          target_id: organization.organization_id,
        },
      });
    }

    await tx.audit_events.create({
      data: {
        actor_type: 'USER',
        actor_user_id: administrator?.userId ?? user.user_id,
        action: administrator ? 'ADMIN_USER_CREATED' : 'USER_REGISTERED',
        target_type: 'user',
        target_id: user.user_id,
      },
    });

    return user.user_id;
  });
}

export async function registerAccount(
  input: RegisterInput
): Promise<SafeUserResponse> {
  const userId = await provisionAccount(input);

  const safeUser = await buildSafeUser(userId);
  if (!safeUser) {
    throw new AppError('Failed to load newly registered account.', 500);
  }
  return safeUser;
}

export async function authenticateUser(
  input: LoginInput
): Promise<SafeUserResponse> {
  const normalizedEmail = input.email.trim().toLowerCase();

  const user = await prisma.users.findUnique({
    where: { email: normalizedEmail },
  });

  if (!user || !user.password_hash.startsWith('$2')) {
    throw new AppError('Invalid email address or password.', 401);
  }

  const isValidPassword = await bcrypt.compare(
    input.password,
    user.password_hash
  );

  if (!isValidPassword) {
    throw new AppError('Invalid email address or password.', 401);
  }

  if (!isAccountActive(user.status)) {
    throw new AppError(
      'This account is currently disabled or inactive. Please contact an administrator.',
      403
    );
  }

  const safeUser = await buildSafeUser(user.user_id);
  if (!safeUser) {
    throw new AppError('Unable to load authenticated user.', 500);
  }
  await recordAuthAuditEvent(user.user_id, 'USER_LOGGED_IN');
  return safeUser;
}

export type GoogleAuthResult =
  | {
      outcome: 'ACCOUNT_NOT_FOUND';
      email: string;
      name: string;
    }
  | {
      outcome: 'ACCOUNT_EXISTS';
      email: string;
    }
  | {
      outcome: 'AUTHENTICATED';
      user: SafeUserResponse;
      isNewUser: boolean;
      needsRoleDetails: boolean;
    };

export async function authenticateWithGoogle(
  input: GoogleAuthInput
): Promise<GoogleAuthResult> {
  const clientId = env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    throw new AppError(
      'Google Sign-In is not configured on this server.',
      503
    );
  }

  let payload;
  try {
    const ticket = await googleOAuthClient.verifyIdToken({
      idToken: input.credential,
      audience: clientId,
    });
    payload = ticket.getPayload();
  } catch {
    throw new AppError('Invalid or expired Google credential.', 401);
  }

  if (!payload || !payload.email || payload.email_verified !== true) {
    throw new AppError(
      'Google account email must be verified to sign in.',
      401
    );
  }

  const intent = input.intent ?? 'login';
  const normalizedEmail = payload.email.trim().toLowerCase();
  const fullName = (
    payload.name?.trim() ||
    normalizedEmail.split('@')[0] ||
    'TalentBridge User'
  ).slice(0, 150);

  const existing = await prisma.users.findUnique({
    where: { email: normalizedEmail },
    include: {
      job_seeker_profiles: { select: { profile_id: true } },
      organizations: { select: { organization_id: true }, take: 1 },
    },
  });

  if (existing) {
    if (intent === 'signup') {
      return {
        outcome: 'ACCOUNT_EXISTS',
        email: normalizedEmail,
      };
    }

    if (!isAccountActive(existing.status)) {
      throw new AppError(
        'This account is currently disabled or inactive. Please contact an administrator.',
        403
      );
    }

    const safeUser = await buildSafeUser(existing.user_id);
    if (!safeUser) {
      throw new AppError('Unable to load authenticated user.', 500);
    }

    const rawRole = existing.role.trim().toUpperCase();
    const isGoogleAccount = existing.password_hash.startsWith(
      GOOGLE_OAUTH_UNUSABLE_PASSWORD_PREFIX
    );
    const hasCompletedRoleDetails =
      rawRole === USER_ROLES.ADMIN ||
      (rawRole === USER_ROLES.JOB_SEEKER && Boolean(existing.job_seeker_profiles)) ||
      (rawRole === USER_ROLES.EMPLOYER && existing.organizations.length > 0);

    const needsRoleDetails =
      rawRole === 'PENDING' || (isGoogleAccount && !hasCompletedRoleDetails);

    await recordAuthAuditEvent(existing.user_id, 'USER_LOGGED_IN');
    return {
      outcome: 'AUTHENTICATED',
      user: safeUser,
      isNewUser: false,
      needsRoleDetails,
    };
  }

  if (intent === 'login') {
    return {
      outcome: 'ACCOUNT_NOT_FOUND',
      email: normalizedEmail,
      name: fullName,
    };
  }

  const initialRole = input.role ?? 'PENDING';
  const unusablePasswordHash = `${GOOGLE_OAUTH_UNUSABLE_PASSWORD_PREFIX}${crypto
    .randomBytes(32)
    .toString('hex')}`;

  const createdUserId = await prisma.$transaction(async (tx) => {
    const user = await tx.users.create({
      data: {
        name: fullName,
        email: normalizedEmail,
        password_hash: unusablePasswordHash,
        role: initialRole,
        status: 'ACTIVE',
      },
    });

    await tx.audit_events.create({
      data: {
        actor_type: 'USER',
        actor_user_id: user.user_id,
        action: 'USER_REGISTERED',
        target_type: 'user',
        target_id: user.user_id,
      },
    });

    return user.user_id;
  });

  const safeUser = await buildSafeUser(createdUserId);
  if (!safeUser) {
    throw new AppError('Failed to load newly registered account.', 500);
  }
  await recordAuthAuditEvent(createdUserId, 'USER_LOGGED_IN');
  return {
    outcome: 'AUTHENTICATED',
    user: safeUser,
    isNewUser: true,
    needsRoleDetails: true,
  };
}

export async function completeGoogleOnboarding(
  userId: number,
  input: GoogleOnboardingInput
): Promise<SafeUserResponse> {
  const existing = await prisma.users.findUnique({
    where: { user_id: userId },
    include: {
      job_seeker_profiles: { select: { profile_id: true } },
      organizations: { select: { organization_id: true }, take: 1 },
    },
  });

  if (!existing) {
    throw new AppError('Account not found.', 404);
  }

  if (!isAccountActive(existing.status)) {
    throw new AppError(
      'This account is currently disabled or inactive. Please contact an administrator.',
      403
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.users.update({
      where: { user_id: userId },
      data: {
        role: input.role,
        updated_at: new Date(),
      },
    });

    if (input.role === USER_ROLES.JOB_SEEKER && !existing.job_seeker_profiles) {
      const currentTitle = input.jobSeeker?.currentTitle?.trim() || '';
      const professionalField = input.jobSeeker?.professionalField?.trim() || '';
      const location = input.jobSeeker?.location?.trim() || '';
      const yearsOfExperience = input.jobSeeker?.yearsOfExperience?.trim() || '';
      const headline = [currentTitle, professionalField].filter(Boolean).join(' — ');

      const createdProfile = await tx.job_seeker_profiles.create({
        data: {
          user_id: userId,
          full_name: existing.name,
          location: location || null,
          professional_summary: serializeProfileSummaryMetadata({
            headline,
            phone: '',
            avatarDataUrl: null,
            currentJobTitle: currentTitle,
            professionalField,
            yearsOfExperience,
            employmentStatus: 'Actively Seeking',
            preferredLocation: location,
            preferredField: professionalField,
            preferredEmploymentType: 'Full-time',
            expectedSalary: '',
          }),
          preferred_job_type: 'Full-time',
        },
      });

      if (professionalField) {
        const fieldId = await resolveProfessionalField(tx, professionalField);
        await tx.profile_preferred_fields.create({
          data: {
            profile_id: createdProfile.profile_id,
            field_id: fieldId,
          },
        });
      }
    } else if (
      input.role === USER_ROLES.EMPLOYER &&
      input.employer &&
      existing.organizations.length === 0
    ) {
      const recruiterTitle = input.employer.recruiterTitle?.trim() || null;
      const organization = await tx.organizations.create({
        data: {
          owner_user_id: userId,
          organization_name: input.employer.organizationName.trim(),
          organization_type: input.employer.organizationType?.trim() || null,
          location: input.employer.organizationLocation?.trim() || null,
          description: recruiterTitle,
        },
        select: { organization_id: true },
      });

      await tx.audit_events.create({
        data: {
          actor_type: 'USER',
          actor_user_id: userId,
          action: 'ORGANIZATION_REGISTERED',
          target_type: 'organization',
          target_id: organization.organization_id,
        },
      });
    }
  });

  const safeUser = await buildSafeUser(userId);
  if (!safeUser) {
    throw new AppError('Failed to load updated account.', 500);
  }
  return safeUser;
}

export async function changeAccountPassword(
  userId: number,
  input: ChangePasswordInput
): Promise<void> {
  const user = await prisma.users.findUnique({
    where: { user_id: userId },
    select: { user_id: true, password_hash: true },
  });

  if (!user) {
    throw new AppError('Account not found.', 404);
  }

  const isCurrentValid = await bcrypt.compare(
    input.currentPassword,
    user.password_hash
  );
  if (!isCurrentValid) {
    throw new AppError('Current password is incorrect.', 400);
  }

  const nextHash = await bcrypt.hash(input.newPassword, BCRYPT_SALT_ROUNDS);

  await prisma.$transaction(async (tx) => {
    await tx.users.update({
      where: { user_id: userId },
      data: {
        password_hash: nextHash,
        updated_at: new Date(),
      },
    });

    await tx.audit_events.create({
      data: {
        actor_type: 'USER',
        actor_user_id: userId,
        action: 'USER_PASSWORD_CHANGED',
        target_type: 'user',
        target_id: userId,
      },
    });
  });
}

export async function deleteUserAccount(
  userId: number,
  input: DeleteAccountInput
): Promise<void> {
  const user = await prisma.users.findUnique({
    where: { user_id: userId },
    include: {
      job_seeker_profiles: {
        include: {
          cv_documents: {
            select: { cv_id: true, file_path: true },
          },
        },
      },
      organizations: {
        select: { organization_id: true },
      },
    },
  });

  if (!user) {
    throw new AppError('Account not found.', 404);
  }

  const normalizedRole = normalizeRole(user.role);
  if (normalizedRole === USER_ROLES.ADMIN) {
    throw new AppError(
      'Administrator accounts cannot be self-deleted.',
      403
    );
  }

  if (normalizedRole === USER_ROLES.EMPLOYER && user.organizations.length > 0) {
    throw new AppError(
      'Employer accounts with registered organizations must be deactivated by an administrator.',
      403
    );
  }

  const hasPassword = user.password_hash.startsWith('$2');
  if (hasPassword) {
    if (!input.currentPassword || !input.currentPassword.trim()) {
      throw new AppError(
        'Please enter your current password to confirm account deletion.',
        400
      );
    }
    const isValid = await bcrypt.compare(
      input.currentPassword,
      user.password_hash
    );
    if (!isValid) {
      throw new AppError('Current password is incorrect.', 400);
    }
  }

  const cvFilePath = user.job_seeker_profiles?.cv_documents?.file_path ?? null;
  const profileId = user.job_seeker_profiles?.profile_id ?? null;

  await prisma.$transaction(async (tx) => {
    if (profileId !== null) {
      const appRows = await tx.applications.findMany({
        where: { profile_id: profileId },
        select: { application_id: true },
      });
      const appIds = appRows.map((a) => a.application_id);

      if (appIds.length > 0) {
        await tx.interviews.deleteMany({
          where: { application_id: { in: appIds } },
        });
        await tx.application_status_history.deleteMany({
          where: { application_id: { in: appIds } },
        });
      }

      await tx.applications.deleteMany({
        where: { profile_id: profileId },
      });

      const matchRows = await tx.matches.findMany({
        where: { profile_id: profileId },
        select: { match_id: true },
      });
      const matchIds = matchRows.map((m) => m.match_id);
      if (matchIds.length > 0) {
        await tx.match_evidence.deleteMany({
          where: { match_id: { in: matchIds } },
        });
      }

      await tx.matches.deleteMany({ where: { profile_id: profileId } });
      await tx.saved_jobs.deleteMany({ where: { profile_id: profileId } });
      await tx.cv_documents.deleteMany({ where: { profile_id: profileId } });
      await tx.profile_skills.deleteMany({ where: { profile_id: profileId } });
      await tx.profile_preferred_fields.deleteMany({
        where: { profile_id: profileId },
      });
      await tx.education.deleteMany({ where: { profile_id: profileId } });
      await tx.experience.deleteMany({ where: { profile_id: profileId } });
      await tx.certifications.deleteMany({ where: { profile_id: profileId } });
      await tx.job_seeker_profiles.delete({
        where: { profile_id: profileId },
      });
    }

    await tx.application_status_history.deleteMany({
      where: { changed_by_user_id: userId },
    });
    await tx.notifications.deleteMany({
      where: { user_id: userId },
    });
    await tx.password_reset_tokens.deleteMany({
      where: { user_id: userId },
    });
    await tx.audit_events.updateMany({
      where: { actor_user_id: userId },
      data: { actor_user_id: null },
    });
    await tx.audit_events.create({
      data: {
        actor_type: 'SYSTEM',
        actor_user_id: null,
        action: 'USER_ACCOUNT_DELETED',
        target_type: 'user',
        target_id: userId,
        details: JSON.stringify({ role: normalizedRole }),
      },
    });
    await tx.users.delete({
      where: { user_id: userId },
    });
  });

  await deleteStoredCvFileIfPresent(cvFilePath);
}

function hashResetToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export async function requestPasswordReset(
  input: ForgotPasswordInput
): Promise<void> {
  // Fail explicitly with 503 if SMTP is unconfigured rather than pretending an email was sent
  assertSmtpConfigured();

  const normalizedEmail = input.email.trim().toLowerCase();
  const user = await prisma.users.findUnique({
    where: { email: normalizedEmail },
    select: {
      user_id: true,
      name: true,
      email: true,
      password_hash: true,
      status: true,
    },
  });

  if (!user || !isAccountActive(user.status)) {
    return;
  }

  // Google-only accounts: do not create a reset token or silently create a password
  const hasPassword = user.password_hash.startsWith('$2');
  if (!hasPassword) {
    await sendGoogleOnlyAccountNoticeEmail({
      toEmail: user.email,
      recipientName: user.name,
    });
    await prisma.audit_events.create({
      data: {
        actor_type: 'SYSTEM',
        actor_user_id: user.user_id,
        action: 'PASSWORD_RESET_GOOGLE_ONLY_NOTIFIED',
        target_type: 'user',
        target_id: user.user_id,
      },
    });
    return;
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashResetToken(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + PASSWORD_RESET_EXPIRY_MS);

  const createdToken = await prisma.$transaction(async (tx) => {
    // Invalidate all previous outstanding reset tokens for this user
    await tx.password_reset_tokens.updateMany({
      where: {
        user_id: user.user_id,
        used_at: null,
      },
      data: {
        used_at: now,
      },
    });

    const record = await tx.password_reset_tokens.create({
      data: {
        user_id: user.user_id,
        token_hash: tokenHash,
        expires_at: expiresAt,
      },
      select: { token_id: true },
    });

    await tx.audit_events.create({
      data: {
        actor_type: 'USER',
        actor_user_id: user.user_id,
        action: 'PASSWORD_RESET_REQUESTED',
        target_type: 'user',
        target_id: user.user_id,
      },
    });

    return record;
  });

  try {
    await sendPasswordResetEmail({
      toEmail: user.email,
      recipientName: user.name,
      rawToken,
      expiresInMinutes: PASSWORD_RESET_EXPIRY_MINUTES,
    });
  } catch (error) {
    // Invalidate the newly issued token if SMTP delivery failed
    await prisma.password_reset_tokens
      .update({
        where: { token_id: createdToken.token_id },
        data: { used_at: new Date() },
      })
      .catch(() => undefined);
    throw error;
  }
}

async function resolveValidResetTokenRecord(rawToken: string) {
  const tokenHash = hashResetToken(rawToken.trim());
  const record = await prisma.password_reset_tokens.findUnique({
    where: { token_hash: tokenHash },
    include: {
      users: {
        select: {
          user_id: true,
          password_hash: true,
          status: true,
        },
      },
    },
  });

  if (!record) {
    throw new AppError(
      'This password reset link is invalid. Please request a new reset link.',
      400
    );
  }
  if (record.used_at !== null) {
    throw new AppError(
      'This password reset link has already been used or superseded. Please request a new reset link.',
      400
    );
  }
  if (record.expires_at.getTime() <= Date.now()) {
    throw new AppError(
      'This password reset link has expired. Please request a new reset link.',
      400
    );
  }
  if (!isAccountActive(record.users.status)) {
    throw new AppError(
      'This account is inactive and cannot reset its password. Please contact an administrator.',
      403
    );
  }
  if (!record.users.password_hash.startsWith('$2')) {
    throw new AppError(
      'This account uses Google Sign-In exclusively. Please continue signing in with Google.',
      400
    );
  }

  return record;
}

export async function verifyPasswordResetToken(rawToken: string): Promise<void> {
  await resolveValidResetTokenRecord(rawToken);
}

export async function resetPasswordWithToken(
  input: ResetPasswordInput
): Promise<void> {
  const record = await resolveValidResetTokenRecord(input.token);
  const nextHash = await bcrypt.hash(input.newPassword, BCRYPT_SALT_ROUNDS);
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    // Atomic single-use claim prevents concurrent reuse of the same token
    const claimed = await tx.password_reset_tokens.updateMany({
      where: {
        token_id: record.token_id,
        used_at: null,
      },
      data: {
        used_at: now,
      },
    });
    if (claimed.count !== 1) {
      throw new AppError(
        'This password reset link has already been used. Please request a new reset link.',
        400
      );
    }

    // Invalidate any other outstanding tokens for the user
    await tx.password_reset_tokens.updateMany({
      where: {
        user_id: record.user_id,
        used_at: null,
      },
      data: {
        used_at: now,
      },
    });

    await tx.users.update({
      where: { user_id: record.user_id },
      data: {
        password_hash: nextHash,
        updated_at: now,
      },
    });

    await tx.audit_events.create({
      data: {
        actor_type: 'USER',
        actor_user_id: record.user_id,
        action: 'PASSWORD_RESET_COMPLETED',
        target_type: 'user',
        target_id: record.user_id,
      },
    });
  });
}
