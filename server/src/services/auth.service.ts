import bcrypt from 'bcryptjs';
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
  LoginInput,
  RegisterInput,
} from '../validators/auth.validator.js';
import { resolveProfessionalField } from './professionalFields.service.js';

const BCRYPT_SALT_ROUNDS = 12;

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

  if (!user) {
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
