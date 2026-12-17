import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/appError.js';
import { parseOrganizationDescription, replaceOrganizationSummary } from '../utils/organizationMetadata.js';
import { formatProfileDisplaySummary } from '../utils/profileMetadata.js';
import type {
  CreateProfessionalFieldInput,
  UpdateAdminOrganizationInput,
  UpdateAdminUserInput,
  UpdateAdminUserRoleInput,
  UpdateAdminUserStatusInput,
  UpdateProfessionalFieldInput,
} from '../validators/admin.validator.js';
import type { AdminRegisterInput } from '../validators/auth.validator.js';
import { provisionAccount } from './auth.service.js';
import { listAuditEvents, type AdminAuditEventDto } from './audit.service.js';

export interface AdminUserDto {
  id: string;
  userId: number;
  name: string;
  email: string;
  role: 'JOB_SEEKER' | 'EMPLOYER' | 'ADMIN';
  status: string;
  contextLabel: string;
  createdAt: string;
}

export interface AdminOrganizationDto {
  id: string;
  organizationId: number;
  name: string;
  type: string | null;
  location: string | null;
  description: string;
  status: string;
  ownerName: string;
  ownerEmail: string;
  vacanciesCount: number;
  createdAt: string;
}

export interface AdminProfessionalFieldDto {
  id: string;
  fieldId: number;
  name: string;
  description: string;
  configuredRules: string;
  status: string;
  vacanciesCount: number;
  seekerPreferencesCount: number;
}

export interface AdminStatsDto {
  totalUsers: number;
  activeUsers: number;
  jobSeekersCount: number;
  employersCount: number;
  adminsCount: number;
  totalOrganizations: number;
  totalVacancies: number;
  openVacancies: number;
  totalApplications: number;
  totalFields: number;
  totalAuditEvents: number;
}

function parseNumericId(rawId: string, prefixRegex: RegExp, label: string): number {
  const normalized = rawId.trim().replace(prefixRegex, '');
  const numeric = Number(normalized);
  if (!Number.isInteger(numeric) || numeric <= 0) {
    throw new AppError(`Invalid ${label} identifier.`, 400);
  }
  return numeric;
}

function formatDateLabel(date: Date): string {
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function mapAdminUserRow(row: {
  user_id: number;
  name: string;
  email: string;
  role: string;
  status: string;
  created_at: Date;
  job_seeker_profiles: { professional_summary: string | null } | null;
  organizations: Array<{ organization_name: string }>;
}): AdminUserDto {
  const upperRole = row.role.trim().toUpperCase();
  const role: 'JOB_SEEKER' | 'EMPLOYER' | 'ADMIN' =
    upperRole === 'EMPLOYER' || upperRole === 'ADMIN' ? upperRole : 'JOB_SEEKER';

  let contextLabel = 'Platform Governance';
  if (role === 'EMPLOYER') {
    contextLabel = row.organizations[0]?.organization_name || 'Employer Account';
  } else if (role === 'JOB_SEEKER') {
    contextLabel =
      formatProfileDisplaySummary(row.job_seeker_profiles?.professional_summary) ||
      'Job Seeker Profile';
  }

  return {
    id: `user-${row.user_id}`,
    userId: row.user_id,
    name: row.name,
    email: row.email,
    role,
    status: row.status.trim().toUpperCase(),
    contextLabel,
    createdAt: formatDateLabel(row.created_at),
  };
}

const adminUserSelect = {
  user_id: true,
  name: true,
  email: true,
  role: true,
  status: true,
  created_at: true,
  job_seeker_profiles: { select: { professional_summary: true } },
  organizations: {
    select: { organization_name: true },
    take: 1,
    orderBy: { organization_id: 'asc' },
  },
} as const satisfies Prisma.usersSelect;

function rethrowUserWriteError(error: unknown): never {
  if (error instanceof AppError) throw error;
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      throw new AppError('An account with this email address already exists.', 409);
    }
    if (error.code === 'P2025') {
      throw new AppError('User account not found.', 404);
    }
  }
  throw new AppError('Unable to save this user. Please try again.', 500);
}

export async function createAdminUser(
  adminUserId: number,
  input: AdminRegisterInput
): Promise<AdminUserDto> {
  try {
    const userId = await provisionAccount(
      {
        ...input,
        jobSeeker: input.role === 'JOB_SEEKER' ? {} : undefined,
      },
      { userId: adminUserId, organizationDescription: input.employer?.organizationDescription }
    );
    const user = await prisma.users.findUniqueOrThrow({
      where: { user_id: userId },
      select: adminUserSelect,
    });
    return mapAdminUserRow(user);
  } catch (error) {
    return rethrowUserWriteError(error);
  }
}

export async function updateAdminUser(
  adminUserId: number,
  rawTargetUserId: string,
  input: UpdateAdminUserInput
): Promise<AdminUserDto> {
  const targetUserId = parseNumericId(rawTargetUserId, /^user-/i, 'user');

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const user = await tx.users.update({
        where: { user_id: targetUserId },
        data: {
          name: input.fullName,
          email: input.email.toLowerCase(),
          updated_at: new Date(),
        },
        select: adminUserSelect,
      });

      await tx.audit_events.create({
        data: {
          actor_type: 'USER',
          actor_user_id: adminUserId,
          action: 'ADMIN_USER_UPDATED',
          target_type: 'user',
          target_id: user.user_id,
        },
      });
      return user;
    });
    return mapAdminUserRow(updated);
  } catch (error) {
    return rethrowUserWriteError(error);
  }
}

const adminOrganizationSelect = {
  organization_id: true,
  organization_name: true,
  organization_type: true,
  location: true,
  description: true,
  status: true,
  created_at: true,
  users: { select: { name: true, email: true } },
  _count: { select: { vacancies: true } },
} as const satisfies Prisma.organizationsSelect;

function mapAdminOrganizationRow(
  org: Prisma.organizationsGetPayload<{ select: typeof adminOrganizationSelect }>
): AdminOrganizationDto {
  return {
    id: `org-${org.organization_id}`,
    organizationId: org.organization_id,
    name: org.organization_name,
    type: org.organization_type,
    location: org.location,
    description: parseOrganizationDescription(org.description, '', '').summary,
    status: org.status,
    ownerName: org.users.name,
    ownerEmail: org.users.email,
    vacanciesCount: org._count.vacancies,
    createdAt: formatDateLabel(org.created_at),
  };
}

const adminFieldCounts = { _count: { select: { vacancies: true, profile_preferred_fields: true } } } as const;

function mapAdminField(
  field: Prisma.professional_fieldsGetPayload<{ include: typeof adminFieldCounts }>
): AdminProfessionalFieldDto {
  return {
    id: `field-${field.field_id}`,
    fieldId: field.field_id,
    name: field.field_name,
    description: field.description ?? '',
    configuredRules: field.configured_rules ?? '',
    status: field.status,
    vacanciesCount: field._count.vacancies,
    seekerPreferencesCount: field._count.profile_preferred_fields,
  };
}

export async function getAdminOverview(): Promise<{
  stats: AdminStatsDto;
  users: AdminUserDto[];
  organizations: AdminOrganizationDto[];
  fields: AdminProfessionalFieldDto[];
  auditLogs: AdminAuditEventDto[];
}> {
  const [
    userRows,
    orgRows,
    fieldRows,
    auditPage,
    totalVacancies,
    openVacancies,
    totalApplications,
    totalAuditEvents,
  ] = await Promise.all([
    prisma.users.findMany({
      select: adminUserSelect,
      orderBy: { created_at: 'desc' },
    }),
    prisma.organizations.findMany({
      select: adminOrganizationSelect,
      orderBy: { created_at: 'desc' },
    }),
    prisma.professional_fields.findMany({
      include: adminFieldCounts,
      orderBy: { field_name: 'asc' },
    }),
    listAuditEvents(6),
    prisma.vacancies.count(),
    prisma.vacancies.count({
      where: { status: { in: ['PUBLISHED', 'OPEN', 'ACTIVE', 'CLOSING_SOON'] } },
    }),
    prisma.applications.count(),
    prisma.audit_events.count(),
  ]);

  const users = userRows.map(mapAdminUserRow);

  const organizations = orgRows.map(mapAdminOrganizationRow);

  const fields = fieldRows.map(mapAdminField);

  const stats: AdminStatsDto = {
    totalUsers: users.length,
    activeUsers: users.filter((u) => u.status === 'ACTIVE').length,
    jobSeekersCount: users.filter((u) => u.role === 'JOB_SEEKER').length,
    employersCount: users.filter((u) => u.role === 'EMPLOYER').length,
    adminsCount: users.filter((u) => u.role === 'ADMIN').length,
    totalOrganizations: organizations.length,
    totalVacancies,
    openVacancies,
    totalApplications,
    totalFields: fields.length,
    totalAuditEvents,
  };

  return {
    stats,
    users,
    organizations,
    fields,
    auditLogs: auditPage.events,
  };
}

export async function updateAdminUserStatus(
  adminUserId: number,
  rawTargetUserId: string,
  input: UpdateAdminUserStatusInput
): Promise<AdminUserDto> {
  const targetUserId = parseNumericId(rawTargetUserId, /^user-/i, 'user');

  if (targetUserId === adminUserId && input.status !== 'ACTIVE') {
    throw new AppError(
      'You cannot disable or suspend your own administrator account.',
      400
    );
  }

  const existing = await prisma.users.findUnique({
    where: { user_id: targetUserId },
    select: { user_id: true },
  });
  if (!existing) {
    throw new AppError('User account not found.', 404);
  }

  const updated = await prisma.$transaction(async (tx) => {
    const user = await tx.users.update({
      where: { user_id: targetUserId },
      data: {
        status: input.status,
        updated_at: new Date(),
      },
      select: adminUserSelect,
    });

    await tx.audit_events.create({
      data: {
        actor_type: 'USER',
        actor_user_id: adminUserId,
        action: `ADMIN_USER_STATUS_${input.status}`,
        target_type: 'user',
        target_id: targetUserId,
      },
    });

    return user;
  });

  return mapAdminUserRow(updated);
}

export async function updateAdminUserRole(
  adminUserId: number,
  rawTargetUserId: string,
  input: UpdateAdminUserRoleInput
): Promise<AdminUserDto> {
  const targetUserId = parseNumericId(rawTargetUserId, /^user-/i, 'user');

  if (targetUserId === adminUserId && input.role !== 'ADMIN') {
    throw new AppError(
      'You cannot remove administrator privileges from your own account.',
      400
    );
  }

  const existing = await prisma.users.findUnique({
    where: { user_id: targetUserId },
    select: { user_id: true },
  });
  if (!existing) {
    throw new AppError('User account not found.', 404);
  }

  const updated = await prisma.$transaction(async (tx) => {
    const user = await tx.users.update({
      where: { user_id: targetUserId },
      data: {
        role: input.role,
        updated_at: new Date(),
      },
      select: adminUserSelect,
    });

    await tx.audit_events.create({
      data: {
        actor_type: 'USER',
        actor_user_id: adminUserId,
        action: `ADMIN_USER_ROLE_${input.role}`,
        target_type: 'user',
        target_id: targetUserId,
      },
    });

    return user;
  });

  return mapAdminUserRow(updated);
}

export async function updateAdminOrganization(
  adminUserId: number,
  rawOrgId: string,
  input: UpdateAdminOrganizationInput
): Promise<AdminOrganizationDto> {
  const organizationId = parseNumericId(rawOrgId, /^org-/i, 'organization');

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.organizations.findUniqueOrThrow({
        where: { organization_id: organizationId },
        select: { description: true },
      });
      const currentSummary = parseOrganizationDescription(existing.description, '', '').summary;
      const description = input.description !== undefined && input.description !== currentSummary
        ? replaceOrganizationSummary(existing.description, input.description)
        : undefined;

      const org = await tx.organizations.update({
        where: { organization_id: organizationId },
        data: {
          organization_name: input.name,
          organization_type: input.type === undefined ? undefined : input.type || null,
          location: input.location === undefined ? undefined : input.location || null,
          description,
          updated_at: new Date(),
        },
        select: adminOrganizationSelect,
      });
      await tx.audit_events.create({
        data: {
          actor_type: 'USER',
          actor_user_id: adminUserId,
          action: 'ADMIN_ORGANIZATION_UPDATED',
          target_type: 'organization',
          target_id: organizationId,
        },
      });
      return org;
    });

    return mapAdminOrganizationRow(updated);
  } catch (error) {
    return rethrowOrganizationWriteError(error);
  }
}

export async function deactivateAdminOrganization(
  adminUserId: number,
  rawOrgId: string
): Promise<AdminOrganizationDto> {
  const organizationId = parseNumericId(rawOrgId, /^org-/i, 'organization');

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const changed = await tx.organizations.updateMany({
        where: { organization_id: organizationId, status: 'ACTIVE' },
        data: { status: 'INACTIVE', updated_at: new Date() },
      });
      const org = await tx.organizations.findUniqueOrThrow({
        where: { organization_id: organizationId },
        select: adminOrganizationSelect,
      });

      if (changed.count > 0) {
        await tx.audit_events.create({
          data: {
            actor_type: 'USER',
            actor_user_id: adminUserId,
            action: 'ADMIN_ORGANIZATION_STATUS_INACTIVE',
            target_type: 'organization',
            target_id: organizationId,
          },
        });
      }
      return org;
    });

    return mapAdminOrganizationRow(updated);
  } catch (error) {
    return rethrowOrganizationWriteError(error);
  }
}

function rethrowOrganizationWriteError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
    throw new AppError('Organization not found.', 404);
  }
  throw new AppError('Unable to save this organization. Please try again.', 500);
}

export async function createAdminProfessionalField(
  adminUserId: number,
  input: CreateProfessionalFieldInput
): Promise<AdminProfessionalFieldDto> {
  try {
    const field = await prisma.$transaction(async (tx) => {
      const created = await tx.professional_fields.create({
        data: {
          field_name: input.name,
          description: input.description || null,
          configured_rules: input.configuredRules?.trim() ? input.configuredRules : null,
        },
        include: adminFieldCounts,
      });
      await recordProfessionalFieldEvent(tx, adminUserId, 'PROFESSIONAL_FIELD_CREATED', created.field_id);
      return created;
    });
    return mapAdminField(field);
  } catch (error) {
    return rethrowFieldWriteError(error);
  }
}

export async function updateAdminProfessionalField(
  adminUserId: number,
  rawFieldId: string,
  input: UpdateProfessionalFieldInput
): Promise<AdminProfessionalFieldDto> {
  const fieldId = parseNumericId(rawFieldId, /^field-/i, 'professional field');

  try {
    const field = await prisma.$transaction(async (tx) => {
      const previous = await tx.professional_fields.findUniqueOrThrow({
        where: { field_id: fieldId },
        select: { field_name: true },
      });
      const updated = await tx.professional_fields.update({
        where: { field_id: fieldId },
        data: {
          field_name: input.name,
          description: input.description === undefined ? undefined : input.description || null,
          configured_rules: input.configuredRules === undefined
            ? undefined
            : input.configuredRules.trim() ? input.configuredRules : null,
        },
        include: adminFieldCounts,
      });

      if (previous.field_name !== updated.field_name) {
        await syncProfileFieldName(tx, fieldId, previous.field_name, updated.field_name);
      }
      await recordProfessionalFieldEvent(tx, adminUserId, 'PROFESSIONAL_FIELD_UPDATED', fieldId);
      return updated;
    });
    return mapAdminField(field);
  } catch (error) {
    return rethrowFieldWriteError(error);
  }
}

export async function deactivateAdminProfessionalField(
  adminUserId: number,
  rawFieldId: string
): Promise<AdminProfessionalFieldDto> {
  const fieldId = parseNumericId(rawFieldId, /^field-/i, 'professional field');

  try {
    const field = await prisma.$transaction(async (tx) => {
      const changed = await tx.professional_fields.updateMany({
        where: { field_id: fieldId, status: 'ACTIVE' },
        data: { status: 'INACTIVE' },
      });
      const updated = await tx.professional_fields.findUniqueOrThrow({
        where: { field_id: fieldId },
        include: adminFieldCounts,
      });
      if (changed.count) {
        await recordProfessionalFieldEvent(tx, adminUserId, 'PROFESSIONAL_FIELD_STATUS_INACTIVE', fieldId);
      }
      return updated;
    });
    return mapAdminField(field);
  } catch (error) {
    return rethrowFieldWriteError(error);
  }
}

async function recordProfessionalFieldEvent(
  tx: Prisma.TransactionClient,
  adminUserId: number,
  action: string,
  fieldId: number
) {
  await tx.audit_events.create({
    data: {
      actor_type: 'USER',
      actor_user_id: adminUserId,
      action,
      target_type: 'professional_field',
      target_id: fieldId,
    },
  });
}

function rethrowFieldWriteError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      throw new AppError('A professional field with this name already exists.', 409);
    }
    if (error.code === 'P2025') {
      throw new AppError('Professional field not found.', 404);
    }
  }
  throw new AppError('Unable to save this professional field. Please try again.', 500);
}

async function syncProfileFieldName(
  tx: Prisma.TransactionClient,
  fieldId: number,
  oldName: string,
  newName: string
) {
  // Synchronize only the named field copies in linked profiles. Leave the
  // preference relationships and the rest of the profile summary intact.
  const profiles = await tx.job_seeker_profiles.findMany({
    where: { profile_preferred_fields: { some: { field_id: fieldId } } },
    select: { profile_id: true, professional_summary: true },
  });
  for (const profile of profiles) {
    const summary = profile.professional_summary?.trim();
    if (!summary?.startsWith('{')) continue;

    let metadata: unknown;
    try {
      metadata = JSON.parse(summary);
    } catch {
      continue;
    }
    if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) continue;

    const changes: Record<string, string> = {};
    if ('professionalField' in metadata && metadata.professionalField === oldName) {
      changes.professionalField = newName;
    }
    if ('preferredField' in metadata && metadata.preferredField === oldName) {
      changes.preferredField = newName;
    }
    if (Object.keys(changes).length) {
      await tx.job_seeker_profiles.update({
        where: { profile_id: profile.profile_id },
        data: { professional_summary: JSON.stringify({ ...metadata, ...changes }) },
      });
    }
  }
}
